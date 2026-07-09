import mongoose from "mongoose";

export const branchSchema = new mongoose.Schema(
    {
        parentHospital: {
            type: mongoose.Types.ObjectId,
            ref: "hospital",
            required: true,
        },
        branchName: {
            type: String,
            required: true
        },
        location: {
            type: String,
            required: true
        },
        state: {
            type: String,
            required: true
        },
        city: {
            type: String,
            required: true
        },
        BranchCode: {
            type: String,
            required: true
        },
        contactPerson: {
            type: String,
            required: true
        },

        email: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            required: true
        },
        customLetterPad: {
            type: mongoose.Types.ObjectId,
            ref: "hospital",
            required: true
        },
        isDeleted: {
            type: Boolean,
            default: false
        },


    },
    {
        timestamps: true
        , versionKey: false
    },
)

// const BranchModel = mongoose.model("branch",brancheSchema)

// export default BranchModel;