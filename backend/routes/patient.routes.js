import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import * as  patientController from "../controllers/patient.controller.js"
import upload from "../middlewares/multer.js";



const app = express();


app.post('/register-patient', verifyToken, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), patientController.registerPatient)
app.post('/update', verifyToken, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), patientController.updatePatient)
app.post('/prescribtion-data', verifyToken, patientController.savePrescribtionData);
app.get('/verifyUID', verifyToken, patientController.verifyUId);
app.get('/getAllPatients', patientController.getAllPatients)
app.get('/patient-history', verifyToken, patientController.getPatientHistory)
app.get('/getAllPatientsAssement', patientController.getAllPatientsAssement)
app.get('/no-assessment-patient', verifyToken, patientController.getWitNoAssessmentPatient)
app.post('/validate-mobile', patientController.validateMobileNo);
app.get('/all-patient-record', verifyToken, patientController.getAllPatientRecords)
app.get('/today-Patient', verifyToken, patientController.todayPatient)
app.post('/save-prescribtion', verifyToken, upload.single("prescriptionImage"), patientController.savePrescribtion)

app.post('/intital-assement', verifyToken, upload.array("documents"), patientController.saveInitialAssessment)


export default app;