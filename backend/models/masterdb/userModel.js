
import mongoose from "mongoose";
export const UserSchema = new mongoose.Schema({
  name: { type: String, default: null },
  email: { type: String, default: null, unique: true },
  password: { type: String, required: true },
  contact: { type: String, default: null },
  role: { type: String, enum: ['superadmin', 'admin', 'medicalDirector', 'doctor', 'personalAssistant'], required: true },

  status: { type: Boolean, default: false },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "hospital" },
  hospitalIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "hospital" }],
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: "branch" },
  branchIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "branch" }],
  experience: { type: Number, default: 0 },
  whatsappNumber: { type: String, default: null },
  isDeleted: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

// const UserModel = mongoose.model("userModel", UserShcema);
// export default UserModel
