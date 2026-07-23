import mongoose from "mongoose";
// import HospitalModel, { sanitizeHospital } from "../models/masterdb/hospital.js";
// import UserModel from "../models/masterdb/userModel.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { auditLog } from "../middlewares/apiLogger.middleware.js";
import { getAssistantModel, getBranchModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getInitialAssessmentModel, getMasterConnection, getPatientModel, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import bcrypt from "bcryptjs";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()


export const registerPatient = async (req, res, next) => {
    try {
        const user = req.user;
        const { contact, doctorId, _id } = req.body;
        const { hospitalId, refId } = req.query
        console.log("refId", req.query);


        if (!hospitalId) {
            return res.status(404).json({ message: "Hospital Id Not found" });
        }

        if (!refId) {
            return res.status(404).json({ message: "Ref Id Not found" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }


        const conn = await getConnection(hospital?.tenantDbName);
        const AssesmentModel = getAssistantModel(conn)
        const PatientModel = getPatientModel(conn)

        const profile = await AssesmentModel.findById(refId);

        if (!profile) {
            return res.status(404).json({ message: "Profile not found" });
        }



        if (!contact) {
            return res.status(400).json({
                success: false,
                message: "Please give phone number"
            });
        }





        const [totalPatients, existPhone] = await Promise.all([
            PatientModel.countDocuments({ hospitalId: profile?.hospitalId }),
            PatientModel.findOne({
                phone: contact,
                hospitalId: profile?.hospitalId,
                isDeleted: false
            })
        ]);

        if (existPhone) {
            return res.status(409).json({
                success: false,
                message: "Phone Number Already Exist!"
            });
        }

        const patientUid = `${hospital.name
            .trim()
            .slice(0, 3)
            .toUpperCase()}-${totalPatients + 1}`;

        const categories = req.body.categories || [];
        const counts = req.body.fileCount || [];
        const files = req.files?.documents || [];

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

        const aadhaarFrontFile = req.files?.aadhaarFront?.[0];
        const aadhaarBackFile = req.files?.aadhaarBack?.[0];

        const aadhaarData = {
            addharfrontPath: aadhaarFrontFile
                ? aadhaarFrontFile.path.replace(/\\/g, "/")
                : null,
            addharbackPath: aadhaarBackFile
                ? aadhaarBackFile.path.replace(/\\/g, "/")
                : null
        };

        const patientObject = {
            uid: patientUid,
            hospitalId: hospitalId,
            branchId: profile?.branchId,
            registerarId: profile._id,
            name: req.body?.name,
            gender: req.body?.gender,
            phone: contact,
            email: req.body?.email,
            nationality: req.body?.nationality,
            whatsApp: req.body?.whatsApp,
            permanentAddress: req.body?.permanentAddress,
            currentAddress: req.body?.currentAddress,
            patientCategory: req.body?.patientCategory
                ? JSON.parse(req.body.patientCategory)
                : null,
            attendeeName: req.body?.attendeeName,
            attendeePhone: req.body?.attendeePhone,
            attendeeRelation: req.body?.attendeeRelation,
            city: req.body?.city,
            state: req.body?.state,
            age: req.body?.age,
            addharDocumnets: aadhaarData,
            pastDocuments: finalData,
            currentDoctorId: doctorId || null,
        };

        const newPatient = await PatientModel.create(patientObject);

        await HospitalModel.findByIdAndUpdate(
            profile.hospitalId._id,
            { $inc: { totalPatient: 1 } },
            { new: true }
        );

        setImmediate(async () => {
            try {
                const summary = await getPatientSummary(files)
                await PatientModel.findByIdAndUpdate(newPatient?._id, {
                    pastDocumentSummary: summary,
                })
            } catch (error) {
                console.error("Summary failed:", error.message);
                await PatientModel.findByIdAndUpdate(newPatient._id, {
                    summaryStatus: "failed"
                });
            }
        })

        return res.status(201).json({
            success: true,
            message: "Patient Registered Successfully",
            data: newPatient
        });

    } catch (error) {
        console.error("Error while Registering Patient:", error.message);
        next(error)
    }
};


export const updatePatient = async (req, res, next) => {
    try {
        const user = req.user;

        const profile = await UserModel
            .findById(user?.id)
            .populate("hospitalId");

        if (!profile || !profile.hospitalId) {
            return res.status(400).json({
                success: false,
                message: "Profile or Hospital not found"
            });
        }

        const { patientId, contact, doctorId } = req.body;

        if (!patientId) {
            return res.status(400).json({
                success: false,
                message: "patientId is required"
            });
        }

        const tenant = await getTenantConnection(profile.hospitalId._id);
        const TenantPatient = tenant.models.Patient;

        const patient = await TenantPatient.findOne({
            _id: patientId,
            hospitalId: profile.hospitalId._id
        });

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        /* Past Documents */
        let pastDocuments = patient.pastDocuments || [];

        const categories = Array.isArray(req.body.categories)
            ? req.body.categories
            : [];

        const counts = Array.isArray(req.body.fileCount)
            ? req.body.fileCount
            : [];

        const files = req.files?.documents || [];

        if (categories.length && files.length) {
            let index = 0;
            const newDocs = [];

            for (let i = 0; i < categories.length; i++) {
                const count = Number(counts[i] || 0);
                const catFiles = [];

                for (let j = 0; j < count; j++) {
                    if (files[index]) {
                        catFiles.push({
                            path: files[index].path.replace(/\\/g, "/")
                        });
                        index++;
                    }
                }

                if (catFiles.length) {
                    newDocs.push({
                        category: categories[i],
                        files: catFiles
                    });
                }
            }

            pastDocuments = [...pastDocuments, ...newDocs];
        }

        /* Aadhaar */
        let addharDocuments = patient.addharDocuments || {};

        const aadhaarFront = req.files?.aadhaarFront?.[0];
        const aadhaarBack = req.files?.aadhaarBack?.[0];

        if (aadhaarFront) {
            addharDocuments.addharfrontPath = aadhaarFront.path.replace(/\\/g, "/");
        }

        if (aadhaarBack) {
            addharDocuments.addharbackPath = aadhaarBack.path.replace(/\\/g, "/");
        }

        /* Patient Category */
        let patientCategory = patient.patientCategory;
        if (req.body.patientCategory) {
            try {
                patientCategory = JSON.parse(req.body.patientCategory);
            } catch {
                return res.status(400).json({
                    success: false,
                    message: "Invalid patientCategory JSON"
                });
            }
        }

        /* Update Object — allowlisted patient fields */
        const updateObject = {
            name: req.body.name ?? patient.name,
            gender: req.body.gender ?? patient.gender,
            phone: contact ?? patient.phone,
            email: req.body.email ?? patient.email,
            nationality: req.body.nationality ?? patient.nationality,
            whatsApp: req.body.whatsApp ?? patient.whatsApp,
            permanentAddress: req.body.permanentAddress ?? patient.permanentAddress,
            currentAddress: req.body.currentAddress ?? patient.currentAddress,
            patientCategory,
            attendeeName: req.body.attendeeName ?? patient.attendeeName,
            attendeePhone: req.body.attendeePhone ?? patient.attendeePhone,
            attendeeRelation: req.body.attendeeRelation ?? patient.attendeeRelation,
            city: req.body.city ?? patient.city,
            state: req.body.state ?? patient.state,
            age: req.body.age ?? patient.age,
            addharDocuments,
            pastDocuments,
            currentDoctorId: doctorId ?? patient.currentDoctorId
        };

        const updatedPatient = await TenantPatient.findByIdAndUpdate(
            patientId,
            { $set: updateObject },
            { new: true }
        );

        auditLog({
            action: "UPDATE",
            module: "PATIENT",
            userId: req.user.id,
            oldData: { patientId: patient._id },
            newData: { patientId: updatedPatient._id },
            ip: req.ip,
            requestId: req.requestId
        });

        return res.status(200).json({
            success: true,
            message: "Patient Updated Successfully",
            data: updatedPatient
        });

    } catch (error) {
        console.error("Error while Updating Patient:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};


export const patientsByHospitalById = async (req, res, next) => {
    try {
        const id = req.query.hospitalId

        if (!id) return res.status(400).json({ message: 'hospital id is requried' })

        const tenant = await getTenantConnection(id);
        const TenantPatient = tenant.models.Patient;
        const patients = await TenantPatient.find({ hospitalId: id, isDeleted: false })

        return res.status(200).json({ message: 'success', data: patients })

    } catch (error) {
        console.error("Error in patientsByHospitalById:", error.message);
        next(error)
    }
}


export const getAllPatientRecords = async (req, res) => {
    try {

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
        const InitialAssesmentModel = getInitialAssessmentModel(conn)
        const PrescriptionModel = getPrescriptionModel(conn)

        let query = {}
        // const IntitalAssesmentModel = getIntiti

        // const startDate = new Date();
        // startDate.setHours(0, 0, 0, 0);

        // const endDate = new Date();
        // endDate.setHours(23, 59, 59, 999);

        // if (startDate && endDate) {
        //     const start = new Date(startDate);
        //     start.setHours(0, 0, 0, 0);
        //     const end = new Date(endDate);
        //     end.setHours(23, 59, 59, 999);
        //     query.updatedAt = { $gte: start, $lte: end };
        // }
        // else if (status === "postponed") {
        //     query.status = "Postponed";
        // }
        // else if (status === "cancel") {
        //     query.status = "Cancel";
        // }
        // else if (status === "all") { }

        // const { Prescription: TenantPrescription, InitialAssessment: TenantAssessment, Patient: TenantPatient } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            PatientModel.find(query)
                .populate({ path: "currentPrescriptionId", model: PrescriptionModel })
                .populate({ path: "initialAssementId", model: InitialAssesmentModel })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            PatientModel.countDocuments(query)
        ]);



        return res.status(200).json({
            message: "success",
            data: {
                data: patients,
                pagination: formatPaginationResponse([], total, page, limit).pagination
            }
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        res.status(500).json({ message: "Error fetching patients" });
    }
};



export const savePrescribtionData = async (req, res) => {
    try {
        const { patientId, doctorId, initialAssesmentId } = req.body
        // if (!uid) {
        //     return res.status(400).json({ message: 'patientId is required' })
        // }
        // const checkPatient = await PatientModel.findOne({ uid })

        // if (!checkPatient) {
        //     return res.status(404).json({ message: 'patient is not found' })
        // }

        const newPrescribtion = PrescribtionModel(req.body)
        await newPrescribtion.save()
        return res.status(200).json({ message: 'save successfully' })
    } catch (error) {
        console.log('while Initial Assessments', error);
    }
}

export const verifyUId = async (req, res) => {
    console.log(req.query);
    // const patient = await PatientModel.find()
    // console.log(patient);


    try {

        const { uid, patientId } = req.query
        if (!uid) {
            return res.status(400).json({ message: 'uidis required' })
        }

        const checkPatient = await PatientModel.findOne({})

        if (!checkPatient) {
            return res.status(404).json({ message: 'patient is not found' })
        }

        if (checkPatient?.uid === uid) {
            return res.status(200).json({ message: 'uid is match' })
        }
        return res.status(400).json({ message: 'uid is not match' })

    } catch (error) {
        console.log(`Error${error}`);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}

export const validateMobileNo = async (req, res, next) => {
    const { phone, hospitalId } = req.body;
    console.log("req.query", req.body);

    if (phone === '' || !phone) {
        return res.status(400).json({
            message: 'please give phone number'
        });
    }

    if (!hospitalId || !mongoose.isValidObjectId(hospitalId)) {
        return res.status(400).json({
            message: 'hospital id is required'
        });
    }

    const hospital = await HospitalModel.findById(hospitalId);

    if (!hospital) {
        return res.status(404).json({ message: "Hospital not found" });
    }
    const conn = await getConnection(hospital?.tenantDbName);
    const PatientModel = getPatientModel(conn);


    try {
        // Use tenant DB if hospitalId is provided


        const existPhone = await PatientModel.findOne({ phone: phone, isDeleted: false });

        if (existPhone) {
            return res.status(409).json({
                success: false,
                message: "Phone Number Already Exist!"
            });
        }

        // Fallback: no hospitalId context — return success (validation will happen on register)
        return res.status(200).json({ message: "Success" });

    } catch (error) {
        console.error("Error in validateMobileNo:", error.message);
        next(error)
    }
}
export const getAllPatients = async (req, res) => {
    try {

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            PatientModel.find()
                .skip(skip)
                .limit(limit),
            PatientModel.countDocuments()
        ]);

        return res.status(200).json({
            message: 'patients fetched',
            status: 200,
            ...formatPaginationResponse(patients, total, page, limit)
        })
    } catch (error) {
        console.log(`Error ${error}`);
        return res.status(500).json({
            message: 'Internal Server Error',
            status: 500
        })


    }
}
export const getAllPatientsAssement = async (req, res) => {
    try {
        const { page, limit, skip } = getPaginationOptions(req);

        const query = { patientId: { $exists: true } };

        const [assessments, total] = await Promise.all([
            InitialAssesment.find(query)
                .populate('patientId')
                .skip(skip)
                .limit(limit),
            InitialAssesment.countDocuments(query)
        ]);

        return res.status(200).json({
            message: 'patients fetched',
            status: 200,
            ...formatPaginationResponse(assessments, total, page, limit)
        })
    } catch (error) {
        console.log(`Error ${error}`);
        return res.status(500).json({
            message: 'Internal Server Error',
            status: 500
        })

    }
}




export const getPatientHistory = async (req, res) => {
    try {

        const { hospitalId, patientId } = req.query;
        if (!patientId) {
            return res.status(400).json({ message: "Patient ID is required" });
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
        const InitialAssesmentModel = getAssistantModel(conn)
        const PrescriptionModel = getPrescriptionModel(conn)
        const DoctorModel = getDoctorModel(conn)


        // const { Prescription: TenantPrescription, InitialAssessment: TenantAssessment, Patient: TenantPatient } = req.tenantModels;

        const [patient] = await Promise.all([
            PatientModel.findById(patientId)
                .select("treatmentHistory")
                .populate({
                    path: "treatmentHistory",
                    populate: [
                        { path: "initialAssementId", model: InitialAssesmentModel },
                        { path: "doctorId", model: DoctorModel },
                        { path: "prescriptionId", model: PrescriptionModel },
                    ]
                })
                .sort({ updatedAt: -1 })
                .lean(),
        ]);



        return res.status(200).json({
            message: "success",
            data: patient
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        res.status(500).json({ message: "Error fetching patients" });
    }
};


export const todayPatient = async (req, res) => {
    try {

        const { hospitalId } = req.query;
        const doctorId = req.user.id;
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);


        const profile = await UserModel.findById(doctorId).select("refId").lean()

        if (!profile && !profile?.refId) {
            return res.status(404).json({ message: "Profile Not Found" });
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

        const { page, limit, skip } = getPaginationOptions(req);

        // 1. Fetch patients (No cross-db populate)
        console.log("profile", profile);

        const [patients, todayConsultations, todayPrescription, totalPatient] = await Promise.all([
            PatientModel.find({
                currentDoctorId: profile?.refId,
                initialAssementId: { $ne: null },
                currentPrescriptionId: { $eq: null },
            })
                .populate({ path: 'initialAssementId', model: InitialAssesmentModel })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            PatientModel.countDocuments({
                currentDoctorId: profile?.refId,
                createdAt: { $gte: startOfDay, $lte: endOfDay }
            }),
            PatientModel.countDocuments({
                currentDoctorId: profile?.refId,
                createdAt: { $gte: startOfDay, $lte: endOfDay },
                initialAssementId: { $ne: null },
                currentPrescriptionId: { $ne: null },
            }),
            PatientModel.countDocuments({
                currentDoctorId: profile?.refId,
                initialAssementId: { $ne: null },
                currentPrescriptionId: { $eq: null },
            }),
        ]);


        // console.log("patients", patients);

        const paginatedData = formatPaginationResponse(patients, totalPatient, page, limit);

        console.log(patients, paginatedData);

        return res.status(200).json({
            message: 'success',
            metrices: {
                readyforConsultation: totalPatient,
                todayConsultations,
                todayPrescription
            },

            ...paginatedData

        })
    } catch (error) {
        console.error("Error in todayPatient:", error.message);
        res.status(500).json({ message: "Error fetching today's patients" });
    }
};


export const savePrescribtion = async (req, res) => {
    try {
        let {
            hospitalId,
            patientId,
            initialAssementId,
            prescriptionType,
            prescriptionMediciene,
            illness,
            symptoms,
            labTest,
        } = req.body;

        if (!hospitalId || !patientId) {
            return res.status(400).json({
                success: false,
                message: "Required fields missing: hospitalId, patientId",
            });
        }

        const [hospital, profile] = await Promise.all([
            HospitalModel.findById(hospitalId).select("tenantDbName").lean(),
            UserModel.findById(req.user.id).select("refId").lean()
        ])
        if (!profile && !profile?.refId) {
            return res.status(404).json({ message: "Profile not found" });
        }

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        if (typeof labTest === "string") {
            try { labTest = JSON.parse(labTest); } catch { labTest = []; }
        }

        const doctorId = profile?.refId;
        const conn = await getConnection(hospital?.tenantDbName)

        const DoctorModel = getDoctorModel(conn)
        const PatientModel = getPatientModel(conn)
        const PrescriptionModel = getPrescriptionModel(conn)





        const prescriptionImage = req.file?.path
            ? req.file?.path
            : null;

        const doctor = await DoctorModel.findById(doctorId).select("appointmentFees").lean();
        if (!doctor) {
            return res.status(404).json({ message: "Doctor not found" });
        }


        const payload = {
            patientId,
            initialAssementId,
            doctorId,
            hospitalId,
            prescriptionType,
            prescriptionMediciene,
            illness,
            symptoms,
            labTest,
            prescriptionfees: doctor?.appointmentFees,
            prescriptionImage,
        };

        const prescription = await PrescriptionModel.create(payload);

        const patient = await PatientModel.findById(patientId);
        if (!patient) return res.status(404).json({
            success: false,
            message: "Patient not found",
        });

        const updatedPatient = await PatientModel.findByIdAndUpdate(
            patientId,
            {
                currentDoctorId: doctorId,
                currentPrescriptionId: prescription._id,
                isPrescbribedDone: true,
                status: "Prescribed",
                $push: {
                    treatmentHistory: {
                        doctorId,
                        initialAssementId: initialAssementId,
                        prescriptionId: prescription._id,
                        diagnosis: illness,
                        notes: symptoms,
                        status: "Prescribed",
                        treatedAt: new Date(),
                        pastPatientRecord: patient?.pastDocuments,
                        addharDocumnets: patient?.addharDocumnets
                    }
                }
            },
            { new: true }
        );

        if (!updatedPatient) {
            return res.status(400).json({ success: false, message: "Patient update failed" });
        }

        await HospitalModel.findByIdAndUpdate(
            hospitalId,
            {
                $inc: {
                    totalPrescribtion: 1,
                    totalRevenue: Number(doctor?.appointmentFees),
                },
            },
            { new: true }
        );

        // --- Render prescription using hospital template ---
        try {
            const { PrescriptionTemplate, InitialAssessment: TenantAssessment } = req.tenantModels;
            const template = await PrescriptionTemplate.findOne({ isActive: true, isDeleted: false }).lean();
            if (template) {
                const assessment = initialAssementId
                    ? await TenantAssessment.findById(initialAssementId).lean()
                    : null;
                const renderedHtml = renderPrescription(template, {
                    doctor: profile,
                    patient,
                    prescription: prescription.toObject(),
                    assessment,
                });
                await TenantPrescription.findByIdAndUpdate(prescription._id, {
                    renderedHtml,
                    templateId: template._id,
                });
                prescription.renderedHtml = renderedHtml;
            }
        } catch (renderErr) {
            console.error("[Template Render] Non-fatal render error:", renderErr.message);
        }

        return res.status(200).json({
            success: true,
            message: "Prescription saved successfully",
            data: prescription,
        });

    } catch (error) {
        console.error("savePrescribtion Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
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
            PatientModel.countDocuments({ registerarId: profile.refId, createdAt: { $gte: startOfDay, $lte: endOfDay } }),
            PatientModel.countDocuments({ registerarId: profile.refId, initialAssementId: { $eq: null } }),
            PatientModel.countDocuments({ registerarId: profile.refId }),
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