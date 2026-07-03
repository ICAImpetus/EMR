import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import { allPatients, findHospital, findHospitalByMedicalDirectorId, getProfile, hosptialPatients } from "../controllers/medicalDirectorServices.js";
import tenantResolver from "../middlewares/tenantResolver.js";

const app = express.Router()

app.get('/auth/profile', verifyToken, getProfile)
app.get('/getHospital', verifyToken, tenantResolver, findHospitalByMedicalDirectorId)
app.get('/patients/hospitalAllPaitent', verifyToken, tenantResolver, hosptialPatients)
app.get('/patients/allPatients', verifyToken, tenantResolver, allPatients)
app.get('/hospital/single-hospital', verifyToken, tenantResolver, findHospital)

export default app