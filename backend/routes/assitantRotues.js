import express from "express";
import { dailyActivity, editProfile, getAllPatientRecords, getAssessmentPatients, getProfile, getWitNoAssessmentPatient, registerPatient, saveInitialAssessment } from "../controllers/assitantServices.js";
import { verifyToken } from "../utills/jwtToken.js";
import upload from "../middlewares/multer.js";
import tenantResolver from "../middlewares/tenantResolver.js";

const app = express.Router()

// app.get('/auth/profile', verifyToken, )
app.post('/patient/register-patient', verifyToken, tenantResolver, upload.fields([{ name: 'documents' },
{ name: "addharfront" },
{ name: "addharback" }

]), registerPatient)

app.get('/auth/profile', verifyToken, getProfile)
app.put('/auth/edit-profile', upload.none(), verifyToken, editProfile)
app.get('/today-patient', verifyToken, tenantResolver, getAllPatientRecords)
app.get('/no-assessment-patient', verifyToken, tenantResolver, getWitNoAssessmentPatient)
app.get('/all-patient-record', verifyToken, tenantResolver, getAllPatientRecords)
app.get('/get-assessment-patient', verifyToken, tenantResolver, getAssessmentPatients)
app.get("/daily-activity", verifyToken, tenantResolver, dailyActivity)
app.post('/intital-assement', verifyToken, tenantResolver, saveInitialAssessment)
export default app