/**
 * Template Rendering Engine
 * 
 * Provides 3 predefined prescription templates (Classic, Modern, Minimal)
 * and a placeholder replacement engine for dynamic data injection.
 */

// ============================================
// PLACEHOLDER REPLACEMENT ENGINE
// ============================================

/**
 * Replace all {{placeholder}} tokens in an HTML string with actual data.
 * @param {string} html - HTML template string with {{placeholders}}
 * @param {object} data - Key-value pairs to replace
 * @returns {string} Rendered HTML
 */
export function replacePlaceholders(html, data = {}) {
    return html.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        return data[key] !== undefined && data[key] !== null ? data[key] : '';
    });
}

/**
 * Build the data object for placeholder replacement from prescription context
 */
export function buildPlaceholderData({ template, doctor, patient, prescription, assessment }) {
    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const formattedTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    return {
        // Hospital
        hospitalName: template?.hospitalName || template?.headerName || '',
        hospitalLogo: template?.hospitalLogo || '',
        hospitalAddress: template?.hospitalAddress || '',
        hospitalPhone: template?.hospitalPhone || template?.headerPhone || '',
        hospitalEmail: template?.hospitalEmail || template?.headerEmail || '',
        hospitalWebsite: template?.hospitalWebsite || '',
        tagline: template?.tagline || template?.tagline1 || '',
        disclaimer: template?.disclaimer || 'This is a computer-generated prescription.',
        watermarkText: template?.watermarkText || template?.hospitalName || '',
        watermarkOpacity: template?.watermarkOpacity || 0.06,

        // Doctor
        doctorName: doctor?.name ? `Dr. ${doctor.name}` : 'Doctor',
        doctorDegrees: (doctor?.degrees || []).join(', ') || '',
        doctorDesignation: doctor?.designation || '',
        doctorSpecialties: (doctor?.specialties || []).join(', ') || '',
        doctorDepartment: doctor?.department?.name || doctor?.department || '',
        doctorContact: doctor?.contact || '',

        // Patient
        patientName: patient?.name || '',
        patientId: patient?.uid || patient?._id?.toString()?.slice(-8) || '',
        age: patient?.age || '',
        gender: patient?.gender || '',
        phone: patient?.phone || '',
        bloodGroup: assessment?.vitals?.bloodgroup || '',

        // Vitals
        bp: assessment?.vitals?.bp || '-',
        heartRate: assessment?.vitals?.heartRate || '-',
        temperature: assessment?.vitals?.temperature || '-',
        respRate: assessment?.vitals?.respRate || '-',
        spo2: assessment?.vitals?.spo2 || '-',
        weight: assessment?.vitals?.weight || '-',
        height: assessment?.vitals?.height || '-',

        // Assessment
        complaint: assessment?.complaint || '-',
        medicalHistory: assessment?.medicalHistory || '-',
        physicalExam: assessment?.physicalExam || '-',
        assessmentNotes: assessment?.notes || '-',
        selectedSymptoms: (assessment?.selectedSym || []).join(', ') || '-',

        // Prescription
        prescriptionId: prescription?._id?.toString()?.slice(-10) || '',
        diagnosis: prescription?.illness || '',
        symptoms: prescription?.symptoms || '',
        medicines: prescription?.prescriptionMediciene || '',
        labTests: Array.isArray(prescription?.labTest) ? prescription.labTest.join(', ') : (prescription?.labTest || ''),
        prescriptionType: prescription?.prescriptionType || 'Final',

        // Meta
        date: formattedDate,
        time: formattedTime,
        year: now.getFullYear().toString(),

        // Styling from template
        primaryColor: template?.primaryColor || '#1a5276',
        secondaryColor: template?.secondaryColor || '#2c3e50',
        accentColor: template?.accentColor || '#3498db',
        fontFamily: template?.fontFamily || 'Georgia, serif',
        fontSize: template?.fontSize || 12,
        marginTop: template?.margins?.top || 20,
        marginRight: template?.margins?.right || 15,
        marginBottom: template?.margins?.bottom || 20,
        marginLeft: template?.margins?.left || 15,

        backgroundCss: (typeof template?.backgroundImg === 'string' && template.backgroundImg.trim() !== '') 
            ? `background-image: url(${template.backgroundImg.startsWith('data:') || template.backgroundImg.startsWith('http') ? template.backgroundImg : `http://localhost:5000/${template.backgroundImg.replace(/\\/g, "/")}`}); background-size: cover; background-position: center; background-repeat: no-repeat;`
            : 'background: #fff;',
            
        headerVisibility: template?.backgroundImg ? 'display: none;' : 'display: flex;',
        titleVisibility: template?.backgroundImg ? 'display: none;' : 'display: block;',
        watermarkVisibility: template?.backgroundImg ? 'display: none;' : ''
    };
}


// ============================================
// PREDEFINED TEMPLATES
// ============================================

/**
 * Classic Template - Traditional medical prescription look
 */
export function getClassicTemplate() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
    @page { size: A4; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
        font-family: {{fontFamily}};
        font-size: {{fontSize}}px;
        color: #2c3e50;
        {{backgroundCss}}
        width: 210mm;
        min-height: 297mm;
        position: relative;
    }
    .watermark {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) rotate(-30deg);
        font-size: 72px;
        color: rgba(0,0,0,{{watermarkOpacity}});
        font-weight: bold;
        pointer-events: none;
        z-index: 0;
        white-space: nowrap;
        letter-spacing: 8px;
        {{watermarkVisibility}}
    }
    .content { position: relative; z-index: 1; padding: {{marginTop}}mm {{marginRight}}mm {{marginBottom}}mm {{marginLeft}}mm; }
    
    /* Header */
    .header {
        text-align: center;
        border-bottom: 3px double {{primaryColor}};
        padding-bottom: 12px;
        margin-bottom: 16px;
        {{headerVisibility}}
        flex-direction: column;
        align-items: center;
    }
    .header-logo { max-height: 60px; margin-bottom: 6px; }
    .hospital-name {
        font-size: 24px;
        font-weight: bold;
        color: {{primaryColor}};
        text-transform: uppercase;
        letter-spacing: 3px;
    }
    .hospital-tagline { font-size: 11px; color: #7f8c8d; font-style: italic; margin-top: 2px; }
    .hospital-contact { font-size: 10px; color: #555; margin-top: 4px; }
    .rx-title {
        text-align: center;
        font-size: 14px;
        font-weight: 700;
        color: {{primaryColor}};
        margin: 10px 0;
        letter-spacing: 2px;
        text-transform: uppercase;
        {{titleVisibility}}
    }

    /* Patient Info */
    .patient-info {
        display: flex;
        justify-content: space-between;
        gap: 20px;
        border: 1px solid #ddd;
        border-radius: 6px;
        padding: 10px 14px;
        margin-bottom: 12px;
        background: #fafbfc;
    }
    .patient-info .col { flex: 1; }
    .field { margin-bottom: 4px; font-size: 11px; }
    .field-label { font-weight: 600; color: {{secondaryColor}}; }
    .field-value { color: #333; }

    /* Sections */
    .section-divider { border-top: 1px solid #ddd; margin: 10px 0; }
    .section-title {
        font-weight: 700;
        color: {{primaryColor}};
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1px;
        margin-bottom: 6px;
        padding-bottom: 3px;
        border-bottom: 1px solid {{accentColor}};
        display: inline-block;
    }
    .section-body { font-size: 11px; margin-bottom: 12px; line-height: 1.6; }

    /* PA Assessment */
    .pa-box {
        background: #f0f4f8;
        border-left: 3px solid {{accentColor}};
        padding: 8px 12px;
        margin-bottom: 12px;
        border-radius: 0 6px 6px 0;
    }
    .pa-box .pa-label { font-weight: 600; font-size: 11px; color: {{secondaryColor}}; }

    /* Medications */
    .med-box {
        border: 1px solid #dee2e6;
        border-radius: 6px;
        padding: 10px 14px;
        background: #f8f9fa;
        margin-bottom: 12px;
        white-space: pre-line;
        font-size: 11px;
        line-height: 1.7;
    }

    /* Allergies */
    .allergy-box {
        background: #fff3cd;
        border: 1px solid #ffeaa7;
        border-radius: 6px;
        padding: 6px 12px;
        font-size: 11px;
        margin-bottom: 12px;
    }

    /* Signature */
    .signature-area {
        display: flex;
        justify-content: flex-end;
        margin-top: 30px;
        padding-top: 10px;
    }
    .signature-block { text-align: center; }
    .signature-line { width: 200px; border-bottom: 1px solid #333; margin-bottom: 6px; height: 40px; }
    .sig-name { font-weight: 700; font-size: 13px; color: {{primaryColor}}; }
    .sig-detail { font-size: 10px; color: #555; }

    /* Footer */
    .footer {
        position: absolute;
        bottom: {{marginBottom}}mm;
        left: {{marginLeft}}mm;
        right: {{marginRight}}mm;
        text-align: center;
        font-size: 9px;
        color: #999;
        border-top: 1px solid #ddd;
        padding-top: 8px;
    }
</style>
</head>
<body>
    <div class="watermark">{{watermarkText}}</div>
    <div class="content">
        <div class="header">
            {{hospitalLogo}}
            <div class="hospital-name">{{hospitalName}}</div>
            <div class="hospital-tagline">{{tagline}}</div>
            <div class="hospital-contact">{{hospitalAddress}} | Phone: {{hospitalPhone}} | Email: {{hospitalEmail}}</div>
        </div>

        <div class="rx-title">Medical Prescription</div>

        <div class="patient-info">
            <div class="col">
                <div class="field"><span class="field-label">Patient Name: </span><span class="field-value">{{patientName}}</span></div>
                <div class="field"><span class="field-label">Age / Gender: </span><span class="field-value">{{age}} Years / {{gender}}</span></div>
                <div class="field"><span class="field-label">Patient ID: </span><span class="field-value">{{patientId}}</span></div>
                <div class="field"><span class="field-label">Blood Group: </span><span class="field-value">{{bloodGroup}}</span></div>
            </div>
            <div class="col">
                <div class="field"><span class="field-label">Date: </span><span class="field-value">{{date}}</span></div>
                <div class="field"><span class="field-label">Rx ID: </span><span class="field-value">{{prescriptionId}}</span></div>
                <div class="field"><span class="field-label">Type: </span><span class="field-value">{{prescriptionType}} Diagnosis</span></div>
                <div class="field"><span class="field-label">Weight/Height: </span><span class="field-value">{{weight}} kg / {{height}}</span></div>
            </div>
        </div>

        <div class="pa-box">
            <div class="pa-label">PA Assessment</div>
            <div class="field"><span class="field-label">Chief Complaint: </span>{{complaint}}</div>
            <div class="field"><span class="field-label">Vitals: </span>BP: {{bp}}, Temp: {{temperature}}, Pulse: {{heartRate}}, RR: {{respRate}}, SpO2: {{spo2}}</div>
            <div class="field"><span class="field-label">Symptoms: </span>{{selectedSymptoms}}</div>
        </div>

        <div class="section-divider"></div>

        <div class="section-title">Doctor's {{prescriptionType}} Diagnosis</div>
        <div class="section-body">
            <strong>Diagnosis:</strong> {{diagnosis}}<br>
            <strong>Clinical Findings:</strong> {{symptoms}}
        </div>

        <div class="section-title">Medications Prescribed</div>
        <div class="med-box">{{medicines}}</div>

        <div class="section-title">Investigations Advised</div>
        <div class="section-body">{{labTests}}</div>

        <div class="allergy-box"><strong>ALLERGIES: </strong>{{medicalHistory}}</div>

        <div class="signature-area">
            <div class="signature-block">
                <div class="signature-line"></div>
                <div class="sig-name">{{doctorName}}</div>
                <div class="sig-detail">{{doctorDegrees}}</div>
                <div class="sig-detail">{{doctorDesignation}}</div>
                <div class="sig-detail" style="font-style: italic; color: #7f8c8d; margin-top: 4px;">Signature & Seal</div>
            </div>
        </div>

        <div class="footer">
            {{disclaimer}}
            <div style="margin-top: 4px;">Generated: {{date}} at {{time}} | ID: {{prescriptionId}} | Valid for 30 days</div>
        </div>
    </div>
</body>
</html>`;
}


/**
 * Modern Template - Clean flat design with accent sidebar
 */
export function getModernTemplate() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
    @page { size: A4; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
        font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
        font-size: {{fontSize}}px;
        color: #333;
        {{backgroundCss}}
        width: 210mm;
        min-height: 297mm;
        position: relative;
    }
    .watermark {
        position: fixed; top: 50%; left: 50%;
        transform: translate(-50%, -50%) rotate(-30deg);
        font-size: 72px; color: rgba(0,0,0,{{watermarkOpacity}});
        font-weight: bold; pointer-events: none; z-index: 0;
        white-space: nowrap; letter-spacing: 8px;
        {{watermarkVisibility}}
    }
    .page { position: relative; z-index: 1; display: flex; min-height: 297mm; }
    .accent-bar {
        width: 8px;
        background: linear-gradient(180deg, {{primaryColor}}, {{accentColor}});
        flex-shrink: 0;
    }
    .main { flex: 1; padding: {{marginTop}}mm {{marginRight}}mm {{marginBottom}}mm {{marginLeft}}mm; }

    /* Header */
    .header {
        {{headerVisibility}}
        align-items: center;
        gap: 16px;
        padding-bottom: 12px;
        border-bottom: 2px solid {{primaryColor}};
        margin-bottom: 16px;
    }
    .header-logo { height: 50px; border-radius: 8px; }
    .header-text { flex: 1; }
    .hospital-name { font-size: 22px; font-weight: 700; color: {{primaryColor}}; }
    .hospital-tagline { font-size: 10px; color: #888; }
    .hospital-contact { font-size: 10px; color: #666; margin-top: 2px; }
    .rx-badge {
        background: {{primaryColor}}; color: #fff;
        padding: 6px 16px; border-radius: 20px;
        font-size: 11px; font-weight: 600;
        text-transform: uppercase; letter-spacing: 1px;
        {{titleVisibility}}
    }

    /* Grid */
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 14px; }
    .info-card {
        background: #f7f9fc; border-radius: 8px; padding: 10px 14px;
        border-left: 3px solid {{accentColor}};
    }
    .info-label { font-size: 9px; text-transform: uppercase; color: #888; font-weight: 600; letter-spacing: 0.5px; }
    .info-value { font-size: 12px; color: #222; font-weight: 500; margin-top: 2px; }

    /* Sections */
    .section { margin-bottom: 14px; }
    .section-header {
        display: flex; align-items: center; gap: 8px;
        margin-bottom: 6px;
    }
    .section-dot { width: 8px; height: 8px; border-radius: 50%; background: {{accentColor}}; }
    .section-title { font-size: 12px; font-weight: 700; color: {{primaryColor}}; text-transform: uppercase; letter-spacing: 1px; }
    .section-body { font-size: 11px; line-height: 1.6; padding-left: 16px; }

    /* Vitals */
    .vitals-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
    .vital-chip {
        background: #e8f4fd; border-radius: 16px; padding: 4px 12px;
        font-size: 10px; color: {{primaryColor}}; font-weight: 500;
    }

    /* Med Box */
    .med-box {
        background: linear-gradient(135deg, #f8f9fa, #eef2f7);
        border-radius: 8px; padding: 12px 16px;
        font-size: 11px; white-space: pre-line; line-height: 1.7;
        border: 1px solid #e0e6ed;
    }

    /* Alert */
    .alert-box {
        background: #fff8e1; border-left: 3px solid #ffc107;
        border-radius: 0 6px 6px 0; padding: 8px 14px;
        font-size: 11px; margin-bottom: 12px;
    }

    /* Signature */
    .sig-area { display: flex; justify-content: flex-end; margin-top: 30px; }
    .sig-block { text-align: center; }
    .sig-line { width: 180px; border-bottom: 2px solid {{primaryColor}}; height: 36px; margin-bottom: 4px; }
    .sig-name { font-weight: 700; color: {{primaryColor}}; font-size: 13px; }
    .sig-info { font-size: 10px; color: #666; }

    /* Footer */
    .footer {
        position: absolute; bottom: {{marginBottom}}mm; left: calc(8px + {{marginLeft}}mm); right: {{marginRight}}mm;
        text-align: center; font-size: 8px; color: #aaa;
        border-top: 1px solid #eee; padding-top: 6px;
    }
</style>
</head>
<body>
    <div class="watermark">{{watermarkText}}</div>
    <div class="page">
        <div class="accent-bar"></div>
        <div class="main">
            <div class="header">
                <div class="header-text">
                    <div class="hospital-name">{{hospitalName}}</div>
                    <div class="hospital-tagline">{{tagline}}</div>
                    <div class="hospital-contact">{{hospitalAddress}} | {{hospitalPhone}} | {{hospitalEmail}}</div>
                </div>
                <div class="rx-badge">Rx Prescription</div>
            </div>

            <div class="info-grid">
                <div class="info-card"><div class="info-label">Patient Name</div><div class="info-value">{{patientName}}</div></div>
                <div class="info-card"><div class="info-label">Date</div><div class="info-value">{{date}}</div></div>
                <div class="info-card"><div class="info-label">Age / Gender</div><div class="info-value">{{age}} Yrs / {{gender}}</div></div>
                <div class="info-card"><div class="info-label">Rx ID</div><div class="info-value">{{prescriptionId}}</div></div>
                <div class="info-card"><div class="info-label">Patient ID</div><div class="info-value">{{patientId}}</div></div>
                <div class="info-card"><div class="info-label">Blood Group</div><div class="info-value">{{bloodGroup}}</div></div>
            </div>

            <div class="vitals-row">
                <div class="vital-chip">BP: {{bp}}</div>
                <div class="vital-chip">Temp: {{temperature}}</div>
                <div class="vital-chip">Pulse: {{heartRate}}</div>
                <div class="vital-chip">RR: {{respRate}}</div>
                <div class="vital-chip">SpO2: {{spo2}}</div>
                <div class="vital-chip">Wt: {{weight}}kg</div>
            </div>

            <div class="section">
                <div class="section-header"><div class="section-dot"></div><div class="section-title">Chief Complaint</div></div>
                <div class="section-body">{{complaint}}</div>
            </div>

            <div class="section">
                <div class="section-header"><div class="section-dot"></div><div class="section-title">Diagnosis ({{prescriptionType}})</div></div>
                <div class="section-body">{{diagnosis}}<br><em>Clinical Notes: {{symptoms}}</em></div>
            </div>

            <div class="section">
                <div class="section-header"><div class="section-dot"></div><div class="section-title">Medications</div></div>
                <div class="med-box">{{medicines}}</div>
            </div>

            <div class="section">
                <div class="section-header"><div class="section-dot"></div><div class="section-title">Investigations</div></div>
                <div class="section-body">{{labTests}}</div>
            </div>

            <div class="alert-box"><strong>⚠ Allergies:</strong> {{medicalHistory}}</div>

            <div class="sig-area">
                <div class="sig-block">
                    <div class="sig-line"></div>
                    <div class="sig-name">{{doctorName}}</div>
                    <div class="sig-info">{{doctorDegrees}}</div>
                    <div class="sig-info">{{doctorDesignation}}</div>
                </div>
            </div>

            <div class="footer">{{disclaimer}} | Generated: {{date}} {{time}} | {{prescriptionId}}</div>
        </div>
    </div>
</body>
</html>`;
}


/**
 * Minimal Template - Ultra clean, maximum whitespace
 */
export function getMinimalTemplate() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
    @page { size: A4; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
        font-family: 'Helvetica Neue', Arial, sans-serif;
        font-size: {{fontSize}}px;
        color: #444;
        {{backgroundCss}}
        width: 210mm;
        min-height: 297mm;
        position: relative;
    }
    .watermark {
        position: fixed; top: 50%; left: 50%;
        transform: translate(-50%, -50%) rotate(-30deg);
        font-size: 72px; color: rgba(0,0,0,{{watermarkOpacity}});
        font-weight: bold; pointer-events: none; z-index: 0;
        white-space: nowrap; letter-spacing: 8px;
        {{watermarkVisibility}}
    }
    .content { position: relative; z-index: 1; padding: {{marginTop}}mm {{marginRight}}mm {{marginBottom}}mm {{marginLeft}}mm; }
    
    .header { {{headerVisibility}} justify-content: space-between; align-items: flex-end; padding-bottom: 10px; border-bottom: 1px solid #ddd; margin-bottom: 16px; }
    .h-left {}
    .h-name { font-size: 16px; font-weight: 600; color: {{primaryColor}}; }
    .h-sub { font-size: 9px; color: #888; margin-top: 2px; }
    .h-right { text-align: right; }
    .h-rx { font-size: 10px; font-weight: 600; color: {{primaryColor}}; text-transform: uppercase; letter-spacing: 1px; }
    .h-date { font-size: 9px; color: #888; }

    .row { display: flex; gap: 30px; margin-bottom: 14px; }
    .row-half { flex: 1; }
    .label { font-size: 9px; text-transform: uppercase; color: #999; font-weight: 500; letter-spacing: 0.3px; }
    .value { font-size: 12px; color: #222; margin-top: 1px; }

    .thin-line { border-top: 1px solid #eee; margin: 12px 0; }

    .stitle { font-size: 10px; font-weight: 600; color: {{primaryColor}}; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
    .sbody { font-size: 11px; line-height: 1.6; color: #444; margin-bottom: 14px; }

    .meds { border: 1px solid #eee; border-radius: 4px; padding: 10px 14px; font-size: 11px; white-space: pre-line; line-height: 1.7; margin-bottom: 14px; }
    
    .vitals-inline { font-size: 10px; color: #666; margin-bottom: 12px; }

    .sig-right { display: flex; justify-content: flex-end; margin-top: 40px; }
    .sig-box { text-align: center; }
    .sig-dash { width: 160px; border-bottom: 1px solid #aaa; height: 30px; margin-bottom: 4px; }
    .sig-n { font-size: 12px; font-weight: 600; color: {{primaryColor}}; }
    .sig-d { font-size: 9px; color: #888; }

    .foot { position: absolute; bottom: {{marginBottom}}mm; left: {{marginLeft}}mm; right: {{marginRight}}mm; text-align: center; font-size: 8px; color: #bbb; }
</style>
</head>
<body>
    <div class="watermark">{{watermarkText}}</div>
    <div class="content">
        <div class="header">
            <div class="h-left">
                <div class="h-name">{{hospitalName}}</div>
                <div class="h-sub">{{hospitalAddress}} | {{hospitalPhone}}</div>
            </div>
            <div class="h-right">
                <div class="h-rx" style="{{titleVisibility}}">Prescription</div>
                <div class="h-date">{{date}}</div>
            </div>
        </div>

        <div class="row">
            <div class="row-half"><div class="label">Patient</div><div class="value">{{patientName}}</div></div>
            <div class="row-half"><div class="label">Age / Gender</div><div class="value">{{age}} / {{gender}}</div></div>
            <div class="row-half"><div class="label">ID</div><div class="value">{{patientId}}</div></div>
            <div class="row-half"><div class="label">Rx #</div><div class="value">{{prescriptionId}}</div></div>
        </div>

        <div class="vitals-inline">
            <strong>Vitals:</strong> BP {{bp}} | Temp {{temperature}} | Pulse {{heartRate}} | RR {{respRate}} | SpO2 {{spo2}} | Wt {{weight}}kg
        </div>

        <div class="thin-line"></div>

        <div class="stitle">Complaint</div>
        <div class="sbody">{{complaint}}</div>

        <div class="stitle">Diagnosis ({{prescriptionType}})</div>
        <div class="sbody">{{diagnosis}}</div>

        <div class="stitle">Medications</div>
        <div class="meds">{{medicines}}</div>

        <div class="stitle">Investigations</div>
        <div class="sbody">{{labTests}}</div>

        <div class="stitle">Notes</div>
        <div class="sbody">{{symptoms}}</div>

        <div class="sig-right">
            <div class="sig-box">
                <div class="sig-dash"></div>
                <div class="sig-n">{{doctorName}}</div>
                <div class="sig-d">{{doctorDegrees}}</div>
                <div class="sig-d">{{doctorDesignation}}</div>
            </div>
        </div>

        <div class="foot">{{disclaimer}} | {{date}} {{time}} | {{prescriptionId}}</div>
    </div>
</body>
</html>`;
}


// ============================================
// MAIN RENDER FUNCTION
// ============================================

/**
 * Render a prescription using the hospital's template and dynamic data
 * @param {object} template - PrescriptionTemplate document from DB
 * @param {object} context - { doctor, patient, prescription, assessment }
 * @returns {string} Rendered HTML ready for display/PDF
 */
export function renderPrescription(template, context) {
    const data = buildPlaceholderData({ template, ...context });

    // Handle logo image as an img tag if present
    if (template?.hospitalLogo) {
        data.hospitalLogo = `<img src="${template.hospitalLogo}" class="header-logo" alt="Logo" style="max-height:60px;">`;
    } else {
        data.hospitalLogo = '';
    }

    // If custom HTML template exists, use it
    if (template?.templateType === 'custom' && template?.customHtml) {
        let html = template.customHtml;
        if (template.customCss) {
            html = html.replace('</head>', `<style>${template.customCss}</style></head>`);
        }
        return replacePlaceholders(html, data);
    }

    // Use predefined template
    let templateHtml;
    switch (template?.templateType) {
        case 'modern':
            templateHtml = getModernTemplate();
            break;
        case 'minimal':
            templateHtml = getMinimalTemplate();
            break;
        case 'classic':
        default:
            templateHtml = getClassicTemplate();
            break;
    }

    return replacePlaceholders(templateHtml, data);
}

/**
 * Get template metadata for all predefined templates (for frontend selection)
 */
export function getDefaultTemplateConfigs() {
    return [
        {
            templateType: 'classic',
            templateName: 'Classic',
            description: 'Traditional medical prescription with centered header, serif fonts, and formal layout.',
            preview: 'Centered hospital name, double-rule borders, serif typography, watermark',
        },
        {
            templateType: 'modern',
            templateName: 'Modern',
            description: 'Clean flat design with accent sidebar, card-based layout, and sans-serif typography.',
            preview: 'Left-aligned header, colored sidebar, vitals chips, gradient sections',
        },
        {
            templateType: 'minimal',
            templateName: 'Minimal',
            description: 'Ultra-clean layout with maximum whitespace, thin borders, and compact information.',
            preview: 'Minimal header, thin separators, maximum content space, compact vitals',
        },
    ];
}
