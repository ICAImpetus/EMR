// import UserModel from "../models/masterdb/userModel.js";

import { getUsertModel, MasterConn } from "../utills/tenantDbManager.js";

const UserModel = getUsertModel()
/**
 * Centralized Hospital Access Check Middleware
 *
 * Ensures that admin / medicalDirector users can only access
 * hospitals they are assigned to.  Superadmins bypass.
 *
 * Place AFTER verifyToken in the middleware chain.
 */
const hospitalAccessCheck = async (req, res, next) => {
    try {
        // Skip if no user (shouldn't happen after verifyToken)
        if (!req.user) return next();

        // Superadmin can access any hospital
        if (req.user.role === "superadmin") return next();

        // Roles that need hospital-scoped access
        if (!["admin", "medicalDirector"].includes(req.user.role)) return next();

        // Resolve the hospitalId the request is targeting
        const requestedHospitalId =
            req.query?.hospitalId ||
            req.body?.hospitalId ||
            req.params?.hospitalId ||
            req.resolvedHospitalId;

        // If no hospital context in the request, allow (controller will handle)
        if (!requestedHospitalId) return next();

        // Load profile from DB to get authoritative hospital assignments
        const profile = await UserModel.findById(req.user.id).select("hospitalId hospitalIds").lean();
        if (!profile) {
            return res.status(403).json({ message: "Access Denied: User profile not found." });
        }

        const assignedIds = new Set();
        if (profile.hospitalId) assignedIds.add(profile.hospitalId.toString());
        if (profile.hospitalIds && profile.hospitalIds.length > 0) {
            profile.hospitalIds.forEach((id) => assignedIds.add(id.toString()));
        }

        if (!assignedIds.has(requestedHospitalId.toString())) {
            return res.status(403).json({
                message: "Access Denied: You are not assigned to this hospital.",
            });
        }

        next();
    } catch (error) {
        console.error("[HospitalAccessCheck] Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export default hospitalAccessCheck;
