import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { login } from './utills/jwtToken.js';
import superAdminRoutes from './routes/superAdminRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import medicalDirectorRoutes from './routes/medicalDirectorRoutes.js'
import doctorRoutes from './routes/doctorRoutes.js'
import commonRoutes from './routes/commonRotutes.js'
import assitantRoutes from './routes/assitantRotues.js'
import prescriptionTemplateRoutes from './routes/prescriptionTemplateRoutes.js'
import handleApiLimit from './middlewares/apiLimiter.js';
import cookieParser from "cookie-parser"
import requestLogger from './middlewares/apiLogger.middleware.js'
import errorHandler from './middlewares/error.middleware.js';
import dbConnect from "./utills/dbConnect.js"
import { buildIndex } from './utills/branchIndex.js';

import http from 'http';
// import { initWebSocket } from './utills/socketManager.js';

dotenv.config();
const app = express();
const server = http.createServer(app);

// Initialize WebSocket server
// initWebSocket(server);

// dbConnect().then(() => {
//     // Build branchIndex after DB is connected
//     buildIndex().catch(err => console.error("[Startup] BranchIndex build failed:", err.message));
// });

app.set("trust proxy", true);
app.use(cors({
    origin: [process.env.Frontend_LINK_DEV],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());
app.use(requestLogger)
app.get("/", (req, res, next) => {
    try {
        res.status(200).json("message:success")
    } catch (error) {
        next(error)
    }
})
app.use('/super-admin', superAdminRoutes)
app.use('/admin', adminRoutes)
app.use('/medical-director', medicalDirectorRoutes)
app.use('/doctor', handleApiLimit, doctorRoutes)
app.use('/assitant', handleApiLimit, assitantRoutes)
app.use('/common', handleApiLimit, commonRoutes)
app.use('/prescription-template', handleApiLimit, prescriptionTemplateRoutes)

// to handel same login sytem with diffrent user 
app.post('/api/login', login)


app.use("/uploads", express.static("uploads"));

app.use(errorHandler)

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log('Server Runs Successfully on', PORT)
})
