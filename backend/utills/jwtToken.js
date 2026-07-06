import jwt from "jsonwebtoken";
// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import bcrypt from "bcryptjs";
import { getHospitalModel, getMasterConnection, getTenantConnection, getUsertModel, MasterConn } from "./tenantDbManager.js";

const HospitalModel = getHospitalModel()
const UserModel = getUsertModel()

export const generateToken = (user, hospitalId = null, branchId = null) => {
    try {
        const payload = {
            id: user.id || user._id,
            email: user.email,
            name: user.name,
            role: user.role,
            hospitalId: hospitalId || user.hospitalId || user.hospital || null,
            branchId: branchId || user.branchId || user.branch || null,
            hospitalIds: user.hospitalIds || []
        };

        return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: "7d" });
    } catch (error) {
        console.log(`Error generating token: ${error}`);
        return null;
    }
};

export const verifyToken = (req, res, next) => {
    try {
        const authHeaders = req.headers["authorization"];
        if (!authHeaders) {
            return res.status(400).json({
                message: "No token Provided",
            });
        }
        // "Bearer <token>"
        const token = authHeaders.split(" ")[1];

        jwt.verify(token, process.env.SECRET_KEY, (err, decoded) => {
            if (err) {
                return res.status(401).json({
                    message: "Invalid Token or Expired",
                });
            }
            req.user = decoded;
            next();
        });
    } catch (error) {
        console.log(`Error :${error}`);
        return res.status(500).json({
            message: "Internal Server Error",
        });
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

