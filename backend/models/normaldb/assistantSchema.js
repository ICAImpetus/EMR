import mongoose from "mongoose";

export const assistantSchema = new mongoose.Schema({
    // userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, unique: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "hospital", default: null },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "branch", default: null },
    name: { type: String, required: true },
    contact: String,
    gender: String,
    qualification: String,
    experience: String,
    shiftTiming: String,
    assignedDoctors: [{ type: mongoose.Schema.Types.ObjectId, ref: "doctor" }],
    isDeleted: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false });