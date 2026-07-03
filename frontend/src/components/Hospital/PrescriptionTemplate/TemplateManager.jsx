import React, { useState, useEffect, useRef, useCallback } from 'react';
import './TemplateManager.css';
import { prescriptionTemplateApi } from '../../../api/apiService';
import { useApi } from '../../../api/useApi';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFileAlt, faSave, faEye, faUpload, faSpinner, faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';

const FONT_OPTIONS = [
    { label: 'Georgia (Classic)', value: 'Georgia, serif' },
    { label: 'Times New Roman', value: "'Times New Roman', serif" },
    { label: 'Helvetica / Arial', value: "'Helvetica Neue', Arial, sans-serif" },
    { label: 'Segoe UI', value: "'Segoe UI', sans-serif" },
    { label: 'Roboto', value: "'Roboto', sans-serif" },
    { label: 'Inter', value: "'Inter', sans-serif" },
];

// use this as a reference to create new template
const TEMPLATE_ICONS = { classic: '📜', modern: '🎨', minimal: '✨' };
const TemplateManager = () => {
    const navigate = useNavigate();
    const role = localStorage.getItem('role');

    // Get hospitalId: Priority to Query Params (contextual jump) then Profile (logged in admin)
    const params = new URLSearchParams(window.location.search);
    let hospitalId = params.get('hospitalId');
    if (!hospitalId) {
        try {
            const profile = JSON.parse(localStorage.getItem('profile') || '{}');
            hospitalId = profile.hospitalId || null;
        } catch { }
    }
    const [template, setTemplate] = useState({
        templateType: 'classic',
        templateName: 'Default Template',
        hospitalName: '',
        hospitalAddress: '',
        hospitalPhone: '',
        hospitalEmail: '',
        hospitalWebsite: '',
        tagline: '',
        disclaimer: 'This is a computer-generated prescription. Valid only with doctor\'s signature and hospital stamp.',
        watermarkText: '',
        watermarkOpacity: 0.06,
        primaryColor: '#1a5276',
        secondaryColor: '#2c3e50',
        accentColor: '#3498db',
        fontFamily: 'Georgia, serif',
        fontSize: 12,
        margins: { top: 20, right: 15, bottom: 20, left: 15 },
        hospitalLogo: '',
        signatureImg: '',
        backgroundImg: '',
    });
    const [defaultTemplates, setDefaultTemplates] = useState([]);
    const [previewHtml, setPreviewHtml] = useState('');
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [saving, setSaving] = useState(false);
    const [statusMsg, setStatusMsg] = useState(null);
    const [existing, setExisting] = useState(false);
    const [logoFile, setLogoFile] = useState(null);
    const [signatureFile, setSignatureFile] = useState(null);
    const [backgroundFile, setBackgroundFile] = useState(null);
    const iframeRef = useRef(null);
    const previewTimer = useRef(null);

    const { request: fetchTemplate, loading: loadingTemplate } = useApi(prescriptionTemplateApi.getTemplate);
    const { request: fetchDefaults } = useApi(prescriptionTemplateApi.getDefaultTemplates);

    // Load existing template and defaults on mount
    useEffect(() => {
        loadData();
    }, [hospitalId]);

    const loadData = async () => {
        try {
            const [templateRes, defaultsRes] = await Promise.all([
                hospitalId ? fetchTemplate(hospitalId) : null,
                fetchDefaults(),
            ]);

            if (defaultsRes?.data) {
                setDefaultTemplates(defaultsRes.data);
            }

            if (templateRes?.data) {
                setTemplate(prev => ({ ...prev, ...templateRes.data }));
                setExisting(true);
            } else if (templateRes?.defaults) {
                setTemplate(prev => ({ ...prev, ...templateRes.defaults }));
            }
        } catch (err) {
            console.error("Load template error:", err);
        }
    };

    // Auto-preview with debounce
    useEffect(() => {
        if (previewTimer.current) clearTimeout(previewTimer.current);
        previewTimer.current = setTimeout(() => {
            loadPreview();
        }, 800);
        return () => clearTimeout(previewTimer.current);
    }, [template.templateType, template.hospitalName, template.primaryColor, template.secondaryColor, template.accentColor, template.fontFamily, template.fontSize, template.tagline, template.hospitalAddress, template.hospitalPhone, template.hospitalEmail, template.watermarkText, template.watermarkOpacity, template.disclaimer, template.backgroundImg]);

    const loadPreview = async () => {
        setLoadingPreview(true);
        try {
            const res = await prescriptionTemplateApi.previewTemplate(template);
            if (res?.data?.data) {
                setPreviewHtml(res.data.data);
            }
        } catch (err) {
            console.error("Preview error:", err);
        } finally {
            setLoadingPreview(false);
        }
    };

    // Write HTML to iframe
    useEffect(() => {
        if (previewHtml && iframeRef.current) {
            const doc = iframeRef.current.contentDocument;
            if (doc) {
                doc.open();
                doc.write(previewHtml);
                doc.close();
            }
        }
    }, [previewHtml]);

    const handleChange = (field, value) => {
        setTemplate(prev => ({ ...prev, [field]: value }));
    };

    const handleMarginChange = (side, value) => {
        setTemplate(prev => ({
            ...prev,
            margins: { ...prev.margins, [side]: Number(value) || 0 }
        }));
    };

    const handleSelectTemplate = (type) => {
        setTemplate(prev => ({ ...prev, templateType: type }));
    };

    const handleSave = async () => {
        if (!hospitalId) {
            setStatusMsg({ type: 'error', text: 'Hospital ID not found. Please select a hospital first.' });
            return;
        }
        setSaving(true);
        setStatusMsg(null);
        try {
            // Upload files first if any
            let updatedTemplate = { ...template };
            if (logoFile || signatureFile || backgroundFile) {
                const formData = new FormData();
                if (logoFile) formData.append('logo', logoFile);
                if (signatureFile) formData.append('signature', signatureFile);
                if (backgroundFile) formData.append('background', backgroundFile);

                const uploadRes = await prescriptionTemplateApi.uploadAssets(hospitalId, formData);
                if (uploadRes?.data?.data) {
                    const data = uploadRes.data.data;
                    updatedTemplate = {
                        ...updatedTemplate,
                        hospitalLogo: data.hospitalLogo || updatedTemplate.hospitalLogo,
                        signatureImg: data.signatureImg || updatedTemplate.signatureImg,
                        backgroundImg: data.backgroundImg || updatedTemplate.backgroundImg
                    };
                }
            }

            const saveRes = await prescriptionTemplateApi.saveTemplate(hospitalId, updatedTemplate);
            if (saveRes?.data?.data) {
                setTemplate(saveRes.data.data);
            }
            setStatusMsg({ type: 'success', text: 'Template saved successfully!' });
            setExisting(true);
            setLogoFile(null);
            setSignatureFile(null);
            setBackgroundFile(null);
        } catch (err) {
            console.error("Save error:", err);
            setStatusMsg({ type: 'error', text: err?.response?.data?.message || 'Failed to save template' });
        } finally {
            setSaving(false);
        }
    };

    const handleLogoSelect = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setLogoFile(file);
            const reader = new FileReader();
            reader.onload = (ev) => handleChange('hospitalLogo', ev.target.result);
            reader.readAsDataURL(file);
        }
    };

    const handleSignatureSelect = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setSignatureFile(file);
            const reader = new FileReader();
            reader.onload = (ev) => handleChange('signatureImg', ev.target.result);
            reader.readAsDataURL(file);
        }
    };

    const handleBackgroundSelect = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setBackgroundFile(file);
            const reader = new FileReader();
            reader.onload = (ev) => handleChange('backgroundImg', ev.target.result);
            reader.readAsDataURL(file);
        }
    };

    if (!hospitalId) {
        return (
            <div className="template-manager">
                <div className="no-template-state">
                    <div className="state-icon">🏥</div>
                    <h3>No Hospital Selected</h3>
                    <p>Please navigate from a hospital page to configure its prescription template.</p>
                    <button
                        className="btn btn-primary"
                        style={{ marginTop: '20px' }}
                        onClick={() => {
                            let path = '/';
                            if (role === 'superadmin') path = '/super-admin/super-admin-hospitals';
                            else if (role === 'admin') path = '/admin/hospitals';
                            else if (role === 'medicalDirector') path = '/md/hospitals';
                            navigate(path);
                        }}
                    >
                        Go to Hospitals
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="template-manager">
            {/* Page Header */}
            <div className="page-header">
                <div>
                    <div className="page-title">
                        <div className="title-icon">
                            <FontAwesomeIcon icon={faFileAlt} />
                        </div>
                        Prescription Template
                    </div>
                    <div className="page-subtitle">
                        Customize your hospital's prescription layout and branding
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <div className="file-upload-wrapper">
                        <label className="btn btn-outline btn-sm" style={{ margin: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#e2e8f0' }}>
                            <FontAwesomeIcon icon={faUpload} />
                            Upload Template Layout
                            <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={handleBackgroundSelect} />
                        </label>
                    </div>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        <FontAwesomeIcon icon={saving ? faSpinner : faSave} spin={saving} />
                        {saving ? 'Saving...' : 'Save Template'}
                    </button>
                </div>

            </div>

            {/* Editor + Preview Layout */}
            <div className="editor-layout">
                {/* Settings Panel */}
                <div className="settings-panel">
                    <div className="panel-header">
                        <div className="panel-title">Template Settings</div>
                        <div className="panel-subtitle">Configure branding and styling</div>
                    </div>

                    {/* Status Message (Contextual) */}
                    {statusMsg && (
                        <div className={`status-msg ${statusMsg.type}`} style={{ margin: '10px 20px 0' }}>
                            <FontAwesomeIcon icon={statusMsg.type === 'success' ? faCheck : faTimes} />
                            {statusMsg.text}
                        </div>
                    )}

                    <div className="settings-body">
                        {/* Template Selection moved inside settings for better full-screen usage */}
                        <div className="template-selection">
                            <h3>Template Style</h3>
                            <div className="template-cards">
                                {['classic', 'modern', 'minimal'].map(type => {
                                    const config = defaultTemplates.find(d => d.templateType === type);
                                    return (
                                        <div
                                            key={type}
                                            className={`template-card ${template.templateType === type ? 'active' : ''}`}
                                            onClick={() => handleSelectTemplate(type)}
                                        >
                                            <div className="card-icon">
                                                {TEMPLATE_ICONS[type]}
                                            </div>
                                            <div className="card-title">{config?.templateName || type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        {/* Hospital Branding */}
                        <div className="form-section-title">Hospital Branding</div>

                        <div className="form-group">
                            <label>Hospital Name</label>
                            <input type="text" value={template.hospitalName || ''} onChange={e => handleChange('hospitalName', e.target.value)} placeholder="e.g. Apollo Hospitals" />
                        </div>

                        <div className="form-group">
                            <label>Address</label>
                            <input type="text" value={template.hospitalAddress || ''} onChange={e => handleChange('hospitalAddress', e.target.value)} placeholder="Full address" />
                        </div>

                        <div className="form-group">
                            <label>Phone</label>
                            <input type="text" value={template.hospitalPhone || ''} onChange={e => handleChange('hospitalPhone', e.target.value)} placeholder="+91 9876543210" />
                        </div>

                        <div className="form-group">
                            <label>Email</label>
                            <input type="email" value={template.hospitalEmail || ''} onChange={e => handleChange('hospitalEmail', e.target.value)} placeholder="info@hospital.com" />
                        </div>

                        <div className="form-group">
                            <label>Tagline</label>
                            <input type="text" value={template.tagline || ''} onChange={e => handleChange('tagline', e.target.value)} placeholder="Excellence in Healthcare" />
                        </div>

                        <div className="form-group">
                            <label>Hospital Logo</label>
                            <div className="file-upload-area">
                                <input type="file" accept="image/*" onChange={handleLogoSelect} />
                                <div className="upload-icon"><FontAwesomeIcon icon={faUpload} /></div>
                                <div className="upload-text">{logoFile ? logoFile.name : 'Click to upload logo'}</div>
                                {template.hospitalLogo && (
                                    <img src={template.hospitalLogo.startsWith('data:') ? template.hospitalLogo : `${import.meta.env.VITE_BACKEND_URL}/${template.hospitalLogo}`} alt="Logo" className="upload-preview" />
                                )}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Doctor Signature</label>
                            <div className="file-upload-area">
                                <input type="file" accept="image/*" onChange={handleSignatureSelect} />
                                <div className="upload-icon"><FontAwesomeIcon icon={faUpload} /></div>
                                <div className="upload-text">{signatureFile ? signatureFile.name : 'Click to upload signature'}</div>
                                {template.signatureImg && (
                                    <img src={template.signatureImg.startsWith('data:') ? template.signatureImg : `${import.meta.env.VITE_BACKEND_URL}/${template.signatureImg}`} alt="Signature" className="upload-preview" />
                                )}
                            </div>
                        </div>

                        {/* Styling */}
                        <div className="form-section-title">Colors & Fonts</div>

                        <div className="color-row">
                            <div className="color-group">
                                <label>Primary</label>
                                <div className="color-input-wrap">
                                    <input type="color" value={template.primaryColor || '#1a5276'} onChange={e => handleChange('primaryColor', e.target.value)} />
                                    <input type="text" value={template.primaryColor || ''} onChange={e => handleChange('primaryColor', e.target.value)} />
                                </div>
                            </div>
                            <div className="color-group">
                                <label>Secondary</label>
                                <div className="color-input-wrap">
                                    <input type="color" value={template.secondaryColor || '#2c3e50'} onChange={e => handleChange('secondaryColor', e.target.value)} />
                                    <input type="text" value={template.secondaryColor || ''} onChange={e => handleChange('secondaryColor', e.target.value)} />
                                </div>
                            </div>
                            <div className="color-group">
                                <label>Accent</label>
                                <div className="color-input-wrap">
                                    <input type="color" value={template.accentColor || '#3498db'} onChange={e => handleChange('accentColor', e.target.value)} />
                                    <input type="text" value={template.accentColor || ''} onChange={e => handleChange('accentColor', e.target.value)} />
                                </div>
                            </div>
                        </div>

                        <div className="form-group" style={{ marginTop: '14px' }}>
                            <label>Font Family</label>
                            <select value={template.fontFamily || ''} onChange={e => handleChange('fontFamily', e.target.value)}>
                                {FONT_OPTIONS.map(f => (
                                    <option key={f.value} value={f.value}>{f.label}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Base Font Size (px)</label>
                            <input type="number" min="8" max="18" value={template.fontSize || 12} onChange={e => handleChange('fontSize', Number(e.target.value))} />
                        </div>

                        {/* Watermark */}
                        <div className="form-section-title">Watermark</div>
                        <div className="form-group">
                            <label>Watermark Text</label>
                            <input type="text" value={template.watermarkText || ''} onChange={e => handleChange('watermarkText', e.target.value)} placeholder="Hospital name as watermark" />
                        </div>
                        <div className="form-group">
                            <label>Opacity (0.01 - 0.2)</label>
                            <input type="number" min="0.01" max="0.2" step="0.01" value={template.watermarkOpacity || 0.06} onChange={e => handleChange('watermarkOpacity', Number(e.target.value))} />
                        </div>

                        {/* Margins */}
                        <div className="form-section-title">Page Margins (mm)</div>
                        <div className="margin-grid">
                            {['top', 'right', 'bottom', 'left'].map(side => (
                                <div className="form-group" key={side}>
                                    <label style={{ textTransform: 'capitalize' }}>{side}</label>
                                    <input type="number" min="0" max="50" value={template.margins?.[side] || 0} onChange={e => handleMarginChange(side, e.target.value)} />
                                </div>
                            ))}
                        </div>

                        {/* Footer */}
                        <div className="form-section-title">Footer</div>
                        <div className="form-group">
                            <label>Disclaimer Text</label>
                            <textarea rows={3} value={template.disclaimer || ''} onChange={e => handleChange('disclaimer', e.target.value)} />
                        </div>
                    </div>
                </div>

                {/* Preview Panel */}
                <div className="preview-panel">
                    <div className="preview-header">
                        <h3>
                            <span className="preview-dot"></span>
                            Live Preview
                        </h3>
                        <div className="preview-actions">
                            <button className="btn btn-outline btn-sm" onClick={loadPreview} disabled={loadingPreview}>
                                <FontAwesomeIcon icon={loadingPreview ? faSpinner : faEye} spin={loadingPreview} />
                                {loadingPreview ? 'Loading...' : 'Refresh'}
                            </button>
                        </div>
                    </div>
                    <div className="preview-body">
                        {loadingPreview && !previewHtml ? (
                            <div className="preview-loading">
                                <div className="spinner"></div>
                                Generating preview...
                            </div>
                        ) : previewHtml ? (
                            <div className="preview-iframe-wrap">
                                <iframe ref={iframeRef} title="Template Preview" sandbox="allow-same-origin" />
                            </div>
                        ) : (
                            <div className="preview-loading">
                                <div style={{ fontSize: '36px' }}>📄</div>
                                Click "Refresh Preview" to generate a live preview
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TemplateManager;
