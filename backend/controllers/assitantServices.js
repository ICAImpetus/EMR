// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import bcrypt from "bcryptjs";
import { getMasterConnection, getTenantConnection, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";



const UserModel = getUsertModel()
const HospitalModel = getMasterConnection(MasterConn)

export const saveInitialAssessment = async (req, res, next) => {
    try {
        const { patientId, initialAssessment } = req.body;

        if (!patientId || !initialAssessment) {
            return res.status(400).json({
                success: false,
                message: "patientId and initialAssessment are required"
            });
        }

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const { InitialAssessment: TenantAssessment, Patient: TenantPatient } = req.tenantModels;

        const assessment = await TenantAssessment.create({
            patientId,

            vitals: {
                bp: initialAssessment?.vitals?.bp || "",
                heartRate: initialAssessment?.vitals?.heartRate || "",
                temperature: initialAssessment?.vitals?.temperature || "",
                respRate: initialAssessment?.vitals?.respRate || "",
                spo2: initialAssessment?.vitals?.spo2 || "",
                weight: initialAssessment?.vitals?.weight || "",
                height: initialAssessment?.vitals?.height || "",
                bloodgroup: initialAssessment?.vitals?.bloodgroup || ""

            },

            complaint: initialAssessment?.complaint || "",
            medicalHistory: initialAssessment?.medicalHistory || "",
            physicalExam: initialAssessment?.physicalExam || "",
            notes: initialAssessment?.notes || "",

            selectedSym: initialAssessment?.selectedSym || [],

            createdBy: req.user?._id
        });

        const updated = await TenantPatient.findByIdAndUpdate(patientId, {
            $set: {
                initialAssementId: assessment._id,
                status: "Assessment Done"
            }
        })

        if (updated) {
            return res.status(200).json({
                success: true,
                message: "Initial assessment saved successfully",
                data: assessment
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

        // Base query
        let query = { registerarId: user.id, initialAssementId: { $eq: null }, currentPrescriptionId: { $eq: null } };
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

        const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        // Fetch patients with population
        const [patients, todayPatients, pendingAssessment, totalPatient] = await Promise.all([
            TenantPatient.find(query)
                .populate("initialAssementId")
                .populate({
                    path: "treatmentHistory",
                    populate: [
                        { path: "prescriptionId", model: TenantPrescription },
                        { path: "initialAssementId", model: TenantAssessment },
                    ],
                })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TenantPatient.countDocuments({ registerarId: user.id, createdAt: { $gte: startOfDay, $lte: endOfDay } }),
            TenantPatient.countDocuments({ registerarId: user.id, initialAssementId: { $eq: null } }),
            TenantPatient.countDocuments(query),
        ])

        // Manual Join for currentDoctorId (Doctor Name)
        const doctorIds = [...new Set(patients.map(p => p.currentDoctorId).filter(id => id))];
        const doctors = await UserModel.find({ _id: { $in: doctorIds } }).select('name').lean();
        const doctorMap = new Map(doctors.map(d => [d._id.toString(), d.name]));

        const enrichedPatients = patients.map(p => ({
            ...p,
            currentDoctorId: p.currentDoctorId ? { _id: p.currentDoctorId, name: doctorMap.get(p.currentDoctorId.toString()) } : null
        }));

        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(enrichedPatients, totalPatient, page, limit),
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

        let query = {
            registerarId: user?.id,
            currentPrescriptionId: { $ne: null }
        };

        //  Date range filter
        if (startDate && endDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);

            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);

            query.updatedAt = { $gte: start, $lte: end };
        }

        // Status filters
        if (status === "today") {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const endOfDay = new Date();
            endOfDay.setHours(23, 59, 59, 999);

            query.updatedAt = { $gte: startOfDay, $lte: endOfDay };
        }

        if (status === "postponed") {
            query.status = "Postponed";
        }

        if (status === "cancel") {
            query.status = "Cancel";
        }

        const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            TenantPatient.find(query)
                .populate("initialAssementId currentPrescriptionId")
                .populate({
                    path: "treatmentHistory",
                    populate: [
                        { path: "prescriptionId", model: TenantPrescription },
                        { path: "initialAssementId", model: TenantAssessment }
                    ]
                })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TenantPatient.countDocuments(query)
        ]);

        // Manual Join for currentDoctorId (Doctor Name)
        const doctorIds = [...new Set(patients.map(p => p.currentDoctorId).filter(id => id))];
        const doctors = await UserModel.find({ _id: { $in: doctorIds } }).select('name').lean();
        const doctorMap = new Map(doctors.map(d => [d._id.toString(), d.name]));

        const enrichedPatients = patients.map(p => ({
            ...p,
            currentDoctorId: p.currentDoctorId ? { _id: p.currentDoctorId, name: doctorMap.get(p.currentDoctorId.toString()) } : null
        }));

        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(enrichedPatients, total, page, limit)
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        next(error)
    }
};

export const getAssessmentPatients = async (req, res, next) => {
    try {
        const user = req.user;
        let query = {
            registerarId: user?.id,
        };

        const { InitialAssessment: TenantAssessment, Patient: TenantPatient, Prescription: TenantPrescription } = req.tenantModels;


        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            TenantPatient.find(query)
                .populate("initialAssementId")
                .populate({
                    path: "treatmentHistory",
                    populate: [
                        { path: "prescriptionId", model: TenantPrescription },
                        { path: "initialAssementId", model: TenantAssessment }
                    ]
                })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            TenantPatient.countDocuments(query)
        ]);

        // Manual Join for currentDoctorId (Doctor Name)
        const doctorIds = [...new Set(patients.map(p => p.currentDoctorId).filter(id => id))];
        const doctors = await UserModel.find({ _id: { $in: doctorIds } }).select('name').lean();
        const doctorMap = new Map(doctors.map(d => [d._id.toString(), d.name]));

        const enrichedPatients = patients.map(p => ({
            ...p,
            currentDoctorId: p.currentDoctorId ? { _id: p.currentDoctorId, name: doctorMap.get(p.currentDoctorId.toString()) } : null
        }));


        return res.status(200).json({
            message: "success",
            ...formatPaginationResponse(enrichedPatients, total, page, limit)
        });

    } catch (error) {
        console.error("Error in getAssessmentPatients:", error.message);
        next(error)
    }
};

export const getProfile = async (req, res, next) => {
    try {
        const user = req.user
        const masterUser = await UserModel.findById(user?.id).select('-password').lean();
        if (!masterUser) return res.status(404).json({ message: "user not found" });

        // Resolve HospitalID (Zero-Knowledge)
        let hospitalId = null;
        if (masterUser.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: masterUser._id }, { admins: masterUser._id }],
                isDeleted: false
            }).select('_id');
            if (h) hospitalId = h._id;
        }

        let profile = null;
        let assignDoctors = [];

        if (hospitalId) {
            const tenant = await getTenantConnection(hospitalId);
            const assistantProfile = await tenant.models.AssistantProfile.findOne({ userId: masterUser._id }).lean();
            profile = assistantProfile;

            if (assistantProfile && assistantProfile.assignedDoctors && assistantProfile.assignedDoctors.length > 0) {
                try {
                    const doctors = await UserModel.find({
                        _id: { $in: assistantProfile.assignedDoctors },
                        isDeleted: false
                    }).select('name _id').lean();

                    const doctorIds = doctors.map(d => d._id);
                    const doctorProfiles = await tenant.models.DoctorProfile.find({
                        userId: { $in: doctorIds }
                    }).populate('department', 'name').lean();

                    const profileMap = new Map(doctorProfiles.map(p => [p.userId.toString(), p]));

                    assignDoctors = doctors.map(doc => {
                        const drProfile = profileMap.get(doc._id.toString());
                        return {
                            _id: doc._id,
                            name: doc.name,
                            departmentName: drProfile?.department?.name || "General"
                        };
                    });
                } catch (error) {
                    console.error("Error populating PA assigned doctors in getProfile:", error.message);
                }
            }
        }

        return res.status(200).json({
            message: "Success",
            data: {
                ...masterUser,
                hospitalId,
                profile,
                assignDoctors
            }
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

export const registerPatient = async (req, res, next) => {
    // This route is currently disabled/commented out — uses tenant models now via commonServices
};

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