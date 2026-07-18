import mongoose from "mongoose";
// import HospitalModel from "../models/masterdb/hospital.js";


import env from "../env.js";
import { HospitalSchema } from "../models/masterdb/hospital.js";
import { UserSchema } from "../models/masterdb/userModel.js";
import { auditLogSchema } from "../models/masterdb/auditLogModel.js";
import { branchSchema } from "../models/normaldb/branch.js";
import { departmentSchema } from "../models/normaldb/departmentModel.js";
import { initialAssessmentSchema } from "../models/normaldb/initialAssessmentModel.js";
import { labtestSchema } from "../models/normaldb/labtestModel.js";
import { customLetterPadSchema } from "../models/normaldb/letterPad.js";
import { patientSchema } from "../models/normaldb/patientModel.js";
import { doctorSchema } from "../models/normaldb/doctor.js";
import { assistantSchema } from "../models/normaldb/assistantSchema.js";
import { illnessSchema } from "../models/masterdb/illnessModel.js";
import { medicationSchema } from "../models/masterdb/medicationModel.js";
import { prescribtionShehma } from "../models/normaldb/prescribtionModel.js";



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

export const getConnection = async (dbName) => {
    console.log("Getting connection for DB:", dbName);
    if (!dbName) {
        throw new Error("DB name is required");
    }

    if (connections[dbName]) {
        return connections[dbName];
    }

    const baseUrl = env.mongoUrl.replace(/\/$/, "");

    const uri = `${baseUrl}/${dbName}?retryWrites=true&w=majority`;

    const conn = await mongoose.createConnection(uri).asPromise();

    conn.on("connected", () => {
        console.log(`Connected: ${dbName}`);
    });

    conn.on("error", (err) => {
        console.error(`Error (${dbName}):`, err.message);
    });

    connections[dbName] = conn;

    return conn;
};

export const getUsertModel = () => {
    // if (!conn) {
    //     throw new Error("DB Connection not found");
    // }
    return MasterConn.models.user || MasterConn.model("user", UserSchema);
};

export const getHospitalModel = () => {
    return MasterConn.models.hospital || MasterConn.model("hospital", HospitalSchema);
};

export const getAuditLogModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }
    return conn.models.auditLogs || conn.model("auditLogs", auditLogSchema);
};


export const getIllnessModel = (conn) => {
    // if (!conn) {
    //     throw new Error("DB Connection not found");
    // }

    return MasterConn.models.illness || MasterConn.model("illness", illnessSchema);
};

export const getMedicationModel = (conn) => {
    // if (!conn) {
    //     throw new Error("DB Connection not found");
    // }

    return MasterConn.models.medication || MasterConn.model("medication", medicationSchema);
};

export const getLabTestModel = (conn) => {
    // if (!conn) {
    //     throw new Error("DB Connection not found");
    // }

    return MasterConn.models.labTest || MasterConn.model("labTest", labtestSchema);
};

export const getSuggestionsModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return (
        conn.models.Suggestion ||
        conn.model("suggestion", Suggestion) // FIXED
    );
};

export const getDoctorModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.doctor || conn.model("doctor", doctorSchema);
};

export const getAssistantModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.assistant || conn.model("assistant", assistantSchema);
};

export const getBranchModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.branch || conn.model("branch", branchSchema);
};

export const getDepartmentModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.department || conn.model("department", departmentSchema);
};

export const getPatientModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.patient || conn.model("patient", patientSchema);
};

export const getPrescriptionModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.prescription || conn.model("prescription", prescribtionShehma);
};

export const getInitialAssessmentModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.initialAssessment || conn.model("initialAssessment", initialAssessmentSchema);
};

export const getPrescriptionTemplateModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    return conn.models.prescriptionTemplate || conn.model("prescriptionTemplate", prescriptionTemplateSchema);
};

export const getLetterPadModel = (conn) => {
    if (!conn) {
        throw new Error("DB Connection not found");
    }

    // LetterPad is an alias of customLetterPadSchema
    return conn.models.customLetterPadSchema || conn.model("customLetterPadSchema", customLetterPadSchema);
};

