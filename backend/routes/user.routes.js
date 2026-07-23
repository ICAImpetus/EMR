
import express from "express";
import * as userController from "../controllers/user.controller.js"
import { verifyToken } from "../utills/jwtToken.js";

const app = express()
app.get('/all-users', verifyToken, userController.getAllUsers)
app.post('/add-user', verifyToken, userController.getAllUsers)


export default app;