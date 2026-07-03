

import express from "express";
import {
    addAdmin, allPatients, deleteAdmin, deletePa, deleteUser, editProfile, getAllAdmins,
    getAllHospital, getProfile,
    getSuperAdminMetrics,
    getHospitalDashboardStats,
    hosptialMetrices,
    hosptialPatients,
    signupSuperAdmin,
    updateAdmin,
    updateStatus
} from "../controllers/superAdminServices.js";
import { verifyToken } from "../utills/jwtToken.js";
import { addpersonalAssistant } from "../controllers/commonServices.js";
import upload from "../middlewares/multer.js";
import { getAllUsers } from "../controllers/commonServices.js";
import { updateHospital } from "../controllers/commonServices.js";
import { getSystemLogs } from "../controllers/auditLogServices.js";
import hospitalAccessCheck from "../middlewares/hospitalAccessCheck.js";


const app = express.Router()

app.post('/auth/register', signupSuperAdmin)
app.get('/auth/profile', verifyToken, getProfile)
app.put('/auth/edit-profile', upload.none(), verifyToken, editProfile)
app.get('/hospital/getAllHospital', verifyToken, getAllHospital);
app.get('/hospital/hosptial-metrices', verifyToken, hosptialMetrices);
app.get('/admin/superadmin-stats', verifyToken, getSuperAdminMetrics);
app.get('/admin/hospital-dashboard-stats', verifyToken, hospitalAccessCheck, getHospitalDashboardStats);
app.post('/admin/add-admin', verifyToken, addAdmin)
app.put('/admin/update-admin', verifyToken, updateAdmin)
app.put('/admin/update-status', verifyToken, updateStatus)
app.get('/admin/all-admins', verifyToken, getAllAdmins)
app.delete('/admin/delete-admin', verifyToken, deleteAdmin)
app.delete('/admin/delete-user', verifyToken, deleteUser)
app.delete('/hospital/delete-pa', verifyToken, deletePa)
app.get('/users/all-users', verifyToken, getAllUsers)
app.put('/hospital/update-hospital', verifyToken, hospitalAccessCheck, updateHospital)
app.get('/admin/system-logs', verifyToken, getSystemLogs)


// Patients
app.post("/doctor/add-pa", verifyToken, addpersonalAssistant)

app.get('/patients/allPatients', verifyToken, allPatients)
app.get('/patients/hospitalAllPaitent', verifyToken, hospitalAccessCheck, hosptialPatients)

export default app