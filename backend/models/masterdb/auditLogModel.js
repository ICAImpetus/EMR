
import mongoose from "mongoose";

export const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['USER_CREATED', 'USER_UPDATED', 'USER_DELETED', 'LOGIN', 'LOGOUT']
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true
  },
  performedByName: {
    type: String
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user'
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
}, { timestamps: true, versionKey: false });
