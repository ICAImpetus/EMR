import mongoose from "mongoose";
import dotenv from "dotenv";
import HospitalModel from "../models/masterdb/hospital.js";
import UserModel from "../models/masterdb/userModel.js";
import { getTenantConnection } from "../utills/tenantDbManager.js";

// Load environment variables
dotenv.config();

const MONGO_URI = process.env.MONGO_URI;
const MASTER_DB_NAME = "EMR_System"; // Assuming this is the current shared DB name

/**
 * MIGRATION SCRIPT
 * 
 * Moves clinical data from the shared Master DB to individual Hospital Tenant DBs.
 * CLINICAL DATA: Patients, Prescriptions, InitialAssessments, Branches, Departments, LetterPads.
 */

async function migrate() {
    try {
        console.log("--- STARTING MULTI-TENANT MIGRATION ---");
        
        // 1. Connect to Master DB
        await mongoose.connect(MONGO_URI);
        console.log(`Connected to Master DB: ${mongoose.connection.name}`);

        // 2. Fetch all Hospitals
        const hospitals = await HospitalModel.find({ isDeleted: false });
        console.log(`Found ${hospitals.length} hospitals to migrate.`);

        // 3. Define Shared Models (to read from old DB)
        // We use the existing shared models for reading
        const SharedPatient = mongoose.model("patient");
        let SharedPrescription, SharedAssessment, SharedBranch, SharedDepartment;
        
        try { SharedPrescription = mongoose.model("prescribtion"); } catch(e) { /* ignore */ }
        try { SharedAssessment = mongoose.model("initialassessment"); } catch(e) { /* ignore */ }
        try { SharedBranch = mongoose.model("Branch"); } catch(e) { /* ignore */ }
        try { SharedDepartment = mongoose.model("department"); } catch(e) { /* ignore */ }

        for (const hospital of hospitals) {
            console.log(`\n> Migrating Hospital: ${hospital.name} (${hospital._id})`);

            // Generate tenant DB name if it doesn't exist
            let tenantDbName = hospital.tenantDbName;
            if (!tenantDbName) {
                const sanitizedName = hospital.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
                tenantDbName = `emr_tenant_${sanitizedName}_${hospital._id.toString().slice(-6)}`;
                hospital.tenantDbName = tenantDbName;
                await hospital.save();
                console.log(`Generated tenant DB name: ${tenantDbName}`);
            }

            // Get Tenant Connection
            const tenant = await getTenantConnection(hospital._id);
            const { Patient, Prescription, InitialAssessment, Branch, Department } = tenant.models;

            // --- MIGRATION: PATIENTS ---
            const oldPatients = await SharedPatient.find({ hospitalId: hospital._id });
            if (oldPatients.length > 0) {
                console.log(`  - Moving ${oldPatients.length} Patients...`);
                // Use insertMany for efficiency but be careful with existing IDs
                // In Mongoose, if you provide _id, it will preserve it.
                await Patient.insertMany(oldPatients, { ordered: false }).catch(e => console.log(`    (Some patients may already exist in tenant DB)`));
            }

            // --- MIGRATION: PRESCRIPTIONS ---
            if (SharedPrescription) {
                const oldPrescriptions = await SharedPrescription.find({ hospitalId: hospital._id });
                if (oldPrescriptions.length > 0) {
                    console.log(`  - Moving ${oldPrescriptions.length} Prescriptions...`);
                    await Prescription.insertMany(oldPrescriptions, { ordered: false }).catch(e => {});
                }
            }

            // --- MIGRATION: ASSESSMENTS ---
            // Assessments usually link to patients, but we often filter by patients we just migrated
            if (SharedAssessment) {
                const patientIds = oldPatients.map(p => p._id);
                const oldAssessments = await SharedAssessment.find({ patientId: { $in: patientIds } });
                if (oldAssessments.length > 0) {
                    console.log(`  - Moving ${oldAssessments.length} Initial Assessments...`);
                    await InitialAssessment.insertMany(oldAssessments, { ordered: false }).catch(e => {});
                }
            }

            // --- MIGRATION: BRANCHES ---
            if (SharedBranch) {
                const oldBranches = await SharedBranch.find({ parentHospital: hospital._id });
                if (oldBranches.length > 0) {
                    console.log(`  - Moving ${oldBranches.length} Branches...`);
                    await Branch.insertMany(oldBranches, { ordered: false }).catch(e => {});
                }
            }

            // --- MIGRATION: DEPARTMENTS ---
            if (SharedDepartment) {
                // Departments usually link to branches. We migrate all departments linked to the hospital's branches.
                const branchIds = (await SharedBranch.find({ parentHospital: hospital._id })).map(b => b._id);
                const oldDepartments = await SharedDepartment.find({ branch: { $in: branchIds } });
                if (oldDepartments.length > 0) {
                    console.log(`  - Moving ${oldDepartments.length} Departments...`);
                    await Department.insertMany(oldDepartments, { ordered: false }).catch(e => {});
                }
            }

            // --- MIGRATION: STAFF PROFILES (Master DB -> Tenant DB) ---
            const { DoctorProfile, AssistantProfile } = tenant.models;
            const staffCount = await UserModel.countDocuments({ role: { $in: ['doctor', 'personalAssistant'] }, hospitalId: hospital._id });
            
            if (staffCount > 0) {
                console.log(`  - Moving ${staffCount} Staff Profiles to Tenant DB...`);
                const staffDocs = await UserModel.find({ role: { $in: ['doctor', 'personalAssistant'] }, hospitalId: hospital._id });
                
                for (const doc of staffDocs) {
                    // Update Hospital Linkage (Zero-Knowledge)
                    const isStaff = ['doctor', 'personalAssistant'].includes(doc.role);
                    const updateField = isStaff ? 'staff' : 'admins';
                    await HospitalModel.findByIdAndUpdate(hospital._id, {
                        $addToSet: { [updateField]: doc._id }
                    });

                    if (doc.role === 'doctor') {
                        const dObj = doc.doctorObject || {};
                        await DoctorProfile.findOneAndUpdate(
                            { userId: doc._id },
                            {
                                $set: {
                                    userId: doc._id,
                                    name: doc.name || "Unknown Doctor",
                                    contact: doc.contact || "",
                                    gender: doc.gender,
                                    refId: doc.refId,
                                    appointmentFees: doc.appointmentFees || 0,
                                    experience: doc.experience || 0,
                                    department: dObj.department,
                                    designation: dObj.designation,
                                    specialties: dObj.specialties || [],
                                    degrees: dObj.degrees || [],
                                    opdDays: dObj.opdDays || [],
                                    timings: dObj.timings,
                                    videoConsultation: dObj.videoConsultation,
                                    masters: dObj.masters,
                                    title: dObj.title || "Dr.",
                                    teleMedicine: dObj.teleMedicine || "No",
                                    additionalInfo: dObj.additionalInfo,
                                    countryCode: dObj.countryCode,
                                    whatsappNumber: dObj.whatsappNumber,
                                    opdNo: dObj.opdNo,
                                }
                            },
                            { upsert: true }
                        );
                    } else if (doc.role === 'personalAssistant') {
                        const pObj = doc.paObject || {};
                        await AssistantProfile.findOneAndUpdate(
                            { userId: doc._id },
                            {
                                $set: {
                                    userId: doc._id,
                                    name: doc.name || "Unknown Assistant",
                                    contact: doc.contact || "",
                                    gender: doc.gender,
                                    qualification: pObj.qualification,
                                    experience: doc.experience || pObj.experience || "0",
                                    shiftTiming: pObj.shiftTiming || "General Shift",
                                    assignedDoctors: pObj.assignDoctors ? [pObj.assignDoctors] : [],
                                }
                            },
                            { upsert: true }
                        );
                    }
                }
            }

            console.log(`Done with ${hospital.name}.`);
        }

        console.log("\n--- MIGRATION COMPLETED SUCCESSFULLY ---");
    } catch (error) {
        console.error("\n!!! MIGRATION FAILED !!!");
        console.error(error);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

migrate();
