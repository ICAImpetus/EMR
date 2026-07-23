
import express from "express";
import * as userController from "../controllers/user.controller.js"
import { verifyToken } from "../utills/jwtToken.js";

const app = express()
app.get('/all-users', verifyToken, userController.getAllUsers)
app.post("/add-user", verifyToken, userController.createUser);
app.get("/user/:id", verifyToken, userController.getUserById);
app.put("/update-user/:id", verifyToken, userController.updateUser);
app.delete("/delete-user/:id", verifyToken, userController.deleteUser);


export default app;