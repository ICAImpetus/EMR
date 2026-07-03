// import AuthUserModel from "../models/userModel";
// import bcrypt from "bcrypt";

import mongoose from "mongoose";
import UserModel from "../models/masterdb/userModel.js";
import bcrypt from "bcryptjs";

export const createUser = async (req, res) => {

    const { name, email, password, role, refId } = req.body;

    if (!name || !email || !password || !role || !refId) {
        return res.status(400).json({ message: "All required fields are missing" })
    }

    const user = await UserModel.findOne({ email })
    if (user) {
        return res.status(400).json({ message: "User already exists" })
    }
    try {
        const hashedPassword = await bcrypt.hash(password, 10)
        const userData = {
            name: req.body.name,
            email: req.body.email,
            password: hashedPassword,
            contact: req.body.contact,
            hospitalId: mongoose.isValidObjectId(req.body.hospitalId) ? mongoose.Types.ObjectId(req.body.hospitalId) : null,
            branchId: mongoose.isValidObjectId(req.body.branchId) ? mongoose.Types.ObjectId(req.body.branchId) : null,
            role: req.body.role,
            assignDoctors: req.body.assignDoctors
        }

        const user = await UserModel.create(userData)
        return res.status(201).json({ message: "User created successfully", data: user })

    } catch (error) {
        console.error("Error in createUser:", error.message)
        return res.status(500).json({ message: "Internal Server Error" })
    }
}