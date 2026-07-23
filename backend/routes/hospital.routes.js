import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import * as hospitalController from "../controllers/hospital.controller.js";
import upload from "../middlewares/multer.js";

const app = express();


app.post('/addHospital', verifyToken, upload.fields([{ name: "watermarkImg", maxCount: 1 }]), hospitalController.addHospital);
app.put('/edit-hospital', verifyToken, upload.none(), hospitalController.editHospital);
app.get('/single-hospital', verifyToken, hospitalController.findHospitalById);
app.put('/update-hospital', verifyToken, hospitalController.updateHospital)
app.delete('/delete-hospital', verifyToken, hospitalController.deleteHospital)
app.get('/all-hospitals', verifyToken, hospitalController.getAllHospitals);

// Branch CRUD
app.post('/add-branch', verifyToken, hospitalController.addBranch);
app.put('/update-branch', verifyToken, hospitalController.updateBranch);
app.delete('/delete-branch', verifyToken, hospitalController.deleteBranch);
app.get('/all-branches', verifyToken, hospitalController.getBranchesByHospitalId);
app.get('/branch', verifyToken, hospitalController.getBranchById);

// Department CRUD
app.delete('/delete-department', verifyToken, hospitalController.deleteSingleDepartment)
app.post('/new-department', verifyToken, hospitalController.addDepartments)
app.get('/all-departments', verifyToken, hospitalController.getAllDepartmentsByBranch)
app.get('/system-logs', verifyToken, hospitalController.getSystemLogs)

app.get('/hospital-dashboard-stats', verifyToken, hospitalController.getHospitalDashboardStats)

app.get('/get-all-doctors-by-branch', verifyToken, hospitalController.getAllDoctorsByBranch)
app.get('/get-all-assitant-by-branch', verifyToken, hospitalController.getAllAssistantByBranch)


app.put('/assign-doctor-department', verifyToken, hospitalController.assignDoctorToDepartment)

export default app;