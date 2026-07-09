import { MasterConn, getAuditLogModel, getUsertModel } from "../utills/tenantDbManager.js";
// import UserModel from "../models/masterdb/userModel.js";

const UserModel = getUsertModel()

/**
 * Helper to record system level events
 * @param {Object} logData - { action, performedBy, targetUser, details, hospitalId, branchId }
 */
export const createAuditLog = async (logData) => {
    try {
        const { action, performedBy, targetUser, details, hospitalId, branchId } = logData;

        // Fetch names for snapshot logging (resilience against future deletions/renames)
        const [performer, target] = await Promise.all([
            UserModel.findById(performedBy).select('name'),
            targetUser ? UserModel.findById(targetUser).select('name role') : null
        ]);

        const AuditLog = getAuditLogModel(MasterConn)

        const logEntry = new AuditLog({
            action,
            performedBy,
            performedByName: performer ? performer.name : "System",
            targetUser,
            targetUserName: target ? target.name : null,
            targetRole: target ? target.role : null,
            details,
            hospitalId,
            branchId
        });

        await logEntry.save();
    } catch (error) {
        console.error("Audit Logging Error:", error);
        // We don't throw error to avoid breaking main transaction
    }
};

/**
 * Controller to fetch system logs based on role
 */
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
