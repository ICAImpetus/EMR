import mongoose from "mongoose";

export const HospitalSchema = new mongoose.Schema(
    {
        adminId: { type: mongoose.Types.ObjectId, ref: "userModel", index: true, default: null },
        name: { type: String, required: true },
        state: { type: String, default: null },
        city: { type: String, default: null },
        address: { type: String, default: null },
        hospitalLogo: { type: String, default: null },
        hospitalCode: { type: String, default: null },
        contactPerson: { type: String, default: null },
        contactNumber: { type: String, default: null },
        email: { type: String, default: null },
        tenantDbName: {
            type: String,
            unique: true,
            sparse: true,
        },
        isPrimary: {
            type: Boolean,
            default: false,
        },
        isDeleted: {
            type: Boolean,
            default: false,
        },
        staff: [{ type: mongoose.Schema.Types.ObjectId, ref: 'userModel', index: true }],
        admins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'userModel', index: true }],

    },
    {
        timestamps: true,
    }
);

// const HospitalModel = mongoose.model("hospital", hospitalSchema);
// export default HospitalModel;

const HOSPITAL_FIELDS = [
    "name",
    "state",
    "city",
    "address",
    "hospitalLogo",
    "hospitalCode",
    "contactPerson",
    "contactNumber",
    "email",
    "isPrimary",
    "isDeleted",
    "createdAt",
    "updatedAt"
]

export function sanitizeHospital(raw = {}) {
    const clean = {}
    HOSPITAL_FIELDS.forEach(key => {
        if (raw[key] !== undefined) clean[key] = raw[key];
    });
    return clean;
}