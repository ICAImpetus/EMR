import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import { askAI, callNextPatient, dailyActivity, editProfile, getAllAssistantByBranch, getAllDoctorsByBranch, getAllIllness, getAllPatientRecords, getProfile, savePatientSummary, savePrescribtion, summarizeAI, todayPatient, verifyPin } from "../controllers/doctorServices.js";
import upload from "../middlewares/multer.js";
import { createDoctor, PACreate } from "../controllers/doctorServices.js";
import tenantResolver from "../middlewares/tenantResolver.js";

const app = express.Router()

app.get('/all-illness-phaddDarma', verifyToken, tenantResolver, getAllIllness)
app.post('/create-doctor', verifyToken, createDoctor)
app.get('/get-all-doctors-by-branch', verifyToken, getAllDoctorsByBranch)
app.get('/get-all-assitant-by-branch', verifyToken, getAllAssistantByBranch)

// app.post('create-hosptial', createHospital) 
app.post('/save-prescribtion', verifyToken, tenantResolver, upload.single("prescriptionImage"), savePrescribtion)
app.get('/auth/profile', verifyToken, getProfile)
app.post('/auth/verfiyPin', verifyToken, verifyPin)
app.put('/auth/edit-profile', upload.none(), verifyToken, editProfile)
app.get('/today-Patient', verifyToken, tenantResolver, todayPatient)
app.get("/daily-activity", verifyToken, tenantResolver, dailyActivity)
app.get('/all-patient-record', verifyToken, tenantResolver, getAllPatientRecords)
app.post('/create-pa', verifyToken, PACreate)

app.post('/ask-ai', verifyToken, askAI)
app.post('/summarize-ai', verifyToken, tenantResolver, summarizeAI)
app.post('/save-summary', verifyToken, tenantResolver, savePatientSummary)
app.post('/call-next-patient', verifyToken, tenantResolver, callNextPatient)

export default app