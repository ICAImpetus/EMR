import express from "express";
import * as authController from "../controllers/auth.controller.js";
import { verifyToken } from "../utills/jwtToken.js";
import { addpersonalAssistant } from "../controllers/commonServices.js";
import upload from "../middlewares/multer.js";
import { getAllUsers } from "../controllers/commonServices.js";
import { updateHospital } from "../controllers/commonServices.js";
import { getSystemLogs } from "../controllers/auditLogServices.js";


const app = express.Router()

app.post('/register', authController.signupSuperAdmin)
app.get('/assistant-profile', verifyToken, authController.getProfile)
app.put('/edit-profile', upload.none(), verifyToken, authController.editProfile)
app.get('/getMe', upload.none(), verifyToken, authController.getMe)
app.post('/login', authController.login)


export default app;