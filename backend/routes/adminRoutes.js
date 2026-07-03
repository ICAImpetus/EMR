import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import { getProfile } from "../controllers/adminServices.js";
import { getHospitalDashboardStats } from "../controllers/superAdminServices.js";
import { getAllHospitals } from "../controllers/commonServices.js";
import hospitalAccessCheck from "../middlewares/hospitalAccessCheck.js";

const app = express.Router()

// app.post('create-hosptial', createHospital)
// app.post('create-medicalDirector', createHospital)
app.get('/auth/admin-profile', verifyToken, getProfile)
app.get('/hospital/all-hospitals', verifyToken, getAllHospitals)
app.get('/hospital-dashboard-stats', verifyToken, hospitalAccessCheck, getHospitalDashboardStats)


export default app