import bcrypt from 'bcryptjs'
import { generateToken } from "../utills/jwtToken.js";
// import HospitalModel from '../models/masterdb/hospital.js';
// import UserModel from '../models/masterdb/userModel.js';
import { createAuditLog } from './auditLogServices.js';
import { getAuditLogModel, getBranchModel, getConnection, getDepartmentModel, getHospitalModel, getPatientModel, getUsertModel, MasterConn } from '../utills/tenantDbManager.js';
// import AuditLog from '../models/masterdb/auditLogModel.js';
import { getPaginationOptions, formatPaginationResponse } from '../utills/pagination.js';
import mongoose from 'mongoose';



const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()

export const signupSuperAdmin = async (req, res) => {
    try {
        const { name, contact, email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "Email already registered" });
        }

        const hashedPassword = await bcrypt.hash(JSON.stringify(password), 10);

        const newUser = await UserModel.create({
            name,
            email,
            contact,
            password: hashedPassword,
            role: 'superadmin',
            status: true
        });

        const token = generateToken(newUser);

        return res.status(201).json({
            message: "Signup Successful",
            token,
            data: newUser?._id
        });
    } catch (error) {
        console.error("Error in signup:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};


export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await UserModel.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const token = generateToken(user);

        return res.status(200).json({
            message: "Login Successful",
            token,
            user: {
                id: user._id,
                email: user.email,
                name: user.name,
            },
        });
    } catch (error) {
        console.error("Error in login:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const getProfile = async (req, res) => {
    try {
        const user = req.user;
        const profile = await UserModel.findById(user.id).lean();
        if (!profile) return res.status(404).json({ message: "User not found" });

        // Zero-Knowledge Identity Resolution
        let resolvedHospitalId = null;
        if (profile.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: profile._id }, { admins: profile._id }],
                isDeleted: false
            }).select('_id');
            if (h) resolvedHospitalId = h._id;
        }

        // Strip password from output
        delete profile.password;

        return res.status(200).json({
            message: "Success",
            data: {
                ...profile,
                hospitalId: resolvedHospitalId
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
        const { name, email, contact, oldPassword, newPassword } = req.body;

        const profile = await UserModel.findById(user?.id);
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
        }, { new: true });

        if (!updated) return res.status(400).json({ message: "Error Update in Document" });

        // Strip password from response
        const result = updated.toObject();
        delete result.password;

        return res.status(200).json({ message: "Success", data: result });
    } catch (error) {
        console.error("Error in editProfile:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const addAdmin = async (req, res) => {
    try {
        const { name, email, contact, password, creationfor, experience, role, branchId, whatsappNumber } = req.body;

        if (!email || !password) return res.status(400).json({ message: 'Email and Password are required' });

        const checkAdmin = await UserModel.findOne({ email: email, isDeleted: false });
        if (checkAdmin) return res.status(400).json({ message: 'Email already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);

        const hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
        const branchIds = Array.isArray(branchId) ? branchId : (branchId ? [branchId] : hospitalIds);

        const newAdmin = await UserModel.create({
            role: role || 'admin',
            name,
            email,
            contact,
            password: hashedPassword,
            experience: Number(experience) || 0,
            whatsappNumber: whatsappNumber || null,
            status: true,
            hospitalId: hospitalIds.length > 0 ? hospitalIds[0] : null,
            hospitalIds: hospitalIds
        });

        // 2. Link to Hospital(s) (Zero-Knowledge)
        const isStaff = ['doctor', 'personalAssistant'].includes(newAdmin.role);
        const updateField = isStaff ? 'staff' : 'admins';

        if (role === 'admin') {
            await HospitalModel.updateMany(
                { _id: { $in: hospitalIds } },
                { $set: { adminId: newAdmin._id, admins: [newAdmin._id] } }
            );
        } else {
            await HospitalModel.updateMany(
                { _id: { $in: hospitalIds } },
                { $addToSet: { [updateField]: newAdmin._id } }
            );

            if (role === 'medicalDirector') {
                await HospitalModel.updateMany({ _id: { $in: hospitalIds } }, { $set: { medicalDirector: newAdmin._id } });
            }
        }

        await createAuditLog({
            action: 'USER_CREATED',
            performedBy: req.user.id,
            targetUser: newAdmin._id,
            details: `Created new ${newAdmin.role}: ${newAdmin.name}`,
            hospitalId: hospitalIds[0],
        });

        return res.status(200).json({
            message: `New ${role || 'Admin'} added successfully`,
            status: 200,
            adminId: newAdmin._id
        });

    } catch (error) {
        console.error("Error in addAdmin:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}


export const updateAdmin = async (req, res) => {
    try {
        const id = req.query.id;
        if (!id) return res.status(400).json({ message: "User ID is required" });

        const { name, email, password, contact, creationfor, experience, whatsappNumber } = req.body;
        const targetUser = await UserModel.findById(id);
        if (!targetUser) return res.status(404).json({ message: "User not found" });

        const updatedData = {};
        if (name) updatedData.name = name;
        if (email) updatedData.email = email;
        if (contact) updatedData.contact = contact;
        if (experience !== undefined) updatedData.experience = Number(experience);
        if (whatsappNumber !== undefined) updatedData.whatsappNumber = whatsappNumber;
        if (password) updatedData.password = await bcrypt.hash(password, 10);
        if (req.body.branchId) updatedData.branchId = req.body.branchId;
        if (req.body.branchIds) updatedData.branchIds = Array.isArray(req.body.branchIds) ? req.body.branchIds : [req.body.branchIds];
        if (creationfor) {
            updatedData.hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
            if (updatedData.hospitalIds.length > 0) {
                updatedData.hospitalId = updatedData.hospitalIds[0];
            } else {
                updatedData.hospitalId = null;
            }
        }

        // 1. Update User Record (Master)
        const updatedUser = await UserModel.findOneAndUpdate({ _id: id }, { $set: updatedData }, { new: true });

        // 2. Update Hospital Linkage (Zero-Knowledge)
        if (creationfor) {
            const hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
            if (updatedUser.role === 'admin') {
                await HospitalModel.updateMany(
                    { adminId: updatedUser._id },
                    { $set: { adminId: null }, $pull: { admins: updatedUser._id } }
                );
                await HospitalModel.updateMany(
                    { _id: { $in: hospitalIds } },
                    { $set: { adminId: updatedUser._id, admins: [updatedUser._id] } }
                );
            } else {
                const isStaff = ['doctor', 'personalAssistant'].includes(updatedUser.role);
                const updateField = isStaff ? 'staff' : 'admins';
                await HospitalModel.updateMany({}, { $pull: { [updateField]: updatedUser._id } });
                await HospitalModel.updateMany(
                    { _id: { $in: hospitalIds } },
                    { $addToSet: { [updateField]: updatedUser._id } }
                );

                if (updatedUser.role === 'medicalDirector') {
                    await HospitalModel.updateMany({ _id: { $in: hospitalIds } }, { $set: { medicalDirector: updatedUser._id } });
                }
            }
        }

        if (!updatedUser) return res.status(404).json({ message: "User not found" });

        const requestedHospitalId =
            req.body?.hospitalId ||
            (creationfor ? (Array.isArray(creationfor) ? creationfor[0] : creationfor) : null) ||
            updatedUser.hospitalId ||
            (updatedUser.hospitalIds && updatedUser.hospitalIds.length > 0 ? updatedUser.hospitalIds[0] : null);

        let hospitalId = requestedHospitalId || null;
        if (!hospitalId && updatedUser.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: updatedUser._id }, { admins: updatedUser._id }],
                isDeleted: false
            }).select('_id');
            hospitalId = h?._id || null;
        }

        const branchId = req.body?.branchId || updatedUser.branchId || null;
        if (hospitalId && (updatedUser.role === 'doctor' || updatedUser.role === 'personalAssistant')) {
            try {
                const tenant = await getTenantConnection(hospitalId);
                if (updatedUser.role === 'doctor') {
                    // Allowlisted doctor profile fields
                    const DOCTOR_ALLOWED = ['experience', 'appointmentFees', 'designation', 'specialties', 'degrees', 'opdDays', 'timings', 'videoConsultation', 'masters', 'title', 'teleMedicine', 'additionalInfo', 'countryCode', 'whatsappNumber', 'opdNo'];
                    const dObj = {};
                    const rawObj = req.body.doctorObject || {};
                    DOCTOR_ALLOWED.forEach(key => { if (rawObj[key] !== undefined) dObj[key] = rawObj[key]; });

                    await tenant.models.DoctorProfile.findOneAndUpdate(
                        { userId: updatedUser._id },
                        {
                            $set: {
                                name: updatedUser.name,
                                contact: updatedUser.contact,
                                hospitalId: hospitalId,
                                branchId: branchId,
                                ...dObj
                            }
                        },
                        { upsert: true }
                    );
                } else if (updatedUser.role === 'personalAssistant') {
                    const pObj = req.body.paObject || {};
                    const rawAssigned = pObj.assignDoctors ?? pObj.assignedDoctors ?? null;
                    const assignedDoctors = rawAssigned
                        ? (Array.isArray(rawAssigned) ? rawAssigned : [rawAssigned]).filter(Boolean)
                        : undefined;

                    // Allowlisted PA profile fields
                    const PA_ALLOWED = ['qualification', 'experience', 'shiftTiming'];
                    const safeObj = {};
                    PA_ALLOWED.forEach(key => { if (pObj[key] !== undefined) safeObj[key] = pObj[key]; });

                    await tenant.models.AssistantProfile.findOneAndUpdate(
                        { userId: updatedUser._id },
                        {
                            $set: {
                                name: updatedUser.name,
                                contact: updatedUser.contact,
                                hospitalId: hospitalId,
                                branchId: branchId,
                                ...safeObj,
                                ...(assignedDoctors ? { assignedDoctors } : {}),
                            }
                        },
                        { upsert: true }
                    );
                }
            } catch (err) {
                console.error("Failed to update tenant profile:", err.message);
            }
        }

        await createAuditLog({
            action: 'USER_UPDATED',
            performedBy: req.user.id,
            targetUser: updatedUser._id,
            details: `Updated ${updatedUser.role}: ${updatedUser.name}`,
            hospitalId: hospitalId || updatedUser.hospitalId,
            branchId: branchId || updatedUser.branchId
        });

        // Strip password from response
        const responseUser = updatedUser.toObject();
        delete responseUser.password;

        return res.status(200).json({
            message: "Admin updated successfully",
            data: { user: responseUser }
        });

    } catch (error) {
        console.error("Update admin Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const updateStatus = async (req, res) => {
    try {
        const id = req.query.id;
        let status = req.query.status;

        if (!id) {
            return res.status(400).json({ message: "admin id is required" });
        }

        status = status === "true" ? true : false;

        const userAdmin = await UserModel.findOneAndUpdate(
            { _id: id },
            { $set: { status: !status } },
            { new: true }
        );

        if (!userAdmin) {
            return res.status(404).json({ message: "Admin not found" });
        }

        return res.status(200).json({
            message: "Admin updated successfully",
            data: userAdmin
        });

    } catch (error) {
        console.error("Update admin Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};


export const getAllAdmins = async (req, res) => {
    try {
        const { page, limit, skip } = getPaginationOptions(req);

        const [admins, total] = await Promise.all([
            UserModel.find({ isDeleted: false, role: 'admin' })
                .sort({ name: 1 })
                .skip(skip)
                .limit(limit),
            UserModel.countDocuments({ isDeleted: false, role: 'admin' })
        ]);

        return res.status(200).json({
            message: "Admin fetch successfully",
            status: 200,
            ...formatPaginationResponse(admins, total, page, limit)
        });

    } catch (error) {
        console.error("Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const deleteAdmin = async (req, res) => {
    try {
        if (!['superadmin', 'admin'].includes(req.user.role)) {
            return res.status(403).json({ message: "Access Denied: Insufficient permissions." });
        }
        const id = req.query.adminId
        if (!id) {
            return res.status(400).json({ message: "admin id is required" });
        }
        const result = await UserModel.findByIdAndUpdate(id, {
            isDeleted: true
        })
        if (!result) return res.status(400).json({ message: "admin not found" });

        return res.status(200).json({ message: "success", data: result });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const deletePa = async (req, res) => {
    try {
        const id = req.query.id
        if (!id) {
            return res.status(400).json({ message: "id is required" });
        }
        const result = await UserModel.findByIdAndUpdate(id, {
            $set: { isDeleted: true }
        }, { new: true })
        if (!result) return res.status(400).json({ message: "personal assistant not found" });

        return res.status(200).json({ message: "success", data: result });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const deleteUser = async (req, res) => {
    try {
        if (req.user.role !== 'superadmin') {
            return res.status(403).json({ message: "Access Denied: Only Super Administrators can delete users." });
        }
        const { id } = req.query;
        if (!id) return res.status(400).json({ message: "User ID is required" });

        const result = await UserModel.findByIdAndUpdate(id, {
            $set: { isDeleted: true }
        }, { new: true });

        if (!result) return res.status(404).json({ message: "User not found" });

        await createAuditLog({
            action: 'USER_DELETED',
            performedBy: req.user.id,
            targetUser: result._id,
            details: `Soft-deleted ${result.role}: ${result.name}`,
            hospitalId: result.hospitalId,
            branchId: result.branchId
        });

        return res.status(200).json({ message: "User deleted successfully", data: result });
    } catch (error) {
        console.error("Error in deleteUser:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const getAllHospital = async (req, res) => {
    try {
        const { page, limit, skip } = getPaginationOptions(req);

        const [hospitals, total] = await Promise.all([
            HospitalModel.find({ isDeleted: false })
                .sort({ updatedAt: -1 })
                .populate('adminId')
                .skip(skip)
                .limit(limit),
            HospitalModel.countDocuments({ isDeleted: false })
        ]);

        return res.status(200).json({
            message: 'success',
            ...formatPaginationResponse(hospitals, total, page, limit)
        });

    } catch (error) {
        console.error("Error in getAllHospital:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}

export const hosptialMetrices = async (req, res) => {
    try {
        // Use stored counters on Hospital model instead of scanning all tenant DBs
        const hospitals = await HospitalModel.find({ isDeleted: false }).lean();

        const TotalHospital = hospitals.length;
        const TotalRevenue = hospitals.reduce((sum, h) => sum + (h.totalRevenue || 0), 0);
        const TotalPrescbrition = hospitals.reduce((sum, h) => sum + (h.totalPrescribtion || 0), 0);

        // Patient counts: aggregate from tenant DBs for top hospitals
        let TotalMalepatient = 0;
        let TotalFemalepatient = 0;
        for (const h of hospitals) {
            try {
                const tenant = await getTenantConnection(h._id);
                const [male, female] = await Promise.all([
                    tenant.models.Patient.countDocuments({ isDeleted: false, gender: { $regex: "^male$", $options: "i" } }),
                    tenant.models.Patient.countDocuments({ isDeleted: false, gender: { $regex: "^female$", $options: "i" } }),
                ]);
                TotalMalepatient += male;
                TotalFemalepatient += female;
            } catch (e) { continue; }
        }

        const TopPerformanceHospital = await HospitalModel.find({ isDeleted: false })
            .sort({ totalRevenue: -1 })
            .limit(10)
            .populate("medicalDirector");

        return res.status(200).json({
            message: 'success', data: {
                "metrices": [
                    { key: "Total Hospital", value: TotalHospital },
                    { key: "Total MalePatient", value: TotalMalepatient },
                    { key: "Total FemalePatient", value: TotalFemalepatient },
                    { key: "Total Prescbrition", value: TotalPrescbrition },
                    { key: "Total Revenue", value: TotalRevenue }
                ],
                TopPerformanceHospital
            }
        })

    } catch (error) {
        console.error("Error in hosptialMetrices:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}

export const allPatients = async (req, res) => {
    try {
        const date = req.query?.date;
        const status = req.query?.status;
        const hospitalId = req.query?.hospitalId;

        const { page, limit, skip } = getPaginationOptions(req);

        // For superadmin: require hospitalId or iterate all
        if (!hospitalId) {
            return res.status(400).json({ message: "hospitalId query param is required" });
        }

        const tenant = await getTenantConnection(hospitalId);
        const TenantPatient = tenant.models.Patient;

        let query = { isDeleted: false };

        if (date) {
            const selected = new Date(date);
            const start = new Date(selected); start.setHours(0, 0, 0, 0);
            const end = new Date(selected); end.setHours(23, 59, 59, 999);
            query.updatedAt = { $gte: start, $lte: end };
            query.initialAssementId = { $ne: null };
        } else if (status === "today") {
            const start = new Date(); start.setHours(0, 0, 0, 0);
            const end = new Date(); end.setHours(23, 59, 59, 999);
            query.updatedAt = { $gte: start, $lte: end };
            query.initialAssementId = { $ne: null };
        } else if (status === "postponed") {
            query.status = "Postponed";
        } else if (status === "rx-done") {
            query.currentPrescriptionId = { $ne: null };
        } else if (status === "cancel") {
            query.status = "Cancel";
        }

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
        const id = req.query.id
        if (!id) {
            return res.status(400).json({ message: "id is required" });
        }

        // Use TENANT DB
        const tenant = await getTenantConnection(id);
        const TenantPatient = tenant.models.Patient;

        const patients = await TenantPatient.find({ isDeleted: false, currentPrescriptionId: { $ne: null } });

        return res.status(200).json({
            message: "success",
            status: 200,
            data: patients
        });

    } catch (error) {
        console.error("Error in hosptialPatients:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const getSuperAdminMetrics = async (req, res) => {
    try {
        // Use stored counters on Hospital model + master user counts
        const [hospitals, adminCount, doctorCount, paCount] = await Promise.all([
            HospitalModel.find({ isDeleted: false }).lean(),
            UserModel.countDocuments({ role: 'admin', isDeleted: false }),
            UserModel.countDocuments({ role: 'doctor', isDeleted: false }),
            UserModel.countDocuments({ role: 'personalAssistant', isDeleted: false }),
        ]);

        const hospitalCount = hospitals.length;
        const patientCount = hospitals.reduce((sum, h) => sum + (h.totalPatient || 0), 0);
        const consultationCount = hospitals.reduce((sum, h) => sum + (h.totalPrescribtion || 0), 0);

        // Aggregate branch + department counts from tenant DBs
        let branchCount = 0;
        let departmentCount = 0;
        for (const h of hospitals) {
            try {
                const tenant = await getTenantConnection(h._id);
                const [bc, dc] = await Promise.all([
                    tenant.models.Branch.countDocuments({ isDeleted: false }),
                    tenant.models.Department.countDocuments({ isDeleted: false }),
                ]);
                branchCount += bc;
                departmentCount += dc;
            } catch (e) { continue; }
        }

        return res.status(200).json({
            message: 'Metrics fetched successfully',
            data: {
                hospitalCount,
                adminCount,
                doctorCount,
                paCount,
                patientCount,
                departmentCount,
                branchCount,
                consultationCount
            }
        });
    } catch (error) {
        console.error("Error fetching SuperAdmin metrics:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const getAdminMetrices = async (req, res) => {
    try {
        // Placeholder — not yet implemented
        return res.status(200).json({ message: "Not implemented yet" });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const getHospitalDashboardStats = async (req, res) => {
    try {
        const { hospitalId } = req.query;
        if (!hospitalId || !mongoose.isValidObjectId(hospitalId)) return res.status(400).json({ message: "hospitalId is required" });

        // Hospital access check is now handled by hospitalAccessCheck middleware

        // const tenant = await getTenantConnection(hospitalId);
        const hospital = await HospitalModel.findOne({
            _id: hospitalId,
            isDeleted: false,
        }).lean();

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "Hospital not found",
            });
        }

        console.log("tenant", hospital)
        const conn = await getConnection(hospital.tenantDbName)
        const Branch = getBranchModel(conn)
        const Department = getDepartmentModel(conn)
        const Patient = getPatientModel(conn)
        const AuditLog = getAuditLogModel(conn)



        const [
            branchCount,
            doctorCount,
            departmentCount,
            patientCount,
            branchwisePatients,
            doctorPerformance,
            recentLogs
        ] = await Promise.all([
            Branch.countDocuments({ isDeleted: false }),
            UserModel.countDocuments({
                $or: [{ hospitalId: hospitalId }, { hospitalIds: hospitalId }],
                role: 'doctor',
                isDeleted: false
            }),
            Department.countDocuments({ isDeleted: false }),
            Patient.countDocuments({ isDeleted: false }),

            Patient.aggregate([
                { $match: { isDeleted: false } },
                { $group: { _id: "$branchName", count: { $sum: 1 } } },
                { $project: { name: { $ifNull: [{ $cond: [{ $eq: ["$_id", ""] }, null, "$_id"] }, "Main Branch"] }, value: "$count", _id: 0 } }
            ]),

            Patient.aggregate([
                { $match: { isDeleted: false, currentDoctorId: { $ne: null } } },
                { $group: { _id: "$currentDoctorId", count: { $sum: 1 } } },
                { $lookup: { from: "doctorprofiles", localField: "_id", foreignField: "userId", as: "doctor" } },
                { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
                { $project: { name: { $ifNull: ["$doctor.name", "Unknown"] }, value: "$count", _id: 0 } },
                { $sort: { value: -1 } },
                { $limit: 10 }
            ]),

            AuditLog.find({ hospitalId: hospitalId })
                .sort({ timestamp: -1 })
                .limit(10)
                .populate('performedBy', 'name role')
        ]);

        return res.status(200).json({
            message: "Hospital specific metrics fetched successfully",
            data: {
                counts: {
                    branchCount,
                    doctorCount,
                    departmentCount,
                    patientCount
                },
                branchwisePatients,
                doctorPerformance,
                recentLogs
            }
        });
    } catch (error) {
        console.error("Error fetching hospital stats:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};
