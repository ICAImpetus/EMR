import bcrypt from "bcryptjs";
import { generateToken } from "../utills/jwtToken.js";
// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import { getMasterConnection, getTenantConnection, MasterConn, getUsertModel } from "../utills/tenantDbManager.js";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";



const UserModel = getUsertModel()
const HospitalModel = getMasterConnection(MasterConn)

export const getProfile = async (req, res) => {
    try {
        const user = req.user
        const profile = await UserModel.findById(user?.id).select('-password').populate('hospitalId')
        if (!profile) return res.status(404).json({ message: "user not found" });

        return res.status(200).json({ message: "Success", data: profile });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const findHospitalByMedicalDirectorId = async (req, res) => {
    try {
        const user = req.user
        if (!user.id) return res.status(400).json({ message: 'medicalDirector id is requried' })

        const hosptial = await HospitalModel.findOne({ medicalDirector: user.id, isDeleted: false })
        return res.status(200).json({ message: 'success', data: hosptial })

    } catch (error) {
        console.error("Error in findHospitalByMedicalDirectorId:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}


export const allPatients = async (req, res) => {
    try {
        const date = req.query?.date;
        const status = req.query?.status;
        const user = req.user
        const profile = await UserModel.findById(user?.id)
        if (!profile) return res.status(404).json({ message: "user not found" });

        let query = {
            isDeleted: false,
            hospitalId: profile?.hospitalId
        };

        if (date) {
            const selected = new Date(date);
            const start = new Date(selected); start.setHours(0, 0, 0, 0);
            const end = new Date(selected); end.setHours(23, 59, 59, 999);
            query.updatedAt = { $gte: start, $lte: end };
            query.initialAssementId = { $ne: null };
        }
        else if (status === "today") {
            const start = new Date(); start.setHours(0, 0, 0, 0);
            const end = new Date(); end.setHours(23, 59, 59, 999);
            query.updatedAt = { $gte: start, $lte: end };
            query.initialAssementId = { $ne: null };
        }
        else if (status === "postponed") {
            query.status = "Postponed";
        }
        else if (status === "rx-done") {
            query.currentPrescriptionId = { $ne: null };
        }
        else if (status === "cancel") {
            query.status = "Cancel";
        }
        else if (status === "all") { }

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const TenantPatient = req.tenantModels.Patient;

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            TenantPatient.find(query)
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit),
            TenantPatient.countDocuments(query)
        ]);

        return res.status(200).json({
            message: "success",
            status: 200,
            ...formatPaginationResponse(patients, total, page, limit)
        });

    } catch (error) {
        console.error("Error in allPatients:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const hosptialPatients = async (req, res) => {
    try {
        const user = req.user;

        const profile = await UserModel
            .findById(user?.id)
            .populate('hospitalId');

        if (!profile) {
            return res.status(404).json({ message: "User not found" });
        }

        const { status } = req.query;

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const TenantPatient = req.tenantModels.Patient;

        const patients = await TenantPatient
            .find({
                isDeleted: false,
                hospitalId: profile.hospitalId,
                updatedAt: { $gte: todayStart, $lte: todayEnd }
            });

        let startDate;
        let endDate = new Date();
        const now = new Date();

        if (status === "weekly") {
            startDate = new Date();
            startDate.setDate(now.getDate() - 6);
            startDate.setHours(0, 0, 0, 0);
            endDate.setHours(23, 59, 59, 999);
        }
        else if (status === "monthly") {
            startDate = new Date();
            startDate.setDate(now.getDate() - 29);
            startDate.setHours(0, 0, 0, 0);
            endDate.setHours(23, 59, 59, 999);
        }
        else if (status === "yearly") {
            startDate = new Date();
            startDate.setDate(now.getDate() - 364);
            startDate.setHours(0, 0, 0, 0);
            endDate.setHours(23, 59, 59, 999);
        }
        else {
            startDate = new Date();
            startDate.setHours(0, 0, 0, 0);
            endDate.setHours(23, 59, 59, 999);
        }

        const TenantPrescription = req.tenantModels.Prescription;
        const prescriptions = await TenantPrescription.find(
            {
                isDeleted: false,
                hospitalId: profile.hospitalId,
                createdAt: { $gte: startDate, $lte: endDate }
            },
            { prescriptionfees: 1, _id: 0 }
        );

        const fees = prescriptions.map(p => p.prescriptionfees);

        return res.status(200).json({
            message: "success",
            status: 200,
            data: patients,
            prescriptionPeriod: status || "today",
            prescriptionFees: fees,
        });

    } catch (error) {
        console.error("Error in hosptialPatients:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};


export const findHospital = async (req, res) => {
    try {
        const user = req.user

        const profile = await UserModel.findById(user?.id)
        if (!profile) return res.status(404).json({ message: "user not found" });

        const id = profile?.hospitalId
        if (!id) return res.status(400).json({ message: 'hospital id is requried' })

        const hosptial = await HospitalModel.findOne({
            _id: id, isDeleted: false,
        }).populate({
            path: "supportedDepartments",
            populate: {
                path: "doctorIds",
                match: { isDeleted: false },
                populate: {
                    path: "personalAssistantId",
                    match: { isDeleted: false },
                }
            },
        }).populate('medicalDirector')

        const hosptialData = hosptial.toObject();

        // 2. Fetch LetterPad from Tenant DB
        try {
            const tenant = await getTenantConnection(id);
            const { LetterPad } = tenant.models;
            const letterPad = await LetterPad.findOne({ isDeleted: false }).sort({ createdAt: -1 }).lean();
            if (letterPad) {
                hosptialData.customLetterPad = letterPad;
            }
        } catch (e) {
            console.error(`[Tenant] Failed to fetch LetterPad for hospital ${id}:`, e.message);
        }

        return res.status(200).json({
            message: 'success', data: hosptialData,
        })

    } catch (error) {
        console.error("Error in findHospital:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}
