
import bcrypt from "bcryptjs";
import { generateToken } from "../utills/jwtToken.js";
// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import mongoose from "mongoose";
import { createAuditLog } from "./auditLogServices.js";
import { getHospitalModel, getMasterConnection, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";



const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()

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
        const user = req.user
        const profile = await UserModel.findById(user?.id).select('-password');
        if (!profile) return res.status(404).json({ message: "user not found" });

        return res.status(200).json({ message: "Success", data: profile });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const createMedicalDirector = async (req, res) => {
    try {
        const { email, name, password, contact, hospital, branch } = req.body
        const creatorId = req.user.id

        if (!email || !name || !password) return res.status(400).json({ message: 'Email, name, and password are required' })

        const existingUser = await UserModel.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'Email already exists' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(String(password), salt);

        const newMedicalDirector = new UserModel({
            name,
            email,
            password: hashedPassword,
            contact,
            role: 'medicalDirector',
            hospital: hospital || null,
            branch: branch || null,
            hospitalId: hospital || null,
            branchId: branch || null,
            status: true
        })
        await newMedicalDirector.save()

        // Link to hospital if provided
        if (hospital) {
            await HospitalModel.findByIdAndUpdate(hospital, { $set: { medicalDirector: newMedicalDirector._id } });
        }

        await createAuditLog({
            action: 'USER_CREATED',
            performedBy: req.user.id,
            targetUser: newMedicalDirector._id,
            details: `Created new Medical Director: ${newMedicalDirector.name}`,
            hospitalId: hospital,
            branchId: branch
        });

        return res.status(200).json({ message: 'Medical Director created successfully', data: newMedicalDirector })

    } catch (error) {
        console.error("Error in createMedicalDirector:", error.message);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}