import React, { useState } from 'react';
import {
  X,
  User,
  Mail,
  Lock,
  Phone,
  Briefcase,
  CheckCircle2,
  Clock,
  GraduationCap
} from 'lucide-react';
import { superAdminApi } from '../../../api/apiService';
import { toast } from 'react-toastify';
import './AddDoctorModal.css';

const AddPAModal = ({ isOpen, onClose, onSuccess, hospitalId, branchId, initialDoctorId = null, preSelectedDoctorName = "" }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    contact: '',
    doctorId: initialDoctorId || '',
    shiftTiming: '',
    experience: '',
    qualification: '',
    whatsappNumber: '',
    sameAsContact: false
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!formData.name) newErrors["Full Name"] = "is required";
    if (!formData.email) newErrors["Email ID"] = "is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors["Email ID"] = "is invalid format";
    if (!formData.password) newErrors["Password"] = "is required";
    if (!formData.contact) newErrors["Contact Number"] = "is required";
    else if (!/^\d{10}$/.test(formData.contact)) newErrors["Contact Number"] = "must be 10 digits";
    if (formData.sameAsContact && !formData.contact) newErrors["WhatsApp Number"] = "contact number is required for sync";
    else if (!formData.sameAsContact && formData.whatsappNumber && !/^\d{10}$/.test(formData.whatsappNumber)) newErrors["WhatsApp Number"] = "must be 10 digits";

    if (Object.keys(newErrors).length > 0) {
      const errorMessages = Object.entries(newErrors).map(([field, message]) => `${field} ${message}`).join(', ');
      toast.error(`Please fill all required fields correctly: ${errorMessages}`);
      // Note: AddPAModal currently doesn't use ValidationErrorDialog, but I'll add it if it's imported or just use toast for now as per current pattern.
      // Wait, let me check if I should add ValidationErrorDialog import.
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        shiftTiming: formData.shiftTiming || "General Shift",
        hospital: hospitalId,
        branch: branchId
      };

      const res = await superAdminApi.createPA(payload);
      if (res.status === 201) {
        toast.success('Personal Assistant created successfully');
        onSuccess && onSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Error adding PA:', error);
      toast.error(error.response?.data?.message || 'Failed to add PA');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-container doctor-modal">
        <div className="modal-header">
          <div className="header-title">
            <div className="icon-badge">
              <User size={24} />
            </div>
            <div>
              <h2>Add Personal Assistant</h2>
              <p>Create a PA account and assign them to a doctor.</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form scrollable-form">
          <div className="form-section">
            <h3><User size={18} /> Basic Information</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="John Doe"
                />
              </div>
              <div className="form-group">
                <label>Email ID *</label>
                <div className="input-with-icon">
                  <Mail size={18} />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="pa@example.com"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Password *</label>
                <div className="input-with-icon">
                  <Lock size={18} />
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Contact Number *</label>
                <div className="phone-input" style={{ display: 'flex', gap: '8px', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
                  <span className="country-code" style={{ fontWeight: '600', color: '#64748b' }}>+91</span>
                  <input
                    type="tel"
                    name="contact"
                    value={formData.contact}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setFormData(prev => ({
                        ...prev,
                        contact: value,
                        whatsappNumber: prev.sameAsContact ? value : prev.whatsappNumber
                      }));
                    }}
                    placeholder="9876543210"
                    style={{ border: 'none', outline: 'none', width: '100%' }}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label>WhatsApp Number</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer', color: 'var(--primary-color)' }}>
                    <input
                      type="checkbox"
                      checked={formData.sameAsContact}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData(prev => ({
                          ...prev,
                          sameAsContact: checked,
                          whatsappNumber: checked ? prev.contact : prev.whatsappNumber
                        }));
                      }}
                    />
                    Same as Contact
                  </label>
                </div>
                <div className="phone-input" style={{ display: 'flex', gap: '8px', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px', background: formData.sameAsContact ? '#f8fafc' : 'white' }}>
                  <span className="country-code" style={{ fontWeight: '600', color: '#64748b' }}>+91</span>
                  <input
                    type="tel"
                    name="whatsappNumber"
                    value={formData.sameAsContact ? formData.contact : formData.whatsappNumber}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setFormData(prev => ({ ...prev, whatsappNumber: value }));
                    }}
                    placeholder="9876543210"
                    disabled={formData.sameAsContact}
                    style={{ border: 'none', outline: 'none', width: '100%', background: 'transparent' }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3><Briefcase size={18} /> Assignment & Extra Info</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Assigned Doctor</label>
                <div className="active-selection-label">
                  {preSelectedDoctorName ? `Assigning to: ${preSelectedDoctorName}` : 'Doctor from current branch'}
                </div>
              </div>
              <div className="form-group">
                <label>Shift Timing *</label>
                <div className="input-with-icon">
                  <Clock size={18} />
                  <input
                    type="text"
                    name="shiftTiming"
                    value={formData.shiftTiming}
                    onChange={handleChange}
                    placeholder="e.g. 9 AM - 5 PM"
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Experience</label>
                <div className="input-with-icon">
                  <Briefcase size={18} />
                  <input
                    type="text"
                    name="experience"
                    value={formData.experience}
                    onChange={handleChange}
                    placeholder="e.g. 2 years"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Qualification</label>
                <div className="input-with-icon">
                  <GraduationCap size={18} />
                  <input
                    type="text"
                    name="qualification"
                    value={formData.qualification}
                    onChange={handleChange}
                    placeholder="e.g. B.Sc Nursing"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="cancel-pill" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="submit-pill" disabled={loading}>
              {loading ? <div className="spinner-small"></div> : 'Create PA Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPAModal;
