import { getMasterConnection, getTenantConnection, MasterConn } from "../utills/tenantDbManager.js";
// import HospitalModel from "../models/masterdb/hospital.js";
import { renderPrescription, getDefaultTemplateConfigs, buildPlaceholderData, replacePlaceholders, getClassicTemplate, getModernTemplate, getMinimalTemplate } from "../utills/templateRenderer.js";



const HospitalModel = getMasterConnection(MasterConn)
/**
 * Get the active prescription template for a hospital
 */
export const getTemplate = async (req, res) => {
    try {
        const hospitalId = req.query.hospitalId || req.resolvedHospitalId;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }

        const tenant = await getTenantConnection(hospitalId);
        const { PrescriptionTemplate } = tenant.models;

        let template = await PrescriptionTemplate.findOne({ isActive: true, isDeleted: false })
            .sort({ updatedAt: -1 })
            .lean();

        if (!template) {
            // If no template exists, construct a fallback virtual template using hospital data
            const hospital = await HospitalModel.findById(hospitalId).lean();
            const fallbackTemplate = {
                templateName: 'Default Template',
                templateType: 'classic',
                isActive: true,
                hospitalName: hospital?.name || 'Hospital Name',
                hospitalAddress: hospital?.address ? `${hospital.address}, ${hospital.city || ''}, ${hospital.state || ''}` : '',
                hospitalPhone: hospital?.contactNumber || '',
                hospitalEmail: hospital?.email || '',
                hospitalLogo: hospital?.hospitalLogo || '',
                primaryColor: '#1a5276',
                secondaryColor: '#2c3e50',
                accentColor: '#3498db',
                fontFamily: 'Georgia, serif',
                fontSize: 12,
                margins: { top: 20, right: 15, bottom: 20, left: 15 },
                disclaimer: 'This is a computer-generated prescription. Valid only with doctor\'s signature and hospital stamp.',
            };

            return res.status(200).json({
                message: "No custom template found; using defaults",
                data: fallbackTemplate, // Return as data so frontend logic works
                defaults: fallbackTemplate // For the manager UI
            });
        }

        return res.status(200).json({ message: "Success", data: template });
    } catch (error) {
        console.error("Error in getTemplate:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

/**
 * Create or update the hospital's prescription template
 */
export const saveTemplate = async (req, res) => {
    try {
        const hospitalId = req.query.hospitalId || req.body.hospitalId || req.resolvedHospitalId;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }

        // Role check — Admin + SuperAdmin can edit
        const role = req.user.role;
        if (!['superadmin', 'admin'].includes(role)) {
            return res.status(403).json({ message: "Access Denied: Only Admin and SuperAdmin can manage templates." });
        }

        const tenant = await getTenantConnection(hospitalId);
        const { PrescriptionTemplate } = tenant.models;

        // Allowlisted fields
        const ALLOWED = [
            'templateName', 'templateType', 'isActive',
            'hospitalName', 'hospitalLogo', 'hospitalAddress', 'hospitalPhone',
            'hospitalEmail', 'hospitalWebsite', 'tagline',
            'headerHtml', 'footerHtml', 'disclaimer',
            'watermarkImg', 'watermarkText', 'watermarkOpacity',
            'signatureImg', 'backgroundImg',
            'primaryColor', 'secondaryColor', 'accentColor',
            'fontFamily', 'fontSize', 'margins',
            'customHtml', 'customCss',
        ];

        const updateData = {};
        ALLOWED.forEach(key => {
            if (req.body[key] !== undefined) {
                if (key === 'margins' && typeof req.body[key] === 'string') {
                    try { updateData[key] = JSON.parse(req.body[key]); } catch { /* ignore */ }
                } else {
                    updateData[key] = req.body[key];
                }
            }
        });

        // Upsert: only one active template per hospital
        const template = await PrescriptionTemplate.findOneAndUpdate(
            { isDeleted: false },
            { $set: { ...updateData, isActive: true } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({ message: "Template saved successfully", data: template });
    } catch (error) {
        console.error("Error in saveTemplate:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

/**
 * Upload template assets (logo, signature, watermark)
 */
export const uploadAssets = async (req, res) => {
    try {
        const hospitalId = req.query.hospitalId || req.body.hospitalId || req.resolvedHospitalId;
        if (!hospitalId) {
            return res.status(400).json({ message: "Hospital ID is required" });
        }

        const role = req.user.role;
        if (!['superadmin', 'admin'].includes(role)) {
            return res.status(403).json({ message: "Access Denied" });
        }

        const updateData = {};
        if (req.files?.logo?.[0]) {
            updateData.hospitalLogo = req.files.logo[0].path.replace(/\\/g, "/");
        }
        if (req.files?.signature?.[0]) {
            updateData.signatureImg = req.files.signature[0].path.replace(/\\/g, "/");
        }
        if (req.files?.watermark?.[0]) {
            updateData.watermarkImg = req.files.watermark[0].path.replace(/\\/g, "/");
        }
        if (req.files?.background?.[0]) {
            updateData.backgroundImg = req.files.background[0].path.replace(/\\/g, "/");
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ message: "No files uploaded" });
        }

        const tenant = await getTenantConnection(hospitalId);
        const { PrescriptionTemplate } = tenant.models;

        const template = await PrescriptionTemplate.findOneAndUpdate(
            { isDeleted: false },
            { $set: updateData },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({ message: "Assets uploaded successfully", data: template });
    } catch (error) {
        console.error("Error in uploadAssets:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

/**
 * Preview a template with sample data
 */
export const previewTemplate = async (req, res) => {
    try {
        const templateConfig = req.body;

        // Build a mock template object from the request body
        const mockTemplate = {
            templateType: templateConfig.templateType || 'classic',
            hospitalName: templateConfig.hospitalName || 'Sample Hospital',
            hospitalLogo: templateConfig.hospitalLogo || '',
            hospitalAddress: templateConfig.hospitalAddress || '123 Medical Street, City, State',
            hospitalPhone: templateConfig.hospitalPhone || '+91 9876543210',
            hospitalEmail: templateConfig.hospitalEmail || 'info@hospital.com',
            hospitalWebsite: templateConfig.hospitalWebsite || '',
            tagline: templateConfig.tagline || 'Excellence in Healthcare',
            disclaimer: templateConfig.disclaimer || 'This is a computer-generated prescription.',
            watermarkText: templateConfig.watermarkText || templateConfig.hospitalName || 'HOSPITAL',
            watermarkOpacity: templateConfig.watermarkOpacity || 0.06,
            primaryColor: templateConfig.primaryColor || '#1a5276',
            secondaryColor: templateConfig.secondaryColor || '#2c3e50',
            accentColor: templateConfig.accentColor || '#3498db',
            fontFamily: templateConfig.fontFamily || 'Georgia, serif',
            fontSize: templateConfig.fontSize || 12,
            margins: templateConfig.margins || { top: 20, right: 15, bottom: 20, left: 15 },
            backgroundImg: templateConfig.backgroundImg || null,
            customHtml: templateConfig.customHtml || null,
            customCss: templateConfig.customCss || null,
        };

        // Use context from request if provided, otherwise fallback to sample
        const context = templateConfig.context || {
            doctor: {
                name: 'Anil Sharma',
                degrees: ['MBBS', 'MD (Medicine)'],
                designation: 'Consultant Physician',
                specialties: ['Internal Medicine'],
                department: { name: 'General Medicine' },
            },
            patient: {
                name: 'Rajesh Kumar',
                uid: 'APL-001',
                age: 35,
                gender: 'Male',
                phone: '9876543210',
            },
            prescription: {
                _id: '6615abc123def456789',
                illness: 'Acute Upper Respiratory Tract Infection',
                symptoms: 'Sore throat, nasal congestion, mild fever for 3 days. No SOB.',
                prescriptionMediciene: 'Tab. Paracetamol 650mg — 1 Tab TDS x 5 days\nTab. Cetirizine 10mg — 1 Tab OD x 5 days\nSyp. Ambroxol 15ml — TDS x 5 days\nSaline Nasal Spray — SOS',
                labTest: ['CBC', 'ESR'],
                prescriptionType: 'Final',
            },
            assessment: {
                complaint: 'Sore throat, runny nose, and mild fever since 3 days',
                medicalHistory: 'No known allergies',
                notes: 'Patient advised rest and hydration',
                vitals: {
                    bp: '120/80',
                    heartRate: '78',
                    temperature: '99.2°F',
                    respRate: '18',
                    spo2: '98%',
                    weight: '72',
                    height: '5\'10"',
                    bloodgroup: 'B+',
                },
                selectedSym: ['Sore Throat', 'Nasal Congestion', 'Fever'],
            },
        };

        const renderedHtml = renderPrescription(mockTemplate, context);
        return res.status(200).json({ message: "Preview generated", data: renderedHtml });
    } catch (error) {
        console.error("Error in previewTemplate:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

/**
 * Get default template configurations for selection
 */
export const getDefaultTemplates = async (req, res) => {
    try {
        const configs = getDefaultTemplateConfigs();
        return res.status(200).json({ message: "Success", data: configs });
    } catch (error) {
        console.error("Error in getDefaultTemplates:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

/**
 * Render a saved prescription using its hospital's template
 * Used by doctors when viewing final prescriptions
 */
export const renderSavedPrescription = async (req, res) => {
    try {
        const { prescriptionId } = req.query;
        if (!prescriptionId) {
            return res.status(400).json({ message: "Prescription ID is required" });
        }

        if (!req.tenantModels) {
            return res.status(400).json({ message: "Hospital context required" });
        }

        const { Prescription, Patient, InitialAssessment, PrescriptionTemplate, DoctorProfile } = req.tenantModels;

        const prescription = await Prescription.findById(prescriptionId).lean();
        if (!prescription) return res.status(404).json({ message: "Prescription not found" });

        // If already rendered, return cached HTML
        if (prescription.renderedHtml) {
            return res.status(200).json({ message: "Success", data: prescription.renderedHtml });
        }

        // Fetch related data
        const [template, patient, assessment, doctorProfile] = await Promise.all([
            PrescriptionTemplate.findOne({ isActive: true, isDeleted: false }).lean(),
            Patient.findById(prescription.patientId).lean(),
            prescription.initialAssementId ? InitialAssessment.findById(prescription.initialAssementId).lean() : null,
            DoctorProfile.findOne({ userId: prescription.doctorId }).lean(),
        ]);

        if (!template) {
            return res.status(404).json({ message: "No prescription template configured for this hospital" });
        }

        const renderedHtml = renderPrescription(template, {
            doctor: doctorProfile,
            patient,
            prescription,
            assessment,
        });

        // Cache the rendered HTML on the prescription
        await Prescription.findByIdAndUpdate(prescriptionId, { renderedHtml });

        return res.status(200).json({ message: "Success", data: renderedHtml });
    } catch (error) {
        console.error("Error in renderSavedPrescription:", error.message);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};
