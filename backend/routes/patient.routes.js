import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import patientController from "../controllers/patient.controller.js"



const app = express();


app.post('/register', verifyToken, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), Controller.registerPatient)
app.post('/update', verifyToken, upload.fields([{ name: 'files' },
{ name: "aadhaarFront" },
{ name: "aadhaarBack" }
]), Controller.updatePatient)
app.post('/validate-mobile', validateMobileNo);



export default app;