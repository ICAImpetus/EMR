import { getMasterConnection, getTenantConnection, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
// import UserModel from "../models/masterdb/userModel.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import { lookupHospitalWithFallback } from "../utills/branchIndex.js";


const UserModel = getUsertModel()
const HospitalModel = getMasterConnection(MasterConn)

/**
 * Tenant Resolver Middleware
 * 
 * Resolves the tenant (hospital) database connection for the current request.
 * Attaches `req.tenantModels` and `req.tenantConnection` to the request.
 * 
 * Must be placed AFTER verifyToken in the middleware chain.
 * 
 * Resolution strategy:
 * 1. Explicit `hospitalId` in query/body/params (for multi-hospital users)
 * 2. Find hospital that owns this user
 * 3. From a branchId lookup via BranchIndex (O(1) instead of scanning all DBs)
 */
const tenantResolver = async (req, res, next) => {
    try {
        // Skip if no user (shouldn't happen after verifyToken but be safe)
        if (!req.user) {
            return next();
        }

        // 1. Explicit hospitalId in request
        let hospitalId = req.query?.hospitalId || req.body?.hospitalId || req.params?.hospitalId;

        // 2. Resolve HospitalID (Hybrid Architecture)
        if (!hospitalId) {
            const userInDb = await UserModel.findById(req.user.id).select('hospitalId').lean();
            if (userInDb?.hospitalId) {
                hospitalId = userInDb.hospitalId.toString();
            } else if (req.user.role !== 'superadmin') {
                // Zero-Knowledge Fallback: Find hospital that owns this user
                const h = await HospitalModel.findOne({
                    $or: [{ staff: req.user.id }, { admins: req.user.id }],
                    isDeleted: false
                }).select('_id');

                if (h) hospitalId = h._id.toString();
            }
        }

        // 3. From branchId via BranchIndex (replaces brute-force scan)
        if (!hospitalId && (req.query?.branchId || req.body?.branchId || req.params?.branchId)) {
            const branchId = req.query?.branchId || req.body?.branchId || req.params?.branchId;
            hospitalId = await lookupHospitalWithFallback(branchId);
        }

        // SuperAdmin without specific hospital context — skip tenant resolution
        if (!hospitalId && req.user.role === 'superadmin') {
            // SuperAdmin may be doing cross-tenant operations
            // Individual controllers will handle tenant resolution as needed
            req.tenantModels = null;
            req.tenantConnection = null;
            return next();
        }

        if (!hospitalId) {
            // No hospital context found — some routes may not need it
            req.tenantModels = null;
            req.tenantConnection = null;
            return next();
        }

        // Resolve tenant connection
        const tenant = await getTenantConnection(hospitalId);
        req.tenantModels = tenant.models;
        req.tenantConnection = tenant.connection;
        req.resolvedHospitalId = hospitalId;

        next();
    } catch (error) {
        console.error("[TenantResolver] Error:", error.message);
        return res.status(500).json({
            message: "Failed to resolve hospital database",
            error: error.message
        });
    }
};

export default tenantResolver;
