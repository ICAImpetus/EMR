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
        console.log("/all-users?pa", hospitalId);

        let query = {
            isDeleted: false,
            hospitals: { $in: [hospitalId] },
        };
        const { page, limit, skip } = getPaginationOptions(req);

        console.log("/all-users?pa", query);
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
