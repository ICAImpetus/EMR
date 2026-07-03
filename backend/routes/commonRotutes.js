import express from "express";
import { verifyToken } from "../utills/jwtToken.js";

import { addBranch, addHospital, addDepartments, getAllDepartmentsByBranch, assignDoctorToDepartment, changePatientStatus, deleteHospital, deleteSingleDepartment, editHospital, findHospitalById, patientsByHospitalById, registerPatient, removeDoctorById, updateHospital, updateProfile, validateMobileNo, getAllIllness, updatePatient, getAllHospitals, getBranchesByHospitalId, getBranchById, updateBranch, deleteBranch } from "../controllers/commonServices.js";
import upload from "../middlewares/multer.js";
import { asyncHandler } from "../middlewares/requestId.middleware.js";
import tenantResolver from "../middlewares/tenantResolver.js";
import hospitalAccessCheck from "../middlewares/hospitalAccessCheck.js";



const app = express();

// Hospital CRUD
app.post('/hospital/addHospital', verifyToken, upload.fields([{ name: "watermarkImg", maxCount: 1 }]), addHospital);
app.put('/hospital/edit-hospital', verifyToken, tenantResolver, hospitalAccessCheck, upload.none(), editHospital);
app.get('/hospital/single-hospital', verifyToken, tenantResolver, hospitalAccessCheck, findHospitalById);
app.put('/hospital/update-hospital', verifyToken, tenantResolver, hospitalAccessCheck, updateHospital)
app.delete('/hospital/delete-hospital', verifyToken, tenantResolver, hospitalAccessCheck, deleteHospital)
app.get('/hospital/all-hospitals', verifyToken, getAllHospitals);

// Branch CRUD
app.post('/hospital/add-branch', verifyToken, tenantResolver, hospitalAccessCheck, asyncHandler(addBranch));
app.put('/hospital/update-branch', verifyToken, tenantResolver, hospitalAccessCheck, updateBranch);
app.delete('/hospital/delete-branch', verifyToken, tenantResolver, hospitalAccessCheck, deleteBranch);
app.get('/hospital/all-branches', verifyToken, tenantResolver, hospitalAccessCheck, getBranchesByHospitalId);
app.get('/hospital/branch', verifyToken, tenantResolver, hospitalAccessCheck, getBranchById);

// Department CRUD
app.delete('/hospital/delete-department', verifyToken, tenantResolver, hospitalAccessCheck, deleteSingleDepartment)
app.post('/hospital/new-department', verifyToken, tenantResolver, hospitalAccessCheck, addDepartments)
app.get('/hospital/all-departments', verifyToken, tenantResolver, hospitalAccessCheck, getAllDepartmentsByBranch)
app.put('/hospital/assign-doctor-department', verifyToken, tenantResolver, hospitalAccessCheck, assignDoctorToDepartment)

// Patient
app.put('/change-status', verifyToken, tenantResolver, changePatientStatus)
app.post('/patient/register-patient', verifyToken, tenantResolver, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), registerPatient)
app.post('/patient/update-patient', verifyToken, tenantResolver, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), updatePatient)
app.post('/patient/validate-mobile', validateMobileNo);
app.get('/patient/illness', tenantResolver, asyncHandler(getAllIllness));

// Doctor
app.delete("/doctor/remove-doc", verifyToken, removeDoctorById)


export default app;