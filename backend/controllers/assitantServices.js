// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import bcrypt from "bcryptjs";
import { getAssistantModel, getConnection, getDoctorModel, getHospitalModel, getInitialAssessmentModel, getMasterConnection, getPatientModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";
import { populate } from "dotenv";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";



const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()

export const saveInitialAssessment = async (req, res, next) => {
    console.log("req.query ", req.query);
    console.log("req.logs ", req.body);
    const files = req.files || [];
    console.log("files", files);


    try {
        const initialAssessment = req.body || {};
        const vitals = JSON.parse(initialAssessment?.vitals)
        const categories = req.body.categories || [];
        const mergeWithExistingPatient = Boolean(req.body?.mergeWithExistingPatient) || false
        const counts = req.body.fileCount || [];
        const { hospitalId, patientId } = req.query;


        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);

        const PatientModel = getPatientModel(conn)
        const InitialAssesmentModel = getInitialAssessmentModel(conn)



        if (!patientId || !initialAssessment) {
            return res.status(400).json({
                success: false,
                message: "patientId and initialAssessment are required"
            });
        }

        const files = req.files || [];
        let finalData = [];
        let index = 0;

        for (let i = 0; i < categories.length; i++) {
            const category = categories[i];
            const count = parseInt(counts[i] || 0);

            let catFiles = [];
            for (let j = 0; j < count; j++) {
                if (files[index]) {
                    catFiles.push({
                        path: files[index].path.replace(/\\/g, "/")
                    });
                    index++;
                }
            }

            finalData.push({
                category,
                files: catFiles
            });
        }


        const assessment = await InitialAssesmentModel.create({
            patientId,

            vitals: {
                bp: vitals?.bp || "",
                heartRate: vitals?.heartRate || "",
                temperature: vitals?.temperature || "",
                respRate: vitals?.respRate || "",
                spo2: vitals?.spo2 || "",
                weight: vitals?.weight || "",
                height: vitals?.height || "",
                bloodgroup: vitals?.bloodgroup || ""

            },

            complaint: initialAssessment?.complaint || "",
            medicalHistory: initialAssessment?.medicalHistory || "",
            physicalExam: initialAssessment?.physicalExam || "",
            notes: initialAssessment?.notes || "",

            selectedSym: initialAssessment?.selectedSym || [],

            createdBy: req.user?._id
        });

        const updated = await PatientModel.findByIdAndUpdate(patientId, {
            $set: {
                initialAssementId: assessment._id,
                status: "Assessment Done",
                pastDocuments: finalData
            }
        })

        if (mergeWithExistingPatient) {

            setImmediate(async () => {
                try {
                    const summary = await getPatientSummary(files)
                    await PatientModel.findByIdAndUpdate(patientId, {
                        pastDocumentSummary: summary,
                    })
                } catch (error) {
                    console.error("Summary failed:", error.message);
                    await PatientModel.findByIdAndUpdate(patientId, {
                        summaryStatus: "failed"
                    });
                }
            })
        }



        if (updated) {
            return res.status(200).json({
                success: true,
                message: "Initial assessment saved successfully",
                data: assessment,
                updated
            });
        }

        return res.status(201).json({
            success: true,
            message: "Initial assessment saved successfully But Not Attach To Patient",
            data: assessment
        });
    } catch (error) {
        console.error("Save Assessment Error:", error.message);
        next(error)
    }
};

export const getWitNoAssessmentPatient = async (req, res, next) => {
    try {
        const user = req.user;
        const { date, status } = req.query;

        if (!user?.id) {
            return res.status(400).json({ message: "Invalid user" });
        }

        const { hospitalId } = req.query;

        const profile = await UserModel.findById(user?.id)?.select("refId").lean()
        if (!profile?.refId) {
            return res.status(400).json({ message: "Profile Not Found" });
        }
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);
        const PatientModel = getPatientModel(conn);
        const InitialAssesmentModel = getInitialAssessmentModel(conn)

        // Base query
        let query = { registerarId: profile?.refId, initialAssementId: { $eq: null }, currentPrescriptionId: { $eq: null } };
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        // Handle date filter
        if (date) {
            const selected = new Date(date);
            const start = new Date(selected.setHours(0, 0, 0, 0));
            const end = new Date(selected.setHours(23, 59, 59, 999));
            query.updatedAt = { $gte: start, $lte: end };
        }
        else if (status === "today") {
            query.updatedAt = { $gte: startOfDay, $lte: endOfDay };
        }
        else if (status === "postponed") {
            query.status = "Postponed";
        }
        else if (status === "cancel") {
            query.status = "Cancel";
        }
        // status === "all" → no extra filter

        // const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        // Fetch patients with population
        const [patients, todayPatients, pendingAssessment, totalPatient] = await Promise.all([
            PatientModel.find(query)
                .populate({
                    path: "initialAssementId",
                    model: InitialAssesmentModel

                })
                // .populate({
                //     path: "treatmentHistory",
                //     populate: [
                //         { path: "prescriptionId", model: TenantPrescription },
                //         { path: "initialAssementId", model: TenantAssessment },
                //     ],
                // })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            PatientModel.countDocuments({ registerarId: user.id, createdAt: { $gte: startOfDay, $lte: endOfDay } }),
            PatientModel.countDocuments({ registerarId: user.id, initialAssementId: { $eq: null } }),
            PatientModel.countDocuments(query),
        ])



        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(patients, totalPatient, page, limit),
            metrices: {
                todayPatient: todayPatients,
                pendingAssessment: pendingAssessment,
                patientRecord: totalPatient,
            },
        });
    } catch (error) {
        console.error("Error in getWitNoAssessmentPatient:", error.message);
        next(error)
    }
};

export const getAllPatientRecords = async (req, res, next) => {
    try {
        const user = req.user;
        const { startDate, endDate, status } = req.query;

        const { hospitalId } = req.query;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);
        const PatientModel = getPatientModel(conn);


        let query = {
            // registerarId: user?.id,
            currentPrescriptionId: { $ne: null }
        };

        //  Date range filter
        // if (startDate && endDate) {
        //     const start = new Date(startDate);
        //     start.setHours(0, 0, 0, 0);

        //     const end = new Date(endDate);
        //     end.setHours(23, 59, 59, 999);

        //     query.updatedAt = { $gte: start, $lte: end };
        // }

        // Status filters
        // if (status === "today") {
        //     const startOfDay = new Date();
        //     startOfDay.setHours(0, 0, 0, 0);

        //     const endOfDay = new Date();
        //     endOfDay.setHours(23, 59, 59, 999);

        //     query.updatedAt = { $gte: startOfDay, $lte: endOfDay };
        // }

        // if (status === "postponed") {
        //     query.status = "Postponed";
        // }

        // if (status === "cancel") {
        //     query.status = "Cancel";
        // }

        // const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        console.log("query", query);

        const [patients, total] = await Promise.all([
            PatientModel.find(query)
                // .populate("initialAssementId currentPrescriptionId")
                // .populate({
                //     path: "treatmentHistory",
                //     populate: [
                //         { path: "prescriptionId", model: TenantPrescription },
                //         { path: "initialAssementId", model: TenantAssessment }
                //     ]
                // })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            PatientModel.countDocuments(query)
        ]);



        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(patients, total, page, limit)
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        next(error)
    }
};

export const getAssessmentPatients = async (req, res, next) => {
    try {
        const user = req.user;

        const { hospitalId } = req.query;

        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }



        const [hospital, profile] = await Promise.all([
            HospitalModel.findById(hospitalId),
            UserModel.findById(user?.id)

        ])

        if (!profile || !profile?.refId) {
            return res.status(400).json({ message: "Profile not found  " });
        }


        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }

        let query = {
            registerarId: profile?.refId,
        };

        const conn = await getConnection(hospital?.tenantDbName);
        const PatientModel = getPatientModel(conn);
        const InitialAssesmentModel = getInitialAssessmentModel(conn)

        // const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;


        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            PatientModel.find(query)
                .populate({ path: "initialAssementId", model: InitialAssesmentModel })
                // .populate({
                //     path: "treatmentHistory",
                //     populate: [
                //         { path: "prescriptionId", model: TenantPrescription },
                //         { path: "initialAssementId", model: TenantAssessment }
                //     ]
                // })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            PatientModel.countDocuments(query)
        ]);

        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(patients, total, page, limit)
        });

    } catch (error) {
        console.error("Error in getAssessmentPatients:", error.message);
        next(error)
    }
};

export const getProfile = async (req, res, next) => {
    try {
        const user = req.user

        const { hospitalId } = req.query;


        const profile = await UserModel.findById(user?.id)?.select("refId").lean()
        if (!profile?.refId) {
            return res.status(400).json({ message: "Profile Not Found" });
        }
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }



        const conn = await getConnection(hospital?.tenantDbName);
        const AssitentModel = getAssistantModel(conn);
        const DoctorModel = getDoctorModel(conn)

        const assignDoctors = await AssitentModel.findById(profile?.refId)
            .select('assignedDoctors')
            .populate({
                path: "assignedDoctors",
                model: DoctorModel,

            })
            .lean();

        console.log("assignDoctors", assignDoctors)



        return res.status(200).json({
            message: "Success",
            data: assignDoctors?.assignedDoctors
        });
    } catch (error) {
        console.error("Error in getProfile:", error.message);
        next(error)
    }
}

export const editProfile = async (req, res, next) => {
    try {
        const user = req.user
        const { name, email, contact, oldPassword, newPassword } = req.body;

        const profile = await UserModel.findById(user?.id)
        if (!profile) return res.status(404).json({ message: "user not found" });

        // Verify old password with bcrypt compare
        if (oldPassword) {
            const isMatch = await bcrypt.compare(oldPassword, profile.password);
            if (!isMatch) return res.status(402).json({ message: "Incorrect Password" });
        }

        // Build allowlisted update object
        const updateData = {};
        if (name) updateData.name = name;
        if (email) updateData.email = email;
        if (contact) updateData.contact = contact;
        if (newPassword) {
            updateData.password = await bcrypt.hash(newPassword, 10);
        }

        const updated = await UserModel.findByIdAndUpdate(profile._id, {
            $set: updateData
        }, { new: true }).select('-password');

        if (updated) return res.status(200).json({ message: "Success", data: updated });
        else return res.status(400).json({ message: "Error Update in Document" });
    } catch (error) {
        console.error("Error in editProfile:", error.message);
        next(error);
    }
}

export const dailyActivity = async (req, res, next) => {
    try {
        const user = req.user;
        const profile = await UserModel.findById(user.id).select('-password');

        if (!profile) return res.status(400).json({ "message": "user not found" })
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const TenantPatient = req.tenantModels.Patient;

        const [
            UserRegister,
            TodayPriscribtion,
            PostponedPatient,
            CancelPatient
        ] = await Promise.all([
            TenantPatient.find({
                doctorId: profile?.doctorId,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
            })
                .sort({ updatedAt: -1 }),

            TenantPatient.find({
                doctorId: profile?.doctorId,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                prescribtionId: { $ne: null }
            })
                .sort({ updatedAt: -1 }),

            TenantPatient.find({
                doctorId: profile?.doctorId,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                status: "Postponed"
            })
                .sort({ updatedAt: -1 }),
            TenantPatient.find({
                doctorId: profile?.doctorId,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                status: "Cancel"
            })
                .sort({ updatedAt: -1 })
        ]);

        let merged = [
            ...UserRegister,
            ...TodayPriscribtion,
            ...PostponedPatient,
            ...CancelPatient
        ];

        merged.sort((a, b) => new Date(b.time) - new Date(a.time));

        res.status(200).json({
            message: "success",
            data: merged
        });
    } catch (error) {
        console.error("Error in dailyActivity:", error.message);
        next(error)
    }
}