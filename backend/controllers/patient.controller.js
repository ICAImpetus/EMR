import mongoose from "mongoose";
// import HospitalModel, { sanitizeHospital } from "../models/masterdb/hospital.js";
// import UserModel from "../models/masterdb/userModel.js";
import { getPatientSummary } from "../middlewares/getPatientSummary.js";
import { auditLog } from "../middlewares/apiLogger.middleware.js";
import { getAssistantModel, getBranchModel, getConnection, getDepartmentModel, getDoctorModel, getHospitalModel, getInitialAssessmentModel, getMasterConnection, getPatientModel, getPrescriptionModel, getUsertModel, MasterConn } from "../utills/tenantDbManager.js";
import bcrypt from "bcryptjs";
import { getPaginationOptions, formatPaginationResponse } from "../utills/pagination.js";

const UserModel = getUsertModel()
const HospitalModel = getHospitalModel()


export const registerPatient = async (req, res, next) => {
    try {
        const user = req.user;
        const { contact, doctorId, _id } = req.body;
        const { hospitalId, refId } = req.query
        console.log("refId", req.query);


        if (!hospitalId) {
            return res.status(404).json({ message: "Hospital Id Not found" });
        }

        if (!refId) {
            return res.status(404).json({ message: "Ref Id Not found" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }


        const conn = await getConnection(hospital?.tenantDbName);
        const AssesmentModel = getAssistantModel(conn)
        const PatientModel = getPatientModel(conn)

        const profile = await AssesmentModel.findById(refId);

        if (!profile) {
            return res.status(404).json({ message: "Profile not found" });
        }



        if (!contact) {
            return res.status(400).json({
                success: false,
                message: "Please give phone number"
            });
        }





        const [totalPatients, existPhone] = await Promise.all([
            PatientModel.countDocuments({ hospitalId: profile?.hospitalId }),
            PatientModel.findOne({
                phone: contact,
                hospitalId: profile?.hospitalId,
                isDeleted: false
            })
        ]);

        if (existPhone) {
            return res.status(409).json({
                success: false,
                message: "Phone Number Already Exist!"
            });
        }

        const patientUid = `${hospital.name
            .trim()
            .slice(0, 3)
            .toUpperCase()}-${totalPatients + 1}`;

        const categories = req.body.categories || [];
        const counts = req.body.fileCount || [];
        const files = req.files?.documents || [];

        let finalData = [];
        let index = 0;

        for (let i = 0; i < categories.length; i++) {
            const category = categories[i];
            const count = parseInt(counts[i] || 0);

            let catFiles = [];
            for (let j = 0; j < count; j++) {
                if (files[index]) {
                    catFiles.push({
                        path: files[index].path.replace(/\\/g, "/")
                    });
                    index++;
                }
            }

            finalData.push({
                category,
                files: catFiles
            });
        }

        const aadhaarFrontFile = req.files?.aadhaarFront?.[0];
        const aadhaarBackFile = req.files?.aadhaarBack?.[0];

        const aadhaarData = {
            addharfrontPath: aadhaarFrontFile
                ? aadhaarFrontFile.path.replace(/\\/g, "/")
                : null,
            addharbackPath: aadhaarBackFile
                ? aadhaarBackFile.path.replace(/\\/g, "/")
                : null
        };

        const patientObject = {
            uid: patientUid,
            hospitalId: hospitalId,
            branchId: profile?.branchId,
            registerarId: profile._id,
            name: req.body?.name,
            gender: req.body?.gender,
            phone: contact,
            email: req.body?.email,
            nationality: req.body?.nationality,
            whatsApp: req.body?.whatsApp,
            permanentAddress: req.body?.permanentAddress,
            currentAddress: req.body?.currentAddress,
            patientCategory: req.body?.patientCategory
                ? JSON.parse(req.body.patientCategory)
                : null,
            attendeeName: req.body?.attendeeName,
            attendeePhone: req.body?.attendeePhone,
            attendeeRelation: req.body?.attendeeRelation,
            city: req.body?.city,
            state: req.body?.state,
            age: req.body?.age,
            addharDocumnets: aadhaarData,
            pastDocuments: finalData,
            currentDoctorId: doctorId || null,
        };

        const newPatient = await PatientModel.create(patientObject);

        await HospitalModel.findByIdAndUpdate(
            profile.hospitalId._id,
            { $inc: { totalPatient: 1 } },
            { new: true }
        );

        setImmediate(async () => {
            try {
                const summary = await getPatientSummary(files)
                await PatientModel.findByIdAndUpdate(newPatient?._id, {
                    pastDocumentSummary: summary,
                })
            } catch (error) {
                console.error("Summary failed:", error.message);
                await PatientModel.findByIdAndUpdate(newPatient._id, {
                    summaryStatus: "failed"
                });
            }
        })

        return res.status(201).json({
            success: true,
            message: "Patient Registered Successfully",
            data: newPatient
        });

    } catch (error) {
        console.error("Error while Registering Patient:", error.message);
        next(error)
    }
};


export const updatePatient = async (req, res, next) => {
    try {
        const user = req.user;

        const profile = await UserModel
            .findById(user?.id)
            .populate("hospitalId");

        if (!profile || !profile.hospitalId) {
            return res.status(400).json({
                success: false,
                message: "Profile or Hospital not found"
            });
        }

        const { patientId, contact, doctorId } = req.body;

        if (!patientId) {
            return res.status(400).json({
                success: false,
                message: "patientId is required"
            });
        }

        const tenant = await getTenantConnection(profile.hospitalId._id);
        const TenantPatient = tenant.models.Patient;

        const patient = await TenantPatient.findOne({
            _id: patientId,
            hospitalId: profile.hospitalId._id
        });

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        /* Past Documents */
        let pastDocuments = patient.pastDocuments || [];

        const categories = Array.isArray(req.body.categories)
            ? req.body.categories
            : [];

        const counts = Array.isArray(req.body.fileCount)
            ? req.body.fileCount
            : [];

        const files = req.files?.documents || [];

        if (categories.length && files.length) {
            let index = 0;
            const newDocs = [];

            for (let i = 0; i < categories.length; i++) {
                const count = Number(counts[i] || 0);
                const catFiles = [];

                for (let j = 0; j < count; j++) {
                    if (files[index]) {
                        catFiles.push({
                            path: files[index].path.replace(/\\/g, "/")
                        });
                        index++;
                    }
                }

                if (catFiles.length) {
                    newDocs.push({
                        category: categories[i],
                        files: catFiles
                    });
                }
            }

            pastDocuments = [...pastDocuments, ...newDocs];
        }

        /* Aadhaar */
        let addharDocuments = patient.addharDocuments || {};

        const aadhaarFront = req.files?.aadhaarFront?.[0];
        const aadhaarBack = req.files?.aadhaarBack?.[0];

        if (aadhaarFront) {
            addharDocuments.addharfrontPath = aadhaarFront.path.replace(/\\/g, "/");
        }

        if (aadhaarBack) {
            addharDocuments.addharbackPath = aadhaarBack.path.replace(/\\/g, "/");
        }

        /* Patient Category */
        let patientCategory = patient.patientCategory;
        if (req.body.patientCategory) {
            try {
                patientCategory = JSON.parse(req.body.patientCategory);
            } catch {
                return res.status(400).json({
                    success: false,
                    message: "Invalid patientCategory JSON"
                });
            }
        }

        /* Update Object — allowlisted patient fields */
        const updateObject = {
            name: req.body.name ?? patient.name,
            gender: req.body.gender ?? patient.gender,
            phone: contact ?? patient.phone,
            email: req.body.email ?? patient.email,
            nationality: req.body.nationality ?? patient.nationality,
            whatsApp: req.body.whatsApp ?? patient.whatsApp,
            permanentAddress: req.body.permanentAddress ?? patient.permanentAddress,
            currentAddress: req.body.currentAddress ?? patient.currentAddress,
            patientCategory,
            attendeeName: req.body.attendeeName ?? patient.attendeeName,
            attendeePhone: req.body.attendeePhone ?? patient.attendeePhone,
            attendeeRelation: req.body.attendeeRelation ?? patient.attendeeRelation,
            city: req.body.city ?? patient.city,
            state: req.body.state ?? patient.state,
            age: req.body.age ?? patient.age,
            addharDocuments,
            pastDocuments,
            currentDoctorId: doctorId ?? patient.currentDoctorId
        };

        const updatedPatient = await TenantPatient.findByIdAndUpdate(
            patientId,
            { $set: updateObject },
            { new: true }
        );

        auditLog({
            action: "UPDATE",
            module: "PATIENT",
            userId: req.user.id,
            oldData: { patientId: patient._id },
            newData: { patientId: updatedPatient._id },
            ip: req.ip,
            requestId: req.requestId
        });

        return res.status(200).json({
            success: true,
            message: "Patient Updated Successfully",
            data: updatedPatient
        });

    } catch (error) {
        console.error("Error while Updating Patient:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};


export const patientsByHospitalById = async (req, res, next) => {
    try {
        const id = req.query.hospitalId

        if (!id) return res.status(400).json({ message: 'hospital id is requried' })

        const tenant = await getTenantConnection(id);
        const TenantPatient = tenant.models.Patient;
        const patients = await TenantPatient.find({ hospitalId: id, isDeleted: false })

        return res.status(200).json({ message: 'success', data: patients })

    } catch (error) {
        console.error("Error in patientsByHospitalById:", error.message);
        next(error)
    }
}


export const getAllPatientRecords = async (req, res) => {
    try {

        const { hospitalId } = req.query;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);
        const PatientModel = getPatientModel(conn);
        const InitialAssesmentModel = getInitialAssessmentModel(conn)
        const PrescriptionModel = getPrescriptionModel(conn)

        let query = {}
        // const IntitalAssesmentModel = getIntiti

        // const startDate = new Date();
        // startDate.setHours(0, 0, 0, 0);

        // const endDate = new Date();
        // endDate.setHours(23, 59, 59, 999);

        // if (startDate && endDate) {
        //     const start = new Date(startDate);
        //     start.setHours(0, 0, 0, 0);
        //     const end = new Date(endDate);
        //     end.setHours(23, 59, 59, 999);
        //     query.updatedAt = { $gte: start, $lte: end };
        // }
        // else if (status === "postponed") {
        //     query.status = "Postponed";
        // }
        // else if (status === "cancel") {
        //     query.status = "Cancel";
        // }
        // else if (status === "all") { }

        // const { Prescription: TenantPrescription, InitialAssessment: TenantAssessment, Patient: TenantPatient } = req.tenantModels;

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            PatientModel.find(query)
                .populate({ path: "currentPrescriptionId", model: PrescriptionModel })
                .populate({ path: "initialAssementId", model: InitialAssesmentModel })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            PatientModel.countDocuments(query)
        ]);



        return res.status(200).json({
            message: "success",
            data: {
                data: patients,
                pagination: formatPaginationResponse([], total, page, limit).pagination
            }
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        res.status(500).json({ message: "Error fetching patients" });
    }
};



export const savePrescribtionData = async (req, res) => {
    try {
        const { patientId, doctorId, initialAssesmentId } = req.body
        // if (!uid) {
        //     return res.status(400).json({ message: 'patientId is required' })
        // }
        // const checkPatient = await PatientModel.findOne({ uid })

        // if (!checkPatient) {
        //     return res.status(404).json({ message: 'patient is not found' })
        // }

        const newPrescribtion = PrescribtionModel(req.body)
        await newPrescribtion.save()
        return res.status(200).json({ message: 'save successfully' })
    } catch (error) {
        console.log('while Initial Assessments', error);
    }
}

export const verifyUId = async (req, res) => {
    console.log(req.query);
    // const patient = await PatientModel.find()
    // console.log(patient);


    try {

        const { uid, patientId } = req.query
        if (!uid) {
            return res.status(400).json({ message: 'uidis required' })
        }

        const checkPatient = await PatientModel.findOne({})

        if (!checkPatient) {
            return res.status(404).json({ message: 'patient is not found' })
        }

        if (checkPatient?.uid === uid) {
            return res.status(200).json({ message: 'uid is match' })
        }
        return res.status(400).json({ message: 'uid is not match' })

    } catch (error) {
        console.log(`Error${error}`);
        return res.status(500).json({ message: 'Internal Server Error' })
    }
}

export const validateMobileNo = async (req, res, next) => {
    const { phone, hospitalId } = req.body;

    if (phone === '' || !phone) {
        return res.status(400).json({
            message: 'please give phone number'
        });
    }

    try {
        // Use tenant DB if hospitalId is provided
        if (hospitalId) {

            const tenant = await getTenantConnection(hospitalId);
            const existPhone = await tenant.models.Patient.findOne({ phone: phone, isDeleted: false });

            if (existPhone) {
                return res.status(409).json({
                    success: false,
                    message: "Phone Number Already Exist!"
                });
            }
            return res.status(200).json({ message: "Success" });
        }

        // Fallback: no hospitalId context — return success (validation will happen on register)
        return res.status(200).json({ message: "Success" });

    } catch (error) {
        console.error("Error in validateMobileNo:", error.message);
        next(error)
    }
}
export const getAllPatients = async (req, res) => {
    try {

        const { page, limit, skip } = getPaginationOptions(req);

        const [patients, total] = await Promise.all([
            PatientModel.find()
                .skip(skip)
                .limit(limit),
            PatientModel.countDocuments()
        ]);

        return res.status(200).json({
            message: 'patients fetched',
            status: 200,
            ...formatPaginationResponse(patients, total, page, limit)
        })
    } catch (error) {
        console.log(`Error ${error}`);
        return res.status(500).json({
            message: 'Internal Server Error',
            status: 500
        })


    }
}
export const getAllPatientsAssement = async (req, res) => {
    try {
        const { page, limit, skip } = getPaginationOptions(req);

        const query = { patientId: { $exists: true } };

        const [assessments, total] = await Promise.all([
            InitialAssesment.find(query)
                .populate('patientId')
                .skip(skip)
                .limit(limit),
            InitialAssesment.countDocuments(query)
        ]);

        return res.status(200).json({
            message: 'patients fetched',
            status: 200,
            ...formatPaginationResponse(assessments, total, page, limit)
        })
    } catch (error) {
        console.log(`Error ${error}`);
        return res.status(500).json({
            message: 'Internal Server Error',
            status: 500
        })

    }
}




export const getPatientHistory = async (req, res) => {
    try {

        const { hospitalId, patientId } = req.query;
        if (!patientId) {
            return res.status(400).json({ message: "Patient ID is required" });
        }
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }
        const hospital = await HospitalModel.findById(hospitalId);

        if (!hospital) {
            return res.status(404).json({ message: "Hospital not found" });
        }
        const conn = await getConnection(hospital?.tenantDbName);
        const PatientModel = getPatientModel(conn);
        const InitialAssesmentModel = getAssistantModel(conn)
        const PrescriptionModel = getPrescriptionModel(conn)
        const DoctorModel = getDoctorModel(conn)


        // const { Prescription: TenantPrescription, InitialAssessment: TenantAssessment, Patient: TenantPatient } = req.tenantModels;

        const [patient] = await Promise.all([
            PatientModel.findById(patientId)
                .select("treatmentHistory")
                .populate({
                    path: "treatmentHistory",
                    populate: [
                        { path: "initialAssementId", model: InitialAssesmentModel },
                        { path: "doctorId", model: DoctorModel },
                        { path: "prescriptionId", model: PrescriptionModel },
                    ]
                })
                .sort({ updatedAt: -1 })
                .lean(),
        ]);



        return res.status(200).json({
            message: "success",
            data: patient
        });

    } catch (error) {
        console.error("Error in getAllPatientRecords:", error.message);
        res.status(500).json({ message: "Error fetching patients" });
    }
};