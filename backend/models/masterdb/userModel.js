
import mongoose from "mongoose";

const HospitalSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "hospital",
    },
    name: String,
  },
  { _id: false }
);

const BranchSchema = new mongoose.Schema(
  {
    branchId: mongoose.Schema.Types.ObjectId,
    name: String,
    hospitalId: mongoose.Schema.Types.ObjectId,
  },
  { _id: false }
);

export const UserSchema = new mongoose.Schema({
  name: { type: String, default: null },
  email: { type: String, default: null, unique: true },
  password: { type: String, required: true },
  contact: { type: String, default: null },
  role: { type: String, enum: ['superadmin', 'admin', 'medicalDirector', 'doctor', 'personalAssistant'], required: true },

  status: { type: Boolean, default: false },
  hospitals: {
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "hospital",
    }],
    default: [],
  },

  branches: {
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "branch",
    }],
    default: [],
  },
  experience: { type: Number, default: 0 },
  whatsappNumber: { type: String, default: null },
  refId: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
  isDeleted: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

// const UserModel = mongoose.model("userModel", UserShcema);
// export default UserModel
