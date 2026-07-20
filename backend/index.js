// ==========================================
// 1. CORE & THIRD-PARTY IMPORTS
// ==========================================
import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

// ==========================================
// 2. INTERNAL UTILS & MIDDLEWARES
// ==========================================
import dbConnect from './utills/dbConnect.js';
import { login } from './utills/jwtToken.js';
import { buildIndex } from './utills/branchIndex.js';
// import { initWebSocket } from './utills/socketManager.js';

import handleApiLimit from './middlewares/apiLimiter.js';
import requestLogger from './middlewares/apiLogger.middleware.js';
import errorHandler from './middlewares/error.middleware.js';

// ==========================================
// 3. ROUTE IMPORTS
// ==========================================
import superAdminRoutes from './routes/superAdminRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import medicalDirectorRoutes from './routes/medicalDirectorRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import assitantRoutes from './routes/assitantRotues.js'; // Kept your specific typo to prevent file missing errors
import commonRoutes from './routes/commonRotutes.js';   // Kept your specific typo to prevent file missing errors
import prescriptionTemplateRoutes from './routes/prescriptionTemplateRoutes.js';


import authRoutes from "./routes/auth.routes.js"
import userRoutes from "./routes/user.routes.js"
import hospitalRoutes from "./routes/hospital.routes.js"
import patientRoutes from "./routes/patient.js"
// ==========================================
// 4. CONFIGURATIONS & INITIALIZATION
// ==========================================
dotenv.config();

const app = express();
const server = http.createServer(app);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistPath = path.resolve(__dirname, '../frontend/dist');

// Initialize WebSocket server (if active)
// initWebSocket(server);

// Database connection & indexing (if active)
// dbConnect().then(() => {
//     buildIndex().catch(err => console.error("[Startup] BranchIndex build failed:", err.message));
// });

// ==========================================
// 5. GLOBAL MIDDLEWARES
// ==========================================
app.set('trust proxy', 1);

// CRITICAL FIX: Fallback to local address if process.env.Frontend_LINK_DEV is undefined
const allowedOrigins = process.env.Frontend_LINK_DEV ? [process.env.Frontend_LINK_DEV] : ['http://localhost:3000'];

app.use(cors({
    // origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());
app.use(requestLogger);

// ==========================================
// 6. API ROUTES
// ==========================================
// Authentication
app.post('/api/v2/login', login);

// Feature Routes
app.use('/api/v2/super-admin', superAdminRoutes);
app.use('/api/v2/admin', adminRoutes);
app.use('/api/v2/medical-director', medicalDirectorRoutes);
app.use('/api/v2/doctor', handleApiLimit, doctorRoutes);
app.use('/api/v2/assitant', handleApiLimit, assitantRoutes);
app.use('/api/v2/common', handleApiLimit, commonRoutes);
app.use('/api/v2/prescription-template', handleApiLimit, prescriptionTemplateRoutes);


app.use('/api/v2/auth', authRoutes);
app.use('/api/v2/user', userRoutes);
app.use('/api/v2/hospital', hospitalRoutes);
app.use('/api/v2/patient', handleApiLimit, patientRoutes);

// 7. STATIC FILES & SPA FALLBACK
// ==========================================
// Uploaded assets
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Frontend Production Build
app.use(express.static(frontendDistPath));

// Wildcard routing for Single Page Application (SPA)
app.get('*', (req, res, next) => {
    // CRITICAL FIX: Added /uploads bypass so broken images don't get served index.html
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// ==========================================
// 8. ERROR HANDLING (Must be last middleware)
// ==========================================
app.use(errorHandler);

// ==========================================
// 9. SERVER BOOTSTRAP
// ==========================================
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server Runs Successfully on port ${PORT}`);
});