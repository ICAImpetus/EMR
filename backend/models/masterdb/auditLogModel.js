
import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['USER_CREATED', 'USER_UPDATED', 'USER_DELETED', 'LOGIN', 'LOGOUT']
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'userModel',
    required: true
  },
  performedByName: {
    type: String
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'userModel'
  },
  targetUserName: {
    type: String
  },
  targetRole: {
    type: String
  },
  details: {
    type: String
  },
  hospitalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'hospital'
  },
  branchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'branch'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);
export default AuditLog;
