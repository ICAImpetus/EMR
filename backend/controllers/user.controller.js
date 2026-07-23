import mongoose from "mongoose";
// import HospitalModel, { sanitizeHospital } from "../models/masterdb/hospital.js";
// import UserModel from "../models/masterdb/userModel.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { auditLog } from "../middlewares/apiLogger.middleware.js";
import { getAssistantModel, getBranchModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getMasterConnection, getPatientModel, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import { registerBranch, removeBranch as removeBranchFromIndex } from "../utills/branchIndex.js";
import bcrypt from "bcryptjs";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()

export const getAllUsers = async (req, res, next) => {
    try {
        let user = req.user;
        const { hospitalId } = req.query
        if (!user || (!user.id && !user._id)) {
            return res.status(401).json({ status: 401, message: "Unauthorized" });
        }

        let query = {
            isDeleted: false,
            hospitals: { $in: [hospitalId] },
        };
        const { page, limit, skip } = getPaginationOptions(req);

        if (user?.role === "admin") {
            query.role = { $nin: ["admin", "superadmin"] };
        } else if (user?.role === "medicalDirector") {
            query.role = { $nin: ["admin", "superadmin", "medicalDirector"] };
        }


        const [users, total] = await Promise.all([
            UserModel.find(query)
                .select('-password')
                .populate("hospitals")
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


// ==========================================
// 1. CREATE USER
// ==========================================
export const createUser = async (req, res) => {
    try {
        const { email, password, role, name, contact, hospitals, branches, experience, whatsappNumber, refId } = req.body;

        // Validate required fields
        if (!email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Email, password, and role are required fields.",
            });
        }

        // Check if user already exists
        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "User with this email already exists.",
            });
        }

        // Hash the password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user object
        const newUser = new UserModel({
            name,
            email,
            password: hashedPassword,
            contact,
            role,
            hospitals,
            branches,
            experience,
            whatsappNumber,
            refId,
        });

        await newUser.save();

        // Exclude password from the returned object
        const userResponse = newUser.toObject();
        delete userResponse.password;

        return res.status(201).json({
            success: true,
            message: "User created successfully",
            data: userResponse,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error creating user",
            error: error.message,
        });
    }
};

// ==========================================
// 3. READ: GET USER BY ID
// ==========================================
export const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        const user = await UserModel.findOne({ _id: id, isDeleted: false })
            .select("-password")
            .populate("hospitals")
            .populate("branches")
            .populate("refId", "name email role");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            data: user,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error fetching user",
            error: error.message,
        });
    }
};

// ==========================================
// 4. UPDATE USER
// ==========================================
export const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = { ...req.body };

        console.log("updateData", updateData);


        // Prevent direct password updates via standard update endpoint
        if (updateData.password) {
            const salt = await bcrypt.genSalt(10);
            updateData.password = await bcrypt.hash(updateData.password, salt);
        }

        const updatedUser = await UserModel.findOneAndUpdate(
            { _id: id, isDeleted: false },
            { $set: updateData }
        )
            .select("-password")



        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or unable to update",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User updated successfully",
            data: updatedUser,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error updating user",
            error: error.message,
        });
    }
};

// ==========================================
// 5. DELETE USER (Soft Delete)
// ==========================================
export const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        const deletedUser = await UserModel.findOneAndUpdate(
            { _id: id, isDeleted: false },
            { $set: { isDeleted: true } },
            { new: true }
        );

        if (!deletedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or already deleted",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error deleting user",
            error: error.message,
        });
    }
};