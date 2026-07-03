import mongoose from "mongoose";

const branchSchema = new mongoose.Schema(
    {
        parentHospital: {
            type: mongoose.Types.ObjectId,
            ref: "hospital", // cross-DB ref to master
            required: true,
        },
        branchName: { type: String, required: true },
        location: { type: String, required: true },
        state: { type: String, required: true },
        city: { type: String, required: true },
        BranchCode: { type: String, required: true },
        contactPerson: { type: String, required: true },
        email: { type: String, required: true },
        phone: { type: String, required: true },
        customLetterPad: {
            type: mongoose.Types.ObjectId,
            ref: "hospital",
            required: true
        },
        isDeleted: { type: Boolean, default: false },
    },
    { timestamps: true }
);

// --- DEPARTMENT ---
const departmentSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    doctors: [{ type: mongoose.Schema.Types.ObjectId, ref: "userModel" }],
    branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    description: String,
    isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// --- PATIENT--- 
const treatmentHistorySchema = new mongoose.Schema(
    {
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "userModel", required: true },
        prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", default: null },
        diagnosis: { type: String },
        notes: { type: String },
        treatedAt: { type: Date, default: Date.now },
        initialAssementId: { type: mongoose.Schema.Types.ObjectId, ref: "InitialAssessment", default: null },
        status: { type: String, default: "Completed" },
        pastPatientRecord: [{ category: String, files: Array }],
        addharDocumnets: {
            addharfrontPath: String,
            addharbackPath: String,
            uploadedAt: { type: Date, default: Date.now }
        },
    },
    { _id: false }
);

const patientSchema = new mongoose.Schema(
    {
        uid: String,
        initialAssementId: { type: mongoose.Schema.Types.ObjectId, ref: "InitialAssessment", default: null },
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "hospital", default: null },
        currentDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: "userModel", default: null },
        currentPrescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", default: null },
        registerarId: { type: mongoose.Schema.Types.ObjectId, ref: "userModel", default: null },
        source: { type: String, default: "web" },
        isPrescbribedDone: { type: Boolean, default: false },
        name: { type: String, required: true, trim: true },
        gender: String,
        status: { type: String, default: "Assessment Pending" },
        phone: String,
        email: { type: String, lowercase: true, trim: true },
        DOB: String,
        nationality: String,
        addharNo: String,
        whatsApp: String,
        permanentAddress: String,
        currentAddress: String,
        patientCategory: Object,
        branchName: String,
        attendeeName: String,
        attendeePhone: String,
        attendeeRelation: String,
        cancelReason: String,
        city: String,
        state: String,
        age: Number,
        addharDocumnets: {
            addharfrontPath: String,
            addharbackPath: String,
            uploadedAt: { type: Date, default: Date.now }
        },
        pastDocuments: [{ category: String, files: Array }],
        pastDocumentSummary: { type: Object, default: null },
        summaryStatus: { type: String },
        treatmentHistory: [treatmentHistorySchema],
        isDeleted: { type: Boolean, default: false }
    },
    { timestamps: true }
);

// --- PRESCRIPTION ---
const prescriptionSchema = new mongoose.Schema({
    patientId: { type: mongoose.Types.ObjectId, ref: 'Patient' },
    initialAssementId: { type: mongoose.Types.ObjectId, ref: 'InitialAssessment' },
    doctorId: { type: mongoose.Types.ObjectId, ref: 'userModel' },
    hospitalId: { type: mongoose.Types.ObjectId, ref: 'hospital' },
    prescriptionType: { type: String, default: null },
    prescriptionfees: { type: Number, default: null },
    illness: { type: String, default: null },
    symptoms: { type: String, default: null },
    prescriptionMediciene: { type: String, default: null },
    labTest: { type: Array, default: null },
    prescriptionImage: { type: String, default: null },
    // Template & PDF fields
    renderedHtml: { type: String, default: null },
    templateId: { type: mongoose.Types.ObjectId, ref: 'PrescriptionTemplate' },
    pdfPath: { type: String, default: null },
    isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// --- INITIAL ASSESSMENT ---
const vitalsSchema = new mongoose.Schema(
    {
        bp: { type: String },
        heartRate: { type: String },
        temperature: { type: String },
        respRate: { type: String },
        spo2: { type: String },
        weight: { type: String },
        height: { type: String },
        bloodgroup: { type: String }
    },
    { _id: false }
);

const initialAssessmentSchema = new mongoose.Schema(
    {
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
        vitals: vitalsSchema,
        complaint: { type: String, trim: true },
        medicalHistory: { type: String, trim: true },
        physicalExam: { type: String, trim: true },
        notes: { type: String, trim: true },
        selectedSym: { type: [String], default: [] },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "userModel" },
        isDeleted: { type: Boolean, default: false }
    },
    { timestamps: true }
);

// --- PRESCRIPTION TEMPLATE ---
const prescriptionTemplateSchema = new mongoose.Schema(
    {
        // Template Identity
        templateName: { type: String, default: "Default Template" },
        templateType: { type: String, enum: ['classic', 'modern', 'minimal', 'custom'], default: 'classic' },
        isActive: { type: Boolean, default: true },

        // Hospital Branding
        hospitalName: { type: String },
        hospitalLogo: { type: String },
        hospitalAddress: { type: String },
        hospitalPhone: { type: String },
        hospitalEmail: { type: String },
        hospitalWebsite: { type: String },
        tagline: { type: String },

        // Header & Footer
        headerHtml: { type: String, default: null },
        footerHtml: { type: String, default: null },
        disclaimer: { type: String, default: "This is a computer-generated prescription. Valid only with doctor's signature and hospital stamp." },

        // Watermark
        watermarkImg: { type: String },
        watermarkText: { type: String },
        watermarkOpacity: { type: Number, default: 0.06 },

        // Signature
        signatureImg: { type: String },

        // Styling
        primaryColor: { type: String, default: "#1a5276" },
        secondaryColor: { type: String, default: "#2c3e50" },
        accentColor: { type: String, default: "#3498db" },
        fontFamily: { type: String, default: "Georgia, serif" },
        fontSize: { type: Number, default: 12 },
        margins: {
            top: { type: Number, default: 20 },
            right: { type: Number, default: 15 },
            bottom: { type: Number, default: 20 },
            left: { type: Number, default: 15 },
        },

        // Custom HTML Template (for advanced users)
        customHtml: { type: String, default: null },
        customCss: { type: String, default: null },
        
        // Full background template (PDF or Image)
        backgroundImg: { type: String, default: null },

        // Legacy fields (backward compat with old letterPadSchema)
        headerName: String,
        tagline1: String,
        tagline2: String,
        headerEmail: String,
        headerPhone: String,

        isDeleted: { type: Boolean, default: false },
    },
    { timestamps: true }
);

// --- ILLNESS ---
const illnessSchema = new mongoose.Schema({
    illnessName: { type: String },
    symptoms: [{ type: String }]
}, { timestamps: true });

// --- MEDICATION ---
const medicationSchema = new mongoose.Schema({
    medicine_name: { type: String, trim: true },
    salt: { type: String },
    dosage: { type: String },
}, { timestamps: true });

// --- LAB TEST ---
const labtestSchema = new mongoose.Schema({
    key: String,
    test: String,
    disease: [String],
    confidence: Number
}, { timestamps: true });

// --- DOCTOR PROFILE ---
const doctorProfileSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "userModel", required: true, unique: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "hospital", required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "branch", required: true },
    name: { type: String, required: true },
    contact: String,
    gender: String,
    refId: String,
    appointmentFees: { type: Number, default: 0 },
    experience: { type: Number, default: 0 },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    designation: String,
    specialties: [String],
    degrees: [String],
    opdDays: [String],
    timings: {
        morning: { start: String, end: String },
        evening: { start: String, end: String },
    },
    videoConsultation: {
        enabled: { type: Boolean, default: false },
        timeSlot: { start: String, end: String },
        charges: Number,
        days: [String],
    },
    masters: { type: String, enum: ["Surgeon", "Physician"] },
    title: { type: String, default: "Dr." },
    teleMedicine: { type: String, enum: ["Yes", "No"], default: "No" },
    additionalInfo: String,
    countryCode: String,
    whatsappNumber: String,
    opdNo: String,
    isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// --- ASSISTANT PROFILE ---
const assistantProfileSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "userModel", required: true, unique: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "hospital", default: null },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "branch", default: null },
    name: { type: String, required: true },
    contact: String,
    gender: String,
    qualification: String,
    experience: String,
    shiftTiming: String,
    assignedDoctors: [{ type: mongoose.Schema.Types.ObjectId, ref: "userModel" }],
    isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// Backward compat alias
const letterPadSchema = prescriptionTemplateSchema;

// ============================================
// EXPORT ALL SCHEMAS
// ============================================
export {
    branchSchema,
    departmentSchema,
    patientSchema,
    prescriptionSchema,
    initialAssessmentSchema,
    prescriptionTemplateSchema,
    letterPadSchema,
    illnessSchema,
    medicationSchema,
    labtestSchema,
    doctorProfileSchema,
    assistantProfileSchema,
};
