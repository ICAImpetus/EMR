import mongoose from "mongoose";


export const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  doctors: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    }

  ],
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "branch",
    required: true,
  },

  description: String,

  isDeleted: {
    type: Boolean,
    default: false,
  },
},
  { timestamps: true, versionKey: false },
);

// const DepartmentModel = mongoose.model('department', departmentSchema)

// export default DepartmentModel
