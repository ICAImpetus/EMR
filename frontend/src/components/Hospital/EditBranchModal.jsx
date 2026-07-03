import React, { useState } from "react";
import { 
  X, 
  MapPin, 
  Phone, 
  Mail, 
  User, 
  Hash, 
  CheckCircle2,
  ShieldCheck,
  FileText
} from "lucide-react";
import { superAdminApi } from "../../api/apiService";
import { toast } from "react-toastify";
import { IndianStatesWithDistricts } from "../global/State";
import ValidationErrorDialog from "../Common/ValidationErrorDialog";
import "./Dept&Doc/AddDoctorModal.css";
  
export default function EditBranchModal({ isOpen, onClose, initialData, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    branchName: "",
    location: "",
    state: "",
    city: "",
    BranchCode: "",
    contactPerson: "",
    email: "",
    phone: ""
  });

  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  React.useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        branchName: initialData.branchName || "",
        location: initialData.location || "",
        state: initialData.state || "",
        city: initialData.city || "",
        BranchCode: initialData.BranchCode || "",
        contactPerson: initialData.contactPerson || "",
        email: initialData.email || "",
        phone: initialData.phone || ""
      });
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.branchName) newErrors["Branch Name"] = "is required";
    if (!formData.location) newErrors["Location"] = "is required";
    if (!formData.city) newErrors["City"] = "is required";
    if (!formData.state) newErrors["State"] = "is required";
    if (!formData.BranchCode) newErrors["Branch Code"] = "is required";
    if (!formData.email) newErrors["Email Address"] = "is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors["Email Address"] = "is invalid format";
    if (!formData.phone) newErrors["Contact Number"] = "is required";
    else if (!/^\d{10}$/.test(formData.phone)) newErrors["Contact Number"] = "must be 10 digits";
    
    if (Object.keys(newErrors).length > 0) {
      setValidationErrors(newErrors);
      setShowErrorDialog(true);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await superAdminApi.updateBranch(initialData._id, formData);
      if (response.status === 200 || response.status === 201) {
        toast.success("Branch updated successfully!");
        onSuccess();
        onClose();
      }
    } catch (error) {
      console.error("Error updating branch:", error);
      toast.error(error.response?.data?.message || "Failed to update branch");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-container">
        <div className="modal-header">
          <div className="header-title-wrapper">
            <div className="icon-badge branch-bg">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2>Edit Branch</h2>
              <p>Update the information for this branch location</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-scroll-area">
            <div className="form-section">
              <div className="section-title">
                <FileText size={18} />
                <h3>Branch Information</h3>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Branch Name <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <ShieldCheck className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="branchName" 
                      value={formData.branchName} 
                      onChange={handleChange} 
                      placeholder="e.g. North Side Branch"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Branch Code <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <Hash className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="BranchCode" 
                      value={formData.BranchCode} 
                      onChange={handleChange} 
                      placeholder="e.g. BR-001"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Location <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <MapPin className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="location" 
                      value={formData.location} 
                      onChange={handleChange} 
                      placeholder="Area / Street Name"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>State <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <select 
                      name="state" 
                      value={formData.state} 
                      onChange={(e) => {
                        setFormData(prev => ({ ...prev, state: e.target.value, city: "" }));
                      }}
                      className="form-select-custom"
                    >
                      <option value="">Select State</option>
                      {Object.keys(IndianStatesWithDistricts).map(state => (
                        <option key={state} value={state}>{state}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>City <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <select 
                      name="city" 
                      value={formData.city} 
                      onChange={handleChange}
                      disabled={!formData.state}
                      className="form-select-custom"
                    >
                      <option value="">Select City</option>
                      {formData.state && IndianStatesWithDistricts[formData.state]?.map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Contact Person</label>
                  <div className="input-wrapper">
                    <User className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="contactPerson" 
                      value={formData.contactPerson} 
                      onChange={handleChange} 
                      placeholder="Manager Name"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Email Address <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <Mail className="input-icon" size={18} />
                    <input 
                      type="email" 
                      name="email" 
                      value={formData.email} 
                      onChange={handleChange} 
                      placeholder="branch@hospital.com"
                      className={validationErrors["Email Address"] ? "error" : ""}
                    />
                  </div>
                  {validationErrors["Email Address"] && <span className="error-text">{validationErrors["Email Address"]}</span>}
                </div>

                <div className="form-group">
                  <label>Contact Number <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <div className="phone-input-combined" style={{ display: 'flex', width: '100%', gap: '8px', position: 'relative' }}>
                      <span className="country-code-fixed" style={{ 
                        background: '#f1f5f9', 
                        padding: '0 12px', 
                        borderRadius: '8px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        border: '1px solid #e2e8f0',
                        fontWeight: '600',
                        color: '#64748b'
                      }}>+91</span>
                      <Phone className="input-icon" size={18} style={{ left: '60px', top: '50%', transform: 'translateY(-50%)', position: 'absolute' }} />
                      <input 
                        type="text" 
                        name="phone" 
                        value={formData.phone} 
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setFormData(prev => ({ ...prev, phone: value }));
                        }} 
                        placeholder="10-digit number"
                        style={{ flex: 1, paddingLeft: '35px' }}
                        className={validationErrors["Contact Number"] ? "error" : ""}
                      />
                    </div>
                  </div>
                  {validationErrors["Contact Number"] && <span className="error-text">{validationErrors["Contact Number"]}</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="cancel-btn" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Updating...
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  Update Branch
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      <ValidationErrorDialog 
        isOpen={showErrorDialog} 
        onClose={() => setShowErrorDialog(false)} 
        errors={validationErrors}
      />
    </div>
  );
}
