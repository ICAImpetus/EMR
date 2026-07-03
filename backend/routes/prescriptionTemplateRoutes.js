import express from "express";
import { verifyToken } from "../utills/jwtToken.js";
import tenantResolver from "../middlewares/tenantResolver.js";
import upload from "../middlewares/multer.js";
import {
    getTemplate,
    saveTemplate,
    uploadAssets,
    previewTemplate,
    getDefaultTemplates,
    renderSavedPrescription,
} from "../controllers/prescriptionTemplateServices.js";

const app = express.Router();

// Get active template for a hospital
app.get('/get-template', verifyToken, tenantResolver, getTemplate);

// Save/update template (Admin + SuperAdmin)
app.post('/save-template', verifyToken, tenantResolver, upload.none(), saveTemplate);

// Upload template assets (logo, signature, watermark, background)
app.post('/upload-assets', verifyToken, tenantResolver, upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'signature', maxCount: 1 },
    { name: 'watermark', maxCount: 1 },
    { name: 'background', maxCount: 1 },
]), uploadAssets);

// Preview template with sample data
app.post('/preview-template', verifyToken, previewTemplate);

// Get predefined template configurations
app.get('/get-default-templates', verifyToken, getDefaultTemplates);

// Render a saved prescription using its hospital's template
app.get('/render-prescription', verifyToken, tenantResolver, renderSavedPrescription);

export default app;
