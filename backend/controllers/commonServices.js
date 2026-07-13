import mongoose from "mongoose";
// import HospitalModel, { sanitizeHospital } from "../models/masterdb/hospital.js";
// import UserModel from "../models/masterdb/userModel.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { auditLog } from "../middlewares/apiLogger.middleware.js";
import { getBranchModel, getConnection, getDepartmentModel, getHospitalModel, getMasterConnection, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { registerBranch, removeBranch as removeBranchFromIndex } from "../utills/branchIndex.js";
import bcrypt from "bcryptjs";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()


export const getMe = async (req, res) => {
    try {
        const userId = req.user?.id
        if (!userId) {
            return res.status(400).json({
                message: "Authentication failed. User ID not found in token.",
                success: false,
            });
        }

        const objectId = mongoose.Types.ObjectId.isValid(userId)
            ? new mongoose.Types.ObjectId(userId)
            : userId;
        let userData = await UserModel.findOne({
            _id: objectId,
            isDeleted: { $ne: true },
        })
            .select("-password")
            // .populate("hospitals.hospitalId", "name corporateAddress hospitallogo")
            .lean();

        if (!userData) {
            return res.status(404).json({
                message: "User not found in the database.",
                success: false,
            });
        }
        if (userData.refId !== null && userData.refId !== undefined && userData.hospitals && userData.hospitals.length > 0) {
            const pop = (path, model) => ({ path, model });
            const hosId = userData.hospitals[0].hospitalId
            const hoa = await HospitalModel.findOne({ _id: hosId }).select("trimmedName").lean();
            const conn = await getConnection(hoa.trimmedName);
            const Department = getDepartmentModel(conn);
            const DoctorModel = getDoctorModel(conn);
            const doctorData = await DoctorModel.findOne({ _id: userData.refId }).populate(pop("department", Department))
                // .select("name  username profilePicture branch contactNumber experience totalBookedPatients degrees customDegrees subDepartment timings designation title")
                .select("-password -slots")
                .lean(); // exclude heavy fields

            if (userData) {
                userData.refId = doctorData;
            }
        }

        res.json({
            message: "User profile successfully fetched",
            data: userData,
            success: true,
        });
    } catch (error) {

        console.error("Error in fetching user profile:", error);
        res.status(500).json({
            message: "Internal server error while fetching profile",
            success: false,
            error: error
        });
    }
};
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

export const getAllUsers = async (req, res, next) => {
    try {
        let user = req.user;
        if (!user || (!user.id && !user._id)) {
            return res.status(401).json({ status: 401, message: "Unauthorized" });
        }

        const profile = await UserModel.findById(user.id || user._id).lean();
        if (!profile) {
            return res.status(404).json({ message: "Profile not found" });
        }
        const role = profile.role;
        let query = { isDeleted: false };

        if (role === 'admin' || role === 'medicalDirector') {
            const adminHospitalIds = profile.hospitalIds && profile.hospitalIds.length > 0
                ? profile.hospitalIds
                : (profile.hospitalId ? [profile.hospitalId] : []);

            if (adminHospitalIds.length > 0) {
                query.$or = [
                    { hospitalId: { $in: adminHospitalIds } },
                    { hospitalIds: { $in: adminHospitalIds } }
                ];
                query.role = { $nin: ['superadmin', 'admin'] };
            } else {
                return res.status(200).json({ status: 200, message: "Success", data: [] });
            }
        }

        const { page, limit, skip } = getPaginationOptions(req);

        const [users, total] = await Promise.all([
            UserModel.find(query)
                .select('-password')
                .populate('hospitalId hospitalIds')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            UserModel.countDocuments(query)
        ]);

        return res.status(200).json({
            status: 200,
            message: "Success",
            ...formatPaginationResponse(users, total, page, limit)
        });
    } catch (error) {
        console.error("Error in getAllUsers:", error.message);
        next(error);
    }
}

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

export const registerPatient = async (req, res, next) => {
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

        const { contact, doctorId, _id } = req.body;

        if (!contact) {
            return res.status(400).json({
                success: false,
                message: "Please give phone number"
            });
        }

        // Use TENANT DB for patient operations
        const tenant = await getTenantConnection(profile.hospitalId._id);
        const TenantPatient = tenant.models.Patient;

        const [totalPatients, existPhone] = await Promise.all([
            TenantPatient.countDocuments({ hospitalId: profile.hospitalId._id }),
            TenantPatient.findOne({
                phone: contact,
                hospitalId: profile.hospitalId._id,
                isDeleted: false
            })
        ]);

        if (existPhone) {
            return res.status(409).json({
                success: false,
                message: "Phone Number Already Exist!"
            });
        }

        const patientUid = `${profile.hospitalId.name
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
            hospitalId: profile.hospitalId._id,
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

        const newPatient = await TenantPatient.create(patientObject);

        await HospitalModel.findByIdAndUpdate(
            profile.hospitalId._id,
            { $inc: { totalPatient: 1 } },
            { new: true }
        );

        setImmediate(async () => {
            try {
                const summary = await getPatientSummary(files)
                await TenantPatient.findByIdAndUpdate(newPatient?._id, {
                    pastDocumentSummary: summary,
                })
            } catch (error) {
                console.error("Summary failed:", error.message);
                await TenantPatient.findByIdAndUpdate(newPatient._id, {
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

export const addpersonalAssistant = async (req, res, next) => {
    try {
        const { name, email, contact, password, docId, hosId, qualification, experience, gender, shiftTiming, branchId } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: "Email and Password are required" });
        }

        const checkUser = await UserModel.findOne({ email });
        if (checkUser) return res.status(400).json({ message: "Email already exists" });

        const hashedPassword = await bcrypt.hash(password, 10);

        // 1. Create User in MASTER DB
        const user = await UserModel.create({
            name,
            email,
            password: hashedPassword,
            contact,
            role: 'personalAssistant',
            hospitalId: hosId,
            branchId: branchId,
            status: true
        });

        // 2. Add to Hospital Staff
        await HospitalModel.findByIdAndUpdate(hosId, {
            $addToSet: { staff: user._id }
        });

        // 3. Create Profile in TENANT DB
        const tenant = await getTenantConnection(hosId);
        const { AssistantProfile } = tenant.models;

        await AssistantProfile.create({
            userId: user._id,
            hospitalId: hosId,
            branchId: branchId,
            name,
            contact,
            gender,
            qualification,
            experience,
            shiftTiming: shiftTiming || "General Shift",
            assignedDoctors: docId ? [docId] : [],
        });

        if (docId) {
            await UserModel.findByIdAndUpdate(docId, {
                $set: { personalAssistantId: user._id }
            });
        }

        return res.status(201).json({
            message: "Personal Assistant added successfully",
            status: 201,
            data: user
        });

    } catch (error) {
        console.error("Error in addpersonalAssistant:", error.message);
        next(error);
    }
}


export const changePatientStatus = async (req, res, next) => {
    try {
        const { id, newDate, cancelReason, type } = req.body;

        if (!id) {
            return res.status(400).json({ message: "id is required" });
        }

        let updateFields = {};

        if (newDate && type) {
            updateFields.updatedAt = new Date(newDate);
            updateFields.status = "Scheduled";
        }

        if (newDate && type === null) {
            updateFields.updatedAt = new Date(newDate);
            updateFields.status = "Postponed";
        }

        if (cancelReason) {
            updateFields.status = "Cancel";
            updateFields.cancelReason = cancelReason;
        }

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }
        const updatedPatient = await req.tenantModels.Patient.findByIdAndUpdate(
            id,
            { $set: updateFields },
            { new: true, timestamps: false }
        );

        if (!updatedPatient) {
            return res.status(404).json({ message: "Patient not found" });
        }

        return res.status(200).json({
            message: "success",
            data: updatedPatient
        });

    } catch (error) {
        console.error("Error in changePatientStatus:", error.message);
        next(error)
    }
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


export const removeDoctorById = async (req, res, next) => {
    try {
        const { docId } = req.query;
        if (!docId) return res.status(404).json({ message: "docId is required" });

        const updated = await UserModel.findByIdAndUpdate(docId, {
            $set: { isDeleted: true }
        }, { new: true });

        if (updated) return res.status(200).json({ message: "Success", data: updated });
        else return res.status(404).json({ message: "doctor Not Found" });

    } catch (error) {
        console.error("Error in removeDoctorById:", error.message);
        next(error)
    }
}


export const updateProfile = async (req, res, next) => {
    try {
        const docId = req.body._id;

        if (!docId) return res.status(404).json({ message: "docId is required" });

        // Allowlisted user update fields — prevent role/password/isDeleted overwrite
        const USER_ALLOWED = ['name', 'email', 'contact', 'hospitalId', 'branchId'];
        const updateData = {};
        USER_ALLOWED.forEach(key => {
            if (req.body[key] !== undefined) updateData[key] = req.body[key];
        });

        const updated = await UserModel.findByIdAndUpdate(docId, { $set: updateData }, { new: true }).select('-password');

        if (updated) return res.status(200).json({ message: "Success", data: updated });
        else return res.status(404).json({ message: "doctor Not Found" });

    } catch (error) {
        console.error("Error in updateProfile:", error.message);
        next(error)
    }
}

export const validateMobileNo = async (req, res, next) => {
    const { phone, hospitalId } = req.body;

    if (phone === '' || !phone) {
        return res.status(400).json({
            message: 'please give phone number'
        });
    }

    try {
        // Use tenant DB if hospitalId is provided
        if (hospitalId) {

            const tenant = await getTenantConnection(hospitalId);
            const existPhone = await tenant.models.Patient.findOne({ phone: phone, isDeleted: false });

            if (existPhone) {
                return res.status(409).json({
                    success: false,
                    message: "Phone Number Already Exist!"
                });
            }
            return res.status(200).json({ message: "Success" });
        }

        // Fallback: no hospitalId context — return success (validation will happen on register)
        return res.status(200).json({ message: "Success" });

    } catch (error) {
        console.error("Error in validateMobileNo:", error.message);
        next(error)
    }
}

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
