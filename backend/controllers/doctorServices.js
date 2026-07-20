// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import bcrypt from "bcryptjs";
import mongoose, { model } from "mongoose";
import axios from "axios";
import path from "path";
import { createAuditLog } from "./auditLogServices.js";
import { getAssistantModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getIllnessModel, getInitialAssessmentModel, getLabTestModel, getMasterConnection, getMedicationModel, getPatientModel, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";
import { renderPrescription } from "../utills/templateRenderer.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { notifyUser, connectedClients } from "../utills/socketManager.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()



export const createDoctor = async (req, res) => {
    const { name, email, password, hospital, branch } = req.body;
    const { hospitalId, branchId } = req.query
    const cleanPassword = password?.trim();

    try {
        const missingFields = [];
        if (!name) missingFields.push("name");
        if (!email) missingFields.push("email");
        if (!cleanPassword) missingFields.push("password");
        if (!hospitalId) missingFields.push("hospital");
        if (!branchId) missingFields.push("branch");
        if (missingFields.length > 0) {
            return res.status(400).json({ message: `Required fields are missing: ${missingFields.join(", ")}` });
        }

        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const userExists = await UserModel.findOne({ email });
        if (userExists) return res.status(400).json({ message: "User already exists" });

        const hashedPassword = await bcrypt.hash(cleanPassword, 10);

        // 3. Create Profile in TENANT DB (Clinical details)
        const conn = await getConnection(hospital?.tenantDbName);
        const DoctorModel = getDoctorModel(conn)
        const DepartmentModel = getDepartmentModel(conn)


        const rawTimings = req.body.timings || {};
        const normalizedTimings = {
            morning: typeof rawTimings.morning === 'string' ? { start: rawTimings.morning, end: '' } : { start: rawTimings.morning?.start || '', end: rawTimings.morning?.end || '' },
            evening: typeof rawTimings.evening === 'string' ? { start: rawTimings.evening, end: '' } : { start: rawTimings.evening?.start || '', end: rawTimings.evening?.end || '' }
        };

        const doctor = await DoctorModel.create({
            hospitalId: hospital,
            branchId: branch,
            name,
            contact: req.body.contactNumber,
            gender: req.body.gender,
            appointmentFees: Number(req.body.consultationCharges) || 0,
            experience: Number(req.body.experience) || 0,
            department: mongoose.Types.ObjectId.isValid(req.body.department) ? req.body.department : null,
            designation: req.body.designation,
            specialties: req.body.specialties,
            degrees: req.body.degrees,
            opdDays: req.body.opdDays,
            timings: normalizedTimings,
            videoConsultation: req.body.videoConsultation,
            masters: req.body.masters,
            title: req.body.title,
            teleMedicine: req.body.teleMedicine,
            additionalInfo: req.body.additionalInfo,
            countryCode: req.body.countryCode,
            whatsappNumber: req.body.whatsappNumber,
            opdNo: req.body.opdNo,
        });

        // 4. Auto-assign to Department if provided
        if (doctor.department) {
            await DepartmentModel.findByIdAndUpdate(doctor.department, {
                $addToSet: { doctors: doctor?._id }
            });
        }
        // 1. Create User in MASTER DB
        const user = await UserModel.create({
            name,
            email,
            password: hashedPassword,
            role: 'doctor',
            contact: req.body.contactNumber,
            hospitals: [hospital?._id],
            branches: [branchId],
            status: true,
            refId: doctor?._id
        });

        await createAuditLog({
            action: 'USER_CREATED',
            performedBy: req.user.id,
            targetUser: user._id,
            details: `Created new doctor: ${name}`,
            hospitalId: hospital,
            branchId: branch
        });

        return res.status(201).json({ message: "Doctor created successfully", data: user });
    } catch (error) {
        console.error("Error in createDoctor:", error.message);
        return res.status(500).json({ message: "Internal server error", error: error.message });
    }
}

export const PACreate = async (req, res) => {
    try {
        const { name, email, password, contact, assignedDoctors, shiftTiming, experience, qualification } = req.body;

        const { hospitalId, branchId } = req.query

        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const userExists = await UserModel.findOne({ email });
        if (userExists) return res.status(400).json({ message: "User already exists" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const conn = await getConnection(hospital?.tenantDbName)
        const PersonalAssitantModel = getAssistantModel(conn)
        const pa = await PersonalAssitantModel.create({
            hospitalId: hospital,
            branchId: branchId,
            name,
            contact,
            qualification,
            experience,
            shiftTiming: shiftTiming || "General Shift",
            assignedDoctors: assignedDoctors,
        });

        // 1. Create User in MASTER DB
        const user = await UserModel.create({
            name,
            email,
            password: hashedPassword,
            contact,
            role: 'personalAssistant',
            hospitals: [hospital?._id],
            branches: [branchId],
            refId: pa?._id,
            status: true,
        });
        await createAuditLog({
            action: 'USER_CREATED',
            performedBy: req.user.id,
            targetUser: user._id,
            details: `Created new Personal Assistant: ${name}`,
            hospitalId: hospital,
            branchId: branchId
        });

        return res.status(201).json({ message: "Personal Assistant created successfully", data: user });
    } catch (error) {
        console.error("Error in PACreate:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
}

export const getAllDoctorsByBranch = async (req, res) => {
    try {
        const { branchId, hospitalId } = req.query;
        if (!hospitalId) return res.status(400).json({ message: "Hospital ID is required" });

        // Validate IDs
        if (
            !branchId ||
            !hospitalId ||
            !mongoose.Types.ObjectId.isValid(branchId) ||
            !mongoose.Types.ObjectId.isValid(hospitalId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid branchId and hospitalId are required",
            });
        }

        // Check hospital (master DB)
        const hospital = await HospitalModel.findById({
            _id: hospitalId,
            isDeleted: false,
        }).select("tenantDbName").lean();

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "Hospital not found",
            });
        }

        // Get tenant DB connection
        const conn = await getConnection(hospital?.tenantDbName);
        // 1. Fetch Tenant Profiles
        const Doctor = getDoctorModel(conn)
        const profiles = await Doctor.find({ isDeleted: false }).lean();

        return res.status(200).json({ message: "Success", data: profiles });
    } catch (error) {
        console.error("Error in getAllDoctorsByBranch:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
}

export const getAllAssistantByBranch = async (req, res) => {
    try {
        const { branchId, hospitalId } = req.query;
        if (!hospitalId) return res.status(400).json({ message: "Hospital ID is required" });

        // Validate IDs
        if (
            !branchId ||
            !hospitalId ||
            !mongoose.Types.ObjectId.isValid(branchId) ||
            !mongoose.Types.ObjectId.isValid(hospitalId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid branchId and hospitalId are required",
            });
        }

        // Check hospital (master DB)
        const hospital = await HospitalModel.findById({
            _id: hospitalId,
            isDeleted: false,
        }).select("tenantDbName").lean();

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "Hospital not found",
            });
        }

        // Get tenant DB connection
        const conn = await getConnection(hospital?.tenantDbName);
        // 1. Fetch Tenant Profiles
        const Assistant = getAssistantModel(conn)
        const profiles = await Assistant.find({ isDeleted: false, branchId }).lean();

        return res.status(200).json({ message: "Success", data: profiles });
    } catch (error) {
        console.error("Error in getAllAssistantByBranch:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
}


export const getProfile = async (req, res) => {
    try {
        const user = req.user;
        const masterUser = await UserModel.findById(user.id).lean();
        if (!masterUser) return res.status(404).json({ message: "User not found" });

        // Strip password
        delete masterUser.password;

        // Resolve HospitalID (Zero-Knowledge)
        let hospitalId = null;
        if (masterUser.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: masterUser._id }, { admins: masterUser._id }],
                isDeleted: false
            }).select('_id');
            if (h) hospitalId = h._id;
        }

        if (!hospitalId) {
            return res.status(200).json({ message: "Success", data: masterUser });
        }

        let profile = null;
        let assignDoctors = [];

        if (masterUser.role === 'doctor') {
            profile = await tenant.models.DoctorProfile.findOne({ userId: masterUser._id }).lean();
        } else if (masterUser.role === 'personalAssistant') {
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
                assignDoctors // Frontend expects this in the root of data or inside profile, but based on login it is in profile root
            }
        });
    } catch (error) {
        console.error("Error in getProfile:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const editProfile = async (req, res) => {
    try {
        const user = req.user;
        const { name, email, contact, oldPassword, newPassword, ...profileData } = req.body;

        const masterUser = await UserModel.findById(user.id);
        if (!masterUser) return res.status(404).json({ message: "User not found" });

        // Verify old password if changing password
        if (oldPassword) {
            const isMatch = await bcrypt.compare(oldPassword, masterUser.password);
            if (!isMatch) return res.status(402).json({ message: "Incorrect Password" });
        }


        // 1. Update Master User (allowlisted fields only)
        if (name) masterUser.name = name;
        if (email) masterUser.email = email;
        if (contact) masterUser.contact = contact;
        if (newPassword) {
            masterUser.password = await bcrypt.hash(newPassword, 10);
        }
        await masterUser.save();

        // 2. Resolve HospitalID (Zero-Knowledge)
        const h = await HospitalModel.findOne({
            $or: [{ staff: masterUser._id }, { admins: masterUser._id }],
            isDeleted: false
        }).select('_id');

        const hospitalId = h?._id;

        // 3. Update Tenant Profile (allowlisted profile fields)
        if (hospitalId && (masterUser.role === 'doctor' || masterUser.role === 'personalAssistant')) {
            const tenant = await getTenantConnection(hospitalId);
            const ProfileModel = masterUser.role === 'doctor' ? tenant.models.DoctorProfile : tenant.models.AssistantProfile;

            // Allowlisted profile fields
            const PROFILE_ALLOWED = masterUser.role === 'doctor'
                ? ['gender', 'refId', 'appointmentFees', 'experience', 'designation', 'specialties', 'degrees', 'opdDays', 'timings', 'videoConsultation', 'masters', 'title', 'teleMedicine', 'additionalInfo', 'countryCode', 'whatsappNumber', 'opdNo']
                : ['gender', 'qualification', 'experience', 'shiftTiming', 'assignedDoctors'];

            const safeProfileData = {};
            PROFILE_ALLOWED.forEach(key => { if (profileData[key] !== undefined) safeProfileData[key] = profileData[key]; });

            await ProfileModel.findOneAndUpdate(
                { userId: masterUser._id },
                { $set: { ...safeProfileData, name: name || masterUser.name, contact: contact || masterUser.contact } },
                { upsert: true, new: true }
            );
        }

        return res.status(200).json({ message: "Profile updated successfully" });
    } catch (error) {
        console.error("Error in editProfile:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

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

export const getAllIllness = async (req, res) => {
    try {

        const IllnessModel = getIllnessModel()
        const MedicationModel = getMedicationModel()
        const LabtestModel = getLabTestModel()
        const [Illness, Mediciene, Labtest] = await Promise.all([
            IllnessModel.find(),
            MedicationModel.find(),
            LabtestModel.find(),
        ])
        return res.status(200).json({
            message: 'success', data: {
                Illness,
                Mediciene,
                Labtest
            }
        })
    } catch (error) {
        console.error("Error in getAllIllness:", error.message);
        res.status(500).json({ message: "Error fetching illness data" });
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


export const verifyPin = async (req, res) => {
    try {
        const { tpin } = req.body;

        if (!tpin) {
            return res.status(400).json({ message: "Pin is required" });
        }

        if (tpin !== "123456") {
            return res.status(401).json({ message: "Pin is wrong" });
        }

        return res.status(200).json({ message: "Success" });

    } catch (error) {
        console.error("Verify Pin:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const dailyActivity = async (req, res) => {
    try {
        const user = req.user;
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
                currentDoctorId: user?.id,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
            }).sort({ updatedAt: -1 }),

            TenantPatient.find({
                currentDoctorId: user?.id,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                currentPrescriptionId: { $ne: null }
            }).sort({ updatedAt: -1 }),

            TenantPatient.find({
                currentDoctorId: user?.id,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                status: "Postponed"
            }).sort({ updatedAt: -1 }),

            TenantPatient.find({
                currentDoctorId: user?.id,
                updatedAt: { $gte: startOfDay, $lte: endOfDay },
                status: "Cancel"
            }).sort({ updatedAt: -1 })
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
        res.status(500).json({ message: "Internal Server Error" });
    }
}

export const askAI = async (req, res) => {
    try {
        const { question } = req.body;
        if (!question) return res.status(400).json({ message: "Question is required" });

        const askUrl = process.env.RUCHIT_LINK.replace('/summarise', '/ask');
        console.log("Calling Ask AI:", askUrl);

        const response = await axios.post(askUrl, { question }, {
            headers: { 'Content-Type': 'application/json' }
        });

        console.log("Ask AI Response:", JSON.stringify(response.data, null, 2));

        return res.status(200).json(response.data);
    } catch (error) {
        console.error("Ask AI error:", error.message);
        if (error.response) {
            console.error("AI Service Error Details:", JSON.stringify(error.response.data, null, 2));
        }
        return res.status(500).json({ message: "AI service error", error: error.message });
    }
}

export const summarizeAI = async (req, res) => {
    try {
        const { patientId } = req.body;
        if (!patientId) return res.status(400).json({ message: "Patient ID is required" });

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }

        const { Patient: TenantPatient } = req.tenantModels;
        const patient = await TenantPatient.findById(patientId);
        if (!patient) return res.status(404).json({ message: "Patient not found" });

        const getMimeType = (filePath) => {
            const ext = path.extname(filePath).toLowerCase();
            const mimeMap = {
                '.pdf': 'application/pdf',
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.png': 'image/png',
            };
            return mimeMap[ext] || 'application/octet-stream';
        };

        const files = [];
        if (patient.pastDocuments && Array.isArray(patient.pastDocuments)) {
            patient.pastDocuments.forEach(category => {
                if (category.files && Array.isArray(category.files)) {
                    category.files.forEach(file => {
                        const fullPath = path.resolve(process.cwd(), file.path);
                        files.push({
                            path: fullPath,
                            originalname: path.basename(file.path),
                            mimetype: getMimeType(file.path)
                        });
                    });
                }
            });
        }

        console.log(`Summarizing ${files.length} files for patient ${patientId}`);
        files.forEach(f => console.log(` - File: ${f.path} (${f.mimetype})`));

        if (files.length === 0) {
            return res.status(400).json({ message: "No documents found to summarize" });
        }

        const summary = await getPatientSummary(files);
        console.log("Summarize AI Raw Response:", JSON.stringify(summary, null, 2));

        if (summary) {
            await TenantPatient.findByIdAndUpdate(patientId, {
                pastDocumentSummary: summary
            });
            return res.status(200).json({ message: "Summarized successfully", data: summary });
        } else {
            return res.status(500).json({ message: "Summarization failed - AI returned no data" });
        }
    } catch (error) {
        console.error("Summarize AI error:", error.message);
        return res.status(500).json({ message: "AI service error", error: error.message });
    }
}

export const savePatientSummary = async (req, res) => {
    try {
        const { patientId, summary } = req.body;
        if (!patientId || !summary) return res.status(400).json({ message: "Patient ID and summary are required" });

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }

        const { Patient: TenantPatient } = req.tenantModels;
        await TenantPatient.findByIdAndUpdate(patientId, {
            pastDocumentSummary: summary
        });

        return res.status(200).json({ message: "Summary saved successfully" });
    } catch (error) {
        console.error("Save summary error:", error.message);
        return res.status(500).json({ message: "Internal server error", error: error.message });
    }
}

/**
 * POST /doctor/call-next-patient
 * Doctor presses "Call Next Patient" → all assigned PAs get a live WebSocket push.
 */
export const callNextPatient = async (req, res) => {
    try {
        const doctorId = req.user.id;

        // 1. Get doctor's display name from master DB
        const doctorUser = await UserModel.findById(doctorId).select('name').lean();
        const doctorName = doctorUser?.name || 'Doctor';

        // 2. Find all AssistantProfiles assigned to this doctor (tenant DB)
        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }

        const { AssistantProfile } = req.tenantModels;
        // Find PAs assigned to this doctor
        const pas = await AssistantProfile.find({
            assignedDoctors: doctorId,
            isDeleted: false
        });

        console.log(`[DoctorCall] Doctor ID: ${doctorId}`);

        const assignedPAs = await AssistantProfile.find({
            assignedDoctors: { $in: [new mongoose.Types.ObjectId(doctorId)] },
            isDeleted: false
        }).select('userId name').lean();

        console.log(`[DoctorCall] Found ${assignedPAs.length} assigned PAs in DB`);
        assignedPAs.forEach(pa => {
            console.log(`[DoctorCall] Found PA: ${pa.name} with userId: ${pa.userId}`);
        });

        if (!assignedPAs || assignedPAs.length === 0) {
            return res.status(200).json({ message: "No PAs assigned to you", notified: 0 });
        }

        // 3. Push WebSocket notification to each online PA
        const payload = {
            type: 'CALL_NEXT_PATIENT',
            doctorId,
            doctorName,
            message: `Dr. ${doctorName} is calling the next patient. Please send them in.`,
            timestamp: new Date().toISOString(),
        };

        let notifiedCount = 0;
        for (const pa of assignedPAs) {
            const sent = notifyUser(pa.userId.toString(), payload);
            if (sent) notifiedCount++;
        }

        console.log(`[callNextPatient] Doctor ${doctorName} notified ${notifiedCount}/${assignedPAs.length} PA(s)`);

        return res.status(200).json({
            message: `Notification sent to ${notifiedCount} PA(s)`,
            totalPAs: assignedPAs.length,
            notified: notifiedCount,
            debug: {
                targets: assignedPAs.map(pa => pa.userId?.toString()),
                connected: Array.from(connectedClients.keys()),
                doctorId: doctorId
            }
        });
    } catch (error) {
        console.error("callNextPatient error:", error.message);
        return res.status(500).json({ message: "Internal server error", error: error.message });
    }
}
