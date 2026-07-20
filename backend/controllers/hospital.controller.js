import mongoose from "mongoose";
// import HospitalModel, { sanitizeHospital } from "../models/masterdb/hospital.js";
// import UserModel from "../models/masterdb/userModel.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { auditLog } from "../middlewares/apiLogger.middleware.js";
import { getAssistantModel, getAuditLogModel, getBranchModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getMasterConnection, getPatientModel, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { registerBranch, removeBranch as removeBranchFromIndex } from "../utills/branchIndex.js";
import bcrypt from "bcryptjs";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()


export const getAllHospitals = async (req, res, next) => {
    try {
        let user = req.user;

        if (!user.role) {
            const userInDb = await UserModel.findById(user.id);
            if (userInDb) {
                user.role = userInDb.role;
                user.hospitalId = userInDb.hospitalId;
                user.hospitalIds = userInDb.hospitalIds;
            }
        }
        if (user.role === 'admin' || user.role === 'medicalDirector') {
            const profile = await UserModel.findById(user.id || user._id);

            if (!profile) {
                return res.status(404).json({ message: "User profile not found" });
            }

            const assignedIds = new Set();
            if (profile.hospitalId) assignedIds.add(profile.hospitalId.toString());
            if (profile.hospitalIds && profile.hospitalIds.length > 0) {
                profile.hospitalIds.forEach(id => assignedIds.add(id.toString()));
            }

            const hospitals = await HospitalModel.find({
                $or: [
                    { _id: { $in: Array.from(assignedIds) } },
                    { adminId: profile._id }
                ],
                isDeleted: false
            }).populate('adminId');

            return res.status(200).json({
                status: 200,
                message: "Success",
                data: hospitals
            });
        }



        const { page, limit, skip } = getPaginationOptions(req);

        const [hospitals, total] = await Promise.all([
            HospitalModel.find({ isDeleted: false })
                .sort({ updatedAt: -1 })
                .populate('adminId')
                .skip(skip)
                .limit(limit),
            HospitalModel.countDocuments({ isDeleted: false, isPrimary: true })
        ]);

        return res.status(200).json({
            status: 200,
            message: "Success",
            ...formatPaginationResponse(hospitals, total, page, limit)
        });
    } catch (error) {
        console.error("Error in getAllHospitals:", error.message);
        next(error);
    }
};

export const getBranchesByHospitalId = async (req, res, next) => {
    try {
        const { hospitalId } = req.query;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);
        console.log("hospitalId", hospitalId);
        console.log("hsorpa", hospital);


        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }

        // Hospital access is now checked by hospitalAccessCheck middleware

        // Use tenant DB for branches

        const conn = await getConnection(hospital?.tenantDbName);
        const TenantBranch = getBranchModel(conn);

        const { page, limit, skip } = getPaginationOptions(req);
        const query = { parentHospital: hospitalId, isDeleted: false };

        const [branches, total] = await Promise.all([
            TenantBranch.find(query)
                .skip(skip)
                .limit(limit),
            TenantBranch.countDocuments(query)
        ]);

        return res.status(200).json({
            status: 200,
            message: "Success",
            data: {
                hospital,
                ...formatPaginationResponse(branches, total, page, limit)
            }
        });
    } catch (error) {
        console.error("Error in getBranchesByHospitalId:", error.message);
        next(error);
    }
};

export const addHospital = async (req, res, next) => {
    let session;


    try {
        let {
            name,
            city,
            state,
            address,
            hospitalLogo,
            hospitalCode,
            contactPerson,
            contactNumber,
            email,
            customLetterPad,
            branches
        } = req.body;

        // check duplicate hospital code
        const existingHospital = await HospitalModel.findOne({
            hospitalCode: hospitalCode,
        });

        if (existingHospital) {
            return res.status(400).json({
                success: false,
                message: "Hospital code already exists",
            });
        }
        if (typeof customLetterPad === "string") {
            try { customLetterPad = JSON.parse(customLetterPad); }
            catch (e) { customLetterPad = {}; }
        }

        if (typeof branches === "string") {
            try { branches = JSON.parse(branches); }
            catch (e) { branches = []; }
        }

        const watermarkPath = req.files?.watermarkImg?.[0]?.path?.replace(/\\/g, "/") || null;
        if (watermarkPath) {
            if (!customLetterPad) customLetterPad = {};
            customLetterPad.watermarkImg = watermarkPath;
        }

        const admin = req.user;
        if (admin.role !== 'superadmin') {
            return res.status(403).json({ message: "Access Denied: Only Super Administrators can create hospitals." });
        }

        const trimmedName = name.replace(/\s/g, "").toLowerCase();
        const dbName = `${trimmedName}-${hospitalCode}`;

        const [newHospital] = await HospitalModel.create([{
            adminId: null,
            name,
            city,
            state,
            address,
            hospitalLogo,
            hospitalCode,
            contactPerson,
            contactNumber,
            email,
            isPrimary: true,
            tenantDbName: dbName
        }], { session });

        const conn = await getConnection(dbName)
        const Branch = getBranchModel(conn)
        const PrescriptionTemplate = getPrescriptionModel(conn)







        // Create default PrescriptionTemplate in tenant DB
        const defaultTemplateData = {
            templateName: 'Default Template',
            templateType: 'classic',
            isActive: true,
            hospitalName: name,
            hospitalAddress: [address, city, state].filter(Boolean).join(', '),
            hospitalPhone: contactNumber,
            hospitalEmail: email,
            hospitalLogo: hospitalLogo || null,
        };
        // Merge legacy letterPad fields if provided
        if (customLetterPad && Object.keys(customLetterPad).length > 0) {
            if (customLetterPad.headerName) defaultTemplateData.hospitalName = customLetterPad.headerName;
            if (customLetterPad.tagline1) defaultTemplateData.tagline = customLetterPad.tagline1;
            if (customLetterPad.disclaimer) defaultTemplateData.disclaimer = customLetterPad.disclaimer;
            if (customLetterPad.watermarkImg) defaultTemplateData.watermarkImg = customLetterPad.watermarkImg;
            if (customLetterPad.watermarkText) defaultTemplateData.watermarkText = customLetterPad.watermarkText;
            if (customLetterPad.headerEmail) defaultTemplateData.hospitalEmail = customLetterPad.headerEmail;
            if (customLetterPad.headerPhone) defaultTemplateData.hospitalPhone = customLetterPad.headerPhone;
            // Preserve legacy fields for backward compat
            defaultTemplateData.headerName = customLetterPad.headerName;
            defaultTemplateData.tagline1 = customLetterPad.tagline1;
            defaultTemplateData.tagline2 = customLetterPad.tagline2;
            defaultTemplateData.headerEmail = customLetterPad.headerEmail;
            defaultTemplateData.headerPhone = customLetterPad.headerPhone;
        }
        await PrescriptionTemplate.create(defaultTemplateData);

        let createdBranches = [];
        const mainBranchData = {
            parentHospital: newHospital._id,
            branchName: "Main Branch",
            location: address || city || "Main Location",
            state: state || "N/A",
            city: city || "N/A",
            BranchCode: hospitalCode || "MAIN",
            contactPerson: contactPerson || "Admin",
            email: email || "admin@example.com",
            phone: contactNumber || "0000000000",
            customLetterPad: newHospital._id,
        };

        let branchesToInsert = [mainBranchData];

        if (branches && Array.isArray(branches) && branches.length > 0) {
            const extraBranches = branches.map(branch => ({
                ...branch,
                parentHospital: newHospital._id,
                customLetterPad: newHospital._id,
            }));
            branchesToInsert = branchesToInsert.concat(extraBranches);
        }

        createdBranches = await Branch.insertMany(branchesToInsert);

        // Register branches in index
        createdBranches.forEach(b => registerBranch(b._id, newHospital._id));
        // await session.commitTransaction();

        return res.status(201).json({
            status: 201,
            message: "Hospital and tenant database created successfully",
            hospitalId: newHospital._id,
            tenantDbName,
            branchesCreated: createdBranches.length
        });

    } catch (error) {
        // await session.abortTransaction();
        console.error("Error in addHospital:", error.message);
        next(error);
    }
    //  /finally {
    //     session.endSession();
    // }
};

export const editHospital = async (req, res, next) => {
    try {
        const { hospitalId } = req.body;
        if (!hospitalId) return res.status(404).json({ message: "hospitalId is required" });

        // Allowlisted hospital edit fields
        const HOSPITAL_ALLOWED = ['name', 'state', 'city', 'pinCode', 'address', 'patientCategories'];
        const updateData = {};
        HOSPITAL_ALLOWED.forEach(key => {
            if (req.body[key] !== undefined) updateData[key] = req.body[key];
        });

        const updated = await HospitalModel.findByIdAndUpdate(hospitalId, {
            $set: updateData
        }, { new: true });

        if (updated) {
            // Update Tenant LetterPad if provided
            if (req.body.customLetterPad) {
                try {
                    const tenant = await getTenantConnection(hospitalId);
                    const { LetterPad } = tenant.models;
                    let customLetterPad = req.body.customLetterPad;
                    if (typeof customLetterPad === 'string') customLetterPad = JSON.parse(customLetterPad);

                    await LetterPad.findOneAndUpdate({}, { $set: customLetterPad }, { upsert: true });
                } catch (e) {
                    console.error(`[Tenant] Failed to update LetterPad for hospital ${hospitalId}:`, e.message);
                }
            }
            return res.status(200).json({ message: "Success", data: updated });
        } else {
            return res.status(404).json({ message: "Hospital Not Found" });
        }

    } catch (error) {
        console.error("Error in editHospital:", error.message);
        next(error)
    }
}
export const updateHospital = async (req, res, next) => {
    try {
        if (req.user.role !== 'superadmin') {
            return res.status(403).json({ message: "Access Denied: Only Super Administrators can update hospitals." });
        }
        const { hospitalId } = req.query;

        // Allowlisted hospital update fields (Master DB)
        const HOSPITAL_ALLOWED = ['name', 'city', 'state', 'address', 'hospitalLogo', 'hospitalCode', 'contactPerson', 'contactNumber', 'email'];
        const updateData = {};
        HOSPITAL_ALLOWED.forEach(key => {
            if (req.body[key] !== undefined) updateData[key] = req.body[key];
        });




        // 1. Update Master DBrecord
        const updatedHospital = await HospitalModel.findByIdAndUpdate(hospitalId, updateData, { new: true });
        if (!updatedHospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }

        // 2. Update Tenant LetterPad if provided
        if (req.body.customLetterPad) {
            try {

                const tenant = await g(hospitalId);
                const { LetterPad } = tenant.models;
                let customLetterPad = req.body.customLetterPad;
                if (typeof customLetterPad === 'string') customLetterPad = JSON.parse(customLetterPad);

                await LetterPad.findOneAndUpdate({}, { $set: customLetterPad }, { upsert: true });
            } catch (e) {
                console.error(`[Tenant] Failed to update LetterPad for hospital ${hospitalId}:`, e.message);
            }
        }

        return res.status(200).json({ message: "Hospital updated successfully", hospital: updatedHospital });
    } catch (error) {
        console.error("Error in updateHospital:", error.message);
        next(error);
    }
}

export const updateBranch = async (req, res, next) => {
    try {
        const creatorRole = req.user.role;
        if (creatorRole === 'medicalDirector') {
            return res.status(403).json({ message: "Access Denied: Medical Directors cannot update branches." });
        }
        const { branchId } = req.query;
        if (!branchId) return res.status(400).json({ message: "Branch ID is required" });

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required for branch update" });
        }

        // Allowlisted branch update fields
        const BRANCH_ALLOWED = ['branchName', 'location', 'state', 'city', 'BranchCode', 'contactPerson', 'email', 'phone'];
        const updateData = {};
        BRANCH_ALLOWED.forEach(key => {
            if (req.body[key] !== undefined) updateData[key] = req.body[key];
        });

        const updatedBranch = await req.tenantModels.Branch.findByIdAndUpdate(branchId, { $set: updateData }, { new: true });
        if (!updatedBranch) return res.status(404).json({ message: "Branch not found" });

        return res.status(200).json({ message: "Branch updated successfully", data: updatedBranch });
    } catch (error) {
        console.error("Error updating branch:", error.message);
        next(error);
    }
};

export const deleteBranch = async (req, res, next) => {
    try {
        if (req.user.role !== 'superadmin') {
            return res.status(403).json({ message: "Access Denied: Only Super Administrators can delete branches." });
        }
        const { branchId } = req.query;
        if (!branchId) return res.status(400).json({ message: "Branch ID is required" });

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required for branch deletion" });
        }
        const deletedBranch = await req.tenantModels.Branch.findByIdAndUpdate(branchId, { isDeleted: true }, { new: true });
        if (!deletedBranch) return res.status(404).json({ message: "Branch not found" });

        // Remove from branchIndex
        removeBranchFromIndex(branchId);

        return res.status(200).json({ message: "Branch deleted successfully", data: deletedBranch });
    } catch (error) {
        console.error("Error deleting branch:", error.message);
        next(error);
    }
};

export const getBranchById = async (req, res, next) => {
    try {
        const { branchId } = req.query;

        if (!branchId) {
            return res.status(400).json({ status: 400, message: "Branch ID is required" });
        }

        // Use tenantModels if available (resolved by tenantResolver via branchIndex)
        let branch = null;
        if (req.tenantModels) {
            branch = await req.tenantModels.Branch.findById(branchId).populate('parentHospital');
        }

        // Fallback: if tenantModels didn't resolve, use branchIndex
        if (!branch) {
            const { lookupHospitalWithFallback } = await import("../utills/branchIndex.js");
            const hospitalId = await lookupHospitalWithFallback(branchId);
            if (hospitalId) {

                const tenant = await getTenantConnection(hospitalId);
                branch = await tenant.models.Branch.findById(branchId).populate('parentHospital');
            }
        }

        if (!branch) {
            return res.status(404).json({ message: "Branch not found" });
        }

        // Hospital access is now checked by hospitalAccessCheck middleware

        return res.status(200).json({ status: 200, message: "Success", data: branch });
    } catch (error) {
        console.error("Error in getBranchById:", error.message);
        next(error);
    }
};

export const addBranch = async (req, res, next) => {
    try {
        const {
            branchName,
            location,
            state,
            city,
            BranchCode,
            contactPerson,
            email,
            phone,
            customLetterPad
        } = req.body;

        const hospitalId = req.query.hospitalId;
        const creatorRole = req.user.role;

        if (creatorRole === 'medicalDirector') {
            return res.status(403).json({ message: "Access Denied: Medical Directors cannot create branches." });
        }

        if (!hospitalId) {
            return res.status(400).json({ message: 'Hospital ID is required' });
        }

        const hospital = await HospitalModel.findOne({ _id: hospitalId, isDeleted: false });
        if (!hospital) {
            return res.status(404).json({ message: 'Hospital not found' });
        }

        // Create branch in TENANT DB
        const conn = await getConnection(hospital?.tenantDbName);
        const TenantBranch = getBranchModel(conn);
        const newBranch = await TenantBranch.create({
            parentHospital: hospitalId,
            branchName,
            location,
            state,
            city,
            BranchCode,
            contactPerson,
            email,
            phone,
            customLetterPad: customLetterPad || hospitalId
        });

        // Register in branchIndex
        registerBranch(newBranch._id, hospitalId);

        return res.status(201).json({
            status: 201,
            message: "New branch added successfully",
            branchId: newBranch._id
        });

    } catch (error) {
        console.error("Error in addBranch:", error.message);
        next(error);
    }
};


export const findHospitalById = async (req, res, next) => {
    try {
        const id = req.query.hospitalId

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
        })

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
            message: 'success', data: hosptialData
        })

    } catch (error) {
        console.error("Error in findHospitalById:", error.message);
        next(error)
    }
}

export const deleteHospital = async (req, res, next) => {
    try {
        if (req.user.role !== 'superadmin') {
            return res.status(403).json({ message: "Access Denied: Only Super Administrators can delete hospitals." });
        }
        const id = req.query.id
        const hosptials = await HospitalModel.findByIdAndUpdate(id, {
            isDeleted: true
        })
        return res.status(200).json({ message: 'success', data: hosptials })

    } catch (error) {
        next(error)
    }
}

export const addDepartments = async (req, res, next) => {
    try {
        const { departmentName, description, branchId } = req.body
        const { hospitalId } = req.query

        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        if (!branchId) return res.status(400).json({ message: "Branch ID is required" });

        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        if (!departmentName) return res.status(400).json({ message: 'department name is required' })
        if (!branchId) return res.status(400).json({ message: 'branch ID is required' })

        const conn = await getConnection(hospital?.tenantDbName);
        const Department = getDepartmentModel(conn)
        const department = await Department.create({
            name: departmentName,
            branch: branchId,
            description,
        })
        return res.status(200).json({ message: 'success', status: 200, data: department })
    } catch (error) {
        next(error)
    }
};

export const getAllDepartmentsByBranch = async (req, res) => {
    try {

        const { branchId, hospitalId } = req.query;
        if (!branchId) return res.status(400).json({ message: "Branch ID is required" });

        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);
        const Department = getDepartmentModel(conn)
        const { page, limit, skip } = getPaginationOptions(req);
        const query = { branch: branchId, isDeleted: false };

        const [departments, total] = await Promise.all([
            Department.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Department.countDocuments(query)
        ]);


        return res.status(200).json({
            message: "Success",
            ...formatPaginationResponse(departments, total, page, limit)
        });
    } catch (error) {
        console.error("Error in getAllDepartmentsByBranch:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
}

export const assignDoctorToDepartment = async (req, res) => {
    try {
        const { doctorId, departmentId } = req.body;
        if (!doctorId || !departmentId) {
            return res.status(400).json({ message: "Doctor ID and Department ID are required" });
        }

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const { DoctorProfile, Department: TenantDept } = req.tenantModels;

        const profile = await DoctorProfile.findOneAndUpdate(
            {
                $or: [
                    { userId: mongoose.Types.ObjectId.isValid(doctorId) ? doctorId : null },
                    { _id: mongoose.Types.ObjectId.isValid(doctorId) ? doctorId : null }
                ]
            },
            { $set: { department: departmentId } },
            { new: true }
        );

        if (!profile) return res.status(404).json({ message: "Doctor Profile not found in this tenant" });

        await TenantDept.updateMany(
            { branch: profile.branchId, _id: { $ne: departmentId } },
            { $pull: { doctors: profile.userId } }
        );

        const department = await TenantDept.findByIdAndUpdate(
            departmentId,
            { $addToSet: { doctors: profile.userId } },
            { new: true }
        );

        if (!department) return res.status(404).json({ message: "Department not found" });

        return res.status(200).json({ message: "Doctor assigned successfully", profile, department });
    } catch (error) {
        console.error("Error in assignDoctorToDepartment:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
}

export const deleteSingleDepartment = async (req, res, next) => {
    try {
        const { depId, hospitalId } = req.query;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        if (!depId) return res.status(400).json({ message: 'department ID is requried' });

        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }

        const conn = await getConnection(hospital?.tenantDbName);
        const Department = getDepartmentModel(conn)
        const dept = await Department.findByIdAndUpdate(depId, { isDeleted: true }, { new: true });
        if (!dept) return res.status(404).json({ message: 'department not found' });

        return res.status(200).json({ message: 'success', status: 200, data: dept });
    } catch (error) {
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}

export const updateSingleDepartment = async (req, res, next) => {
    try {
        const { depId, hospitalId } = req.query;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        if (!depId) return res.status(400).json({ message: 'department ID is requried' });

        const hospital = await HospitalModel.findById(hospitalId);
        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }

        const conn = await getConnection(hospital?.tenantDbName);
        const Department = getDepartmentModel(conn)
        // Allowlisted fields
        const DEPT_ALLOWED = ['name', 'description'];
        const updateData = {};
        DEPT_ALLOWED.forEach(key => { if (req.body[key] !== undefined) updateData[key] = req.body[key]; });

        const dept = await Department.findByIdAndUpdate(depId, { $set: updateData }, { new: true });
        if (!dept) return res.status(404).json({ message: 'department not found' });

        return res.status(200).json({ message: 'success', data: dept });
    } catch (error) {
        next(error)
    }
}


export const getSystemLogs = async (req, res) => {
    try {
        const { id, role } = req.user;
        const { page = 1, limit = 50, action, targetRole, startDate, endDate } = req.query;

        let query = {};

        // Role-based filtering
        if (role === 'admin') {
            // Admin sees: 1. Logs with their hospitalId, 2. Logs by them, 3. Logs by their staff
            const user = await UserModel.findById(id);
            const hospitalIds = user.hospitalIds || (user.hospitalId ? [user.hospitalId] : []);

            // Find all users belong to these hospitals to catch their hospital-less logs (like profile updates)
            const staffIds = await UserModel.find({
                $or: [
                    { hospitalId: { $in: hospitalIds } },
                    { hospitalIds: { $in: hospitalIds } }
                ],
                isDeleted: false
            }).distinct('_id');

            query.$or = [
                { hospitalId: { $in: hospitalIds } },
                { performedBy: { $in: [...staffIds, id] } }
            ];
        } else if (role !== 'superadmin') {
            return res.status(403).json({ message: "Unauthorized access to system logs" });
        }

        // Additional filters
        if (action) query.action = action;
        if (targetRole) query.targetRole = targetRole;
        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) query.timestamp.$gte = new Date(startDate);
            if (endDate) query.timestamp.$lte = new Date(endDate);

        }

        const AuditLog = getAuditLogModel()

        const logs = await AuditLog.find(query)
            .sort({ timestamp: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .populate('performedBy', 'name email')
            .populate('targetUser', 'name email');

        const total = await AuditLog.countDocuments(query);

        return res.status(200).json({
            message: "Success",
            data: logs,
            pagination: {
                total,
                page: parseInt(page),
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Fetch Logs Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const getAllIllness = async (req, res, next) => {
    try {
        // If tenant context is available, use it
        if (req.tenantModels) {
            const illness = await req.tenantModels.Illness.find();
            return res.status(200).json({ message: "Success", data: illness });
        }

        // Fallback: return empty (or require hospitalId)
        return res.status(200).json({ message: "Success", data: [] });
    } catch (error) {
        console.error("Error in getAllIllness:", error.message);
        next(error)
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
        const DoctorModel = getDoctorModel(conn)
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
            DoctorModel.countDocuments({
                // $or: [{ hospitalId: hospitalId }, { hospitalIds: hospitalId }],
                // role: 'doctor',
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
        console.log("doctorCount", doctorCount);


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