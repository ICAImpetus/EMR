import bcrypt from 'bcryptjs'
import { generateToken } from "../utills/jwtToken.js";
// import HospitalModel from '../models/masterdb/hospital.js';
// import UserModel from '../models/masterdb/userModel.js';
import { createAuditLog } from './auditLogServices.js';
import { getAssistantModel, getAuditLogModel, getBranchModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getPatientModel, getUsertModel, MasterConn } from '../utills/tenantDbManager.js';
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
        const email = req.body?.email;
        const password = req.body?.password?.trim();

        if (!email || !password) return res.status(400).json({ message: 'Invalid credentials' });

        let user = await UserModel.findOne({ email, isDeleted: false });
        if (!user) return res.status(400).json({ message: 'Email Not Found' });

        const isMatch = await bcrypt.compare(password, user?.password);
        if (!isMatch) return res.status(400).json({ message: 'Password is Incorrect' });

        // Hybrid Identity Resolution (Prefer direct link if it exists)
        let resolvedHospitalId = user.hospitalId || user.hospital;
        let resolvedBranchId = user.branchId || user.branch;

        if (!resolvedHospitalId && user.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: user._id }, { admins: user._id }],
                isDeleted: false
            }).select('_id');
            if (h) resolvedHospitalId = h._id;
        }

        const token = generateToken(user, resolvedHospitalId, resolvedBranchId);
        const profile = user.toObject();
        delete profile.password;

        return res.status(200).json({
            message: 'Login successful',
            role: user.role,
            profile: {
                ...profile,
                hospitalId: resolvedHospitalId,
                branchId: resolvedBranchId,
                hospitalIds: user.hospitalIds || []
            },
            token: token
        });
    } catch (error) {
        console.error("Login error:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' });
    }
}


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
        if (userData?.refId && userData?.hospitals?.length) {
            const hospitalId = userData.hospitals[0];

            const hospital = await HospitalModel.findById(hospitalId)
                .select("tenantDbName")
                .lean();

            if (hospital?.tenantDbName) {
                const conn = await getConnection(hospital.tenantDbName);

                const Department = getDepartmentModel(conn);
                const DoctorModel = getDoctorModel(conn);

                const doctorData = await DoctorModel.findById(userData.refId)
                    .populate({
                        path: "department",
                        model: Department,
                    })
                    .select("-password -slots")
                    .lean();

                if (doctorData) {
                    userData.refId = doctorData;
                }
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

export const getProfile = async (req, res) => {
    try {
        const user = req.user;
        const { hospitalId } = req.query

        const [hospital, profile] = await Promise.all([
            HospitalModel.findById(hospitalId).select("tenantDbName").lean(),
            UserModel.findById(user.id).lean()
        ])

        if (!hospitalId) return res.status(404).json({ message: "Hospital id not found" });


        if (!hospital) return res.status(404).json({ message: "Hospital not found" });


        if (!profile || !profile?.refId) return res.status(404).json({ message: "User not found" });


        const conn = await getConnection(hospital?.tenantDbName)
        const AssistantModel = getAssistantModel(conn)
        const DoctorModel = getDoctorModel(conn)

        const assistant = await AssistantModel.findById(profile?.refId).select("assignedDoctors")
            .populate({ path: "assignedDoctors", model: DoctorModel, select: "name" })
            .lean()

        if (!assistant) return res.status(404).json({ message: "profile not found" });

        return res.status(200).json({
            message: "Success",
            data: assistant?.assignedDoctors || []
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