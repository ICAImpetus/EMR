import mongoose from "mongoose";
// import HospitalModel from "../models/masterdb/hospital.js";
import {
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
} from "../models/tenantSchemas.js";

import env from "../env.js";
import { HospitalSchema } from "../models/masterdb/hospital.js";
import { UserSchema } from "../models/masterdb/userModel.js";


const tenantConnections = new Map();


const connections = {};

let masterConnection = null;

export const getMasterConnection = async () => {
    if (masterConnection) return masterConnection;

    const uri = `${env.mongoUrl}/master?retryWrites=true&w=majority`; // master DB

    masterConnection = await mongoose.createConnection(uri).asPromise();

    console.log("Master DB Connected");


    return masterConnection;
};

export const MasterConn = await getMasterConnection()


export const getUsertModel = () => {
    // if (!conn) {
    //     throw new Error("DB Connection not found");
    // }
    return MasterConn.models.userModel || MasterConn.model("userModel", UserSchema);
};

export const getHospitalModel = () => {
    return MasterConn.models.hospitalModel || MasterConn.model("hospitalModel", HospitalSchema);
};

export const getAuditLogModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }
    return conn.models.AuditLogSchema || conn.model("AuditLogSchema", AuditLogSchema);
};

export const getSuggestionsModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return (
        conn.models.Suggestion ||
        conn.model("Suggestion", Suggestion) // FIXED
    );
};

/**
 * Generate a sanitized tenant database name from hospital name + code.
 * Example: "Apollo General Hospital" + "AGH123" → "emr_tenant_apollo_general_hospital_AGH123"
 */
export function generateTenantDbName(hospitalName, hospitalCode) {
    const prefix = "e_"; // Even shorter prefix "e_" to maximize name space
    const cleanCode = (hospitalCode || "").toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 8);

    // Sanitize hospital name
    let sanitized = hospitalName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');

    // Max allowed length is 38. 
    // Formula: prefix_len + name_len + 1 (for separator) + code_len <= 38
    const reservedChars = prefix.length + 1 + cleanCode.length;
    const maxNameLength = 38 - reservedChars;

    sanitized = sanitized.substring(0, maxNameLength).replace(/_$/, '');

    const finalName = `${prefix}${sanitized}_${cleanCode}`;
    console.log(`[Tenant] Generated Safe DB Name: "${finalName}" (Length: ${finalName.length})`);
    return finalName;
}

/**
 * Register all tenant-specific models on a given connection.
 * Returns an object with all compiled models for that tenant DB.
 */
function registerTenantModels(connection) {
    // Only register if not already registered
    const models = {};

    models.Branch = connection.models.Branch || connection.model("Branch", branchSchema);
    models.Department = connection.models.Department || connection.model("Department", departmentSchema);
    models.Patient = connection.models.Patient || connection.model("Patient", patientSchema);
    models.Prescription = connection.models.Prescription || connection.model("Prescription", prescriptionSchema);
    models.InitialAssessment = connection.models.InitialAssessment || connection.model("InitialAssessment", initialAssessmentSchema);
    models.PrescriptionTemplate = connection.models.PrescriptionTemplate || connection.model("PrescriptionTemplate", prescriptionTemplateSchema);
    models.LetterPad = models.PrescriptionTemplate; // Backward compat alias
    models.Illness = connection.models.Illness || connection.model("Illness", illnessSchema);
    models.Medication = connection.models.Medication || connection.model("Medication", medicationSchema);
    models.LabTest = connection.models.LabTest || connection.model("LabTest", labtestSchema);
    models.DoctorProfile = connection.models.DoctorProfile || connection.model("DoctorProfile", doctorProfileSchema);
    models.AssistantProfile = connection.models.AssistantProfile || connection.model("AssistantProfile", assistantProfileSchema);

    return models;
}

/**
 * Get or create a tenant DB connection for a given hospital ID.
 * Returns { connection, models } where models has all tenant-specific models.
 */
export async function getTenantConnection(hospitalId) {
    const hospitalIdStr = hospitalId.toString();

    // Return cached connection if available and ready
    if (tenantConnections.has(hospitalIdStr)) {
        const cached = tenantConnections.get(hospitalIdStr);
        if (cached.connection.readyState === 1) {
            return cached;
        }
        // Connection is stale, remove from cache
        tenantConnections.delete(hospitalIdStr);
    }

    // Look up the hospital to get the tenant DB name
    const hospital = await HospitalModel.findById(hospitalId);
    if (!hospital) {
        throw new Error(`Hospital not found: ${hospitalId}`);
    }

    // Generate or use stored tenant DB name
    let tenantDbName = hospital.tenantDbName;
    if (!tenantDbName) {
        tenantDbName = generateTenantDbName(hospital.name, hospital.hospitalCode || hospital._id.toString().slice(-6));
        // Persist it for future lookups
        await HospitalModel.findByIdAndUpdate(hospitalId, { tenantDbName });
    }

    // Build the tenant connection URI
    // Use the same base URI but swap the database name
    const baseUri = process.env.MONGO_URI;
    const tenantUri = baseUri.replace(/\/[^/?]+(\?|$)/, `/${tenantDbName}$1`);

    console.log(`[Tenant] Connecting to tenant DB: ${tenantDbName} for hospital: ${hospital.name}`);

    const connection = await mongoose.createConnection(tenantUri).asPromise();

    const models = registerTenantModels(connection);

    const tenant = { connection, models, dbName: tenantDbName };
    tenantConnections.set(hospitalIdStr, tenant);

    console.log(`[Tenant] Connected to: ${tenantDbName}`);
    return tenant;
}

/**
 * Create a brand new tenant DB when a hospital is created.
 * Provisions the DB and registers all schemas.
 */
export async function createTenantDb(hospitalName, hospitalCode) {
    const tenantDbName = generateTenantDbName(hospitalName, hospitalCode);

    const baseUri = process.env.MONGO_URI;
    const tenantUri = baseUri.replace(/\/[^/?]+(\?|$)/, `/${tenantDbName}$1`);

    console.log(`[Tenant] Provisioning new tenant DB: ${tenantDbName}`);

    const connection = await mongoose.createConnection(tenantUri).asPromise();
    const models = registerTenantModels(connection);

    // Create indexes by syncing all models
    for (const [name, model] of Object.entries(models)) {
        await model.createCollection().catch(() => { /* collection may already exist */ });
    }

    console.log(`[Tenant] Provisioned and indexed: ${tenantDbName}`);
    return { connection, models, dbName: tenantDbName };
}


export async function closeTenantConnection(hospitalId) {
    const hospitalIdStr = hospitalId.toString();
    if (tenantConnections.has(hospitalIdStr)) {
        const { connection } = tenantConnections.get(hospitalIdStr);
        await connection.close();
        tenantConnections.delete(hospitalIdStr);
        console.log(`[Tenant] Closed connection for hospital: ${hospitalIdStr}`);
    }
}


export function getActiveTenants() {
    const active = [];
    for (const [hospitalId, { dbName, connection }] of tenantConnections) {
        active.push({
            hospitalId,
            dbName,
            readyState: connection.readyState,
        });
    }
    return active;
}