import React, { useState } from "react";
import { 
  X, 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  User, 
  Hash, 
  Type, 
  Upload,
  Plus, 
  Trash2, 
  ShieldCheck,
  ChevronRight,
  FileText,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon
} from "lucide-react";
import { superAdminApi } from "../../api/apiService";
import { toast } from "react-toastify";
import ValidationErrorDialog from "../Common/ValidationErrorDialog";
import { IndianStatesWithDistricts } from "../global/State";

export default function EditHospitalModal({ isOpen, onClose, onSuccess, initialData }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    state: "",
    city: "",
    address: "",
    hospitalLogo: "",
    hospitalCode: "",
    contactPerson: "",
    contactNumber: "",
    email: "",
    headerName: "",
    disclaimer: "",
    tagline1: "",
    tagline2: "",
    watermarkText: "",
    headerEmail: "",
    headerPhone: "",
    headerAddress: "",
  });

  const [branches, setBranches] = useState([]); // List of branches to be added
  const [watermarkImg, setWatermarkImg] = useState(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  const resetForm = () => {
    setFormData({
      name: "",
      state: "",
      city: "",
      address: "",
      hospitalLogo: "",
      hospitalCode: "",
      contactPerson: "",
      contactNumber: "",
      email: "",
      headerName: "",
      disclaimer: "",
      tagline1: "",
      tagline2: "",
      watermarkText: "",
      headerEmail: "",
      headerPhone: "",
      headerAddress: "",
    });
    setBranches([]);
    setWatermarkImg(null);
    setValidationErrors({});
  };

  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      if (initialData) {
        setFormData({
          name: initialData.name || "",
          state: initialData.state || "",
          city: initialData.city || "",
          address: initialData.address || "",
          hospitalLogo: initialData.hospitalLogo || "",
          hospitalCode: initialData.hospitalCode || "",
          contactPerson: initialData.contactPerson || "",
          contactNumber: initialData.contactNumber || "",
          email: initialData.email || "",
          headerName: initialData.customLetterPad?.headerName || "",
          disclaimer: initialData.customLetterPad?.disclaimer || "",
          tagline1: initialData.customLetterPad?.tagline1 || "",
          tagline2: initialData.customLetterPad?.tagline2 || "",
          watermarkText: initialData.customLetterPad?.watermarkText || "",
          headerEmail: initialData.customLetterPad?.headerEmail || "",
          headerPhone: initialData.customLetterPad?.headerPhone || "",
          headerAddress: initialData.customLetterPad?.headerAddress || "",
        });
        setBranches(initialData.branches || []);
      } else {
        resetForm();
      }
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name) newErrors["Hospital Name"] = "is required";
    if (!formData.hospitalCode) newErrors["Hospital Code"] = "is required";
    if (!formData.email) newErrors["Email Address"] = "is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors["Email Address"] = "is invalid format";
    if (!formData.contactNumber) newErrors["Contact Number"] = "is required";
    else if (!/^\d{10}$/.test(formData.contactNumber)) newErrors["Contact Number"] = "must be 10 digits";
    if (!formData.state) newErrors["State"] = "is required";
    if (!formData.city) newErrors["City"] = "is required";

    // Validate branches if any
    branches.forEach((branch, index) => {
      if (!branch.branchName) newErrors[`Branch ${index + 1}: Name`] = "is required";
      if (!branch.city) newErrors[`Branch ${index + 1}: City`] = "is required";
      if (!branch.state) newErrors[`Branch ${index + 1}: State`] = "is required";
      if (!branch.email) newErrors[`Branch ${index + 1}: Email`] = "is required";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(branch.email)) newErrors[`Branch ${index + 1}: Email`] = "is invalid";
      if (!branch.phone) newErrors[`Branch ${index + 1}: Contact`] = "is required";
      else if (!/^\d{10}$/.test(branch.phone)) newErrors[`Branch ${index + 1}: Contact`] = "must be 10 digits";
    });
    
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
      const payload = {};
      
      // Separate basic fields from customLetterPad fields
      const letterPadFields = [
        "headerName", "disclaimer", "tagline1", "tagline2", 
        "watermarkText", "headerEmail", "headerPhone", "headerAddress"
      ];

      Object.keys(formData).forEach(key => {
        if (!letterPadFields.includes(key)) {
          payload[key] = formData[key];
        }
      });

      // Construct and append customLetterPad object
      const customLetterPad = {};
      letterPadFields.forEach(field => {
        customLetterPad[field] = formData[field];
      });
      
      payload.customLetterPad = customLetterPad;

      if (branches.length > 0) {
        payload.branches = branches;
      }

      const response = await superAdminApi.updateHospital(initialData._id, payload);
      if (response.status === 200 || response.status === 201) {
        toast.success("Hospital updated successfully!");
        onSuccess(response.data);
        onClose();
      }
    } catch (error) {
      console.error("Error updating hospital:", error);
      toast.error(error.response?.data?.message || "Failed to update hospital");
    } finally {
      setLoading(false);
    }
  };

  const addBranch = () => {
    setBranches([...branches, {
      branchName: "",
      location: "",
      state: "",
      city: "",
      BranchCode: "",
      contactPerson: "",
      email: "",
      phone: ""
    }]);
  };

  const removeBranch = (index) => {
    setBranches(branches.filter((_, i) => i !== index));
  };

  const handleBranchChange = (index, e) => {
    const { name, value } = e.target;
    const updatedBranches = [...branches];
    updatedBranches[index][name] = value;
    setBranches(updatedBranches);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-container">
        <div className="modal-header">
          <div className="header-title-wrapper">
            <div className="icon-badge">
              <Building2 size={24} />
            </div>
            <div>
              <h2>Edit Hospital</h2>
              <p>Update hospital details and configurations</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-scroll-area">
            {/* Section: Basic Information */}
            <div className="form-section">
              <div className="section-title">
                <FileText size={18} />
                <h3>Basic Information</h3>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Hospital Name <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <Building2 className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="name" 
                      value={formData.name} 
                      onChange={handleChange} 
                      placeholder="e.g. City General Hospital"
                    />
                  </div>
                  {validationErrors.name && <span className="error-text">{validationErrors.name}</span>}
                </div>

                <div className="form-group">
                  <label>Hospital Code <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <Hash className="input-icon" size={18} />
                    <input 
                      type="text" 
                      name="hospitalCode" 
                      value={formData.hospitalCode} 
                      onChange={handleChange} 
                      placeholder="e.g. HOSP001"
                    />
                  </div>
                  {validationErrors.hospitalCode && <span className="error-text">{validationErrors.hospitalCode}</span>}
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
                      placeholder="John Doe"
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
                      placeholder="hospital@example.com"
                    />
                  </div>
                  {validationErrors.email && <span className="error-text">{validationErrors.email}</span>}
                </div>

                <div className="form-group full-width">
                  <label>Contact Number <span className="required">*</span></label>
                  <div className="input-wrapper">
                    <Phone className="input-icon" size={18} />
                    <div className="phone-input-combined" style={{ display: 'flex', width: '100%', gap: '8px' }}>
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
                      <input 
                        type="text" 
                        name="contactNumber" 
                        value={formData.contactNumber} 
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setFormData(prev => ({ ...prev, contactNumber: value }));
                        }} 
                        placeholder="10-digit number"
                        style={{ flex: 1 }}
                      />
                    </div>
                  </div>
                  {validationErrors["Contact Number"] && <span className="error-text">{validationErrors["Contact Number"]}</span>}
                </div>
              </div>
            </div>

            {/* Section: Location */}
            <div className="form-section">
              <div className="section-title">
                <MapPin size={18} />
                <h3>Location Details</h3>
              </div>
              <div className="form-grid">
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
                <div className="form-group full-width">
                  <label>Full Address</label>
                  <div className="input-wrapper">
                    <textarea 
                      name="address" 
                      value={formData.address} 
                      onChange={handleChange} 
                      placeholder="Street address, building number, etc."
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section: Custom Letter Pad (Branding) */}
            <div className="form-section">
              <div className="section-title">
                < ImageIcon size={18} />
                <h3>Custom Letter Pad & Branding</h3>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Header Name</label>
                  <input type="text" name="headerName" value={formData.headerName} onChange={handleChange} placeholder="Name on Letterhead" />
                </div>
                <div className="form-group">
                  <label>Tagline 1</label>
                  <input type="text" name="tagline1" value={formData.tagline1} onChange={handleChange} placeholder="First tagline" />
                </div>
                <div className="form-group">
                  <label>Tagline 2</label>
                  <input type="text" name="tagline2" value={formData.tagline2} onChange={handleChange} placeholder="Second tagline" />
                </div>
                <div className="form-group">
                  <label>Header Email</label>
                  <input type="text" name="headerEmail" value={formData.headerEmail} onChange={handleChange} placeholder="Email on Header" />
                </div>
                <div className="form-group">
                  <label>Header Phone</label>
                  <input type="text" name="headerPhone" value={formData.headerPhone} onChange={handleChange} placeholder="Phone on Header" />
                </div>
                <div className="form-group">
                  <label>Header Address</label>
                  <input type="text" name="headerAddress" value={formData.headerAddress} onChange={handleChange} placeholder="Address on Header" />
                </div>
                <div className="form-group full-width">
                  <label>Disclaimer</label>
                  <textarea name="disclaimer" value={formData.disclaimer} onChange={handleChange} placeholder="Medical disclaimer..." />
                </div>
                <div className="form-group">
                  <label>Watermark Text</label>
                  <input type="text" name="watermarkText" value={formData.watermarkText} onChange={handleChange} placeholder="Watermark text" />
                </div>
                
                <div className="form-group">
                  <label>Watermark Image</label>
                  <div className="file-upload-wrapper">
                    <input 
                      type="file" 
                      id="watermarkImg" 
                      className="file-input" 
                      onChange={(e) => setWatermarkImg(e.target.files[0])}
                      accept="image/*"
                    />
                    <label htmlFor="watermarkImg" className="file-label">
                      <Upload size={20} />
                      <span>{watermarkImg ? watermarkImg.name : "Choose Watermark Image"}</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Section: Manage Branches */}
            <div className="form-section">
              <div className="section-title">
                <ShieldCheck size={18} />
                <h3>Manage Branches (Optional)</h3>
                <button type="button" className="add-item-btn" onClick={addBranch}>
                  <Plus size={16} />
                  Add Branch
                </button>
              </div>
              
              <div className="branches-list">
                {branches.map((branch, index) => (
                  <div key={index} className="branch-entry">
                    <div className="branch-entry-header">
                      <h4>Branch #{index + 1}</h4>
                      <button type="button" className="remove-item-btn" onClick={() => removeBranch(index)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label>Branch Name <span className="required">*</span></label>
                        <input 
                          type="text" 
                          name="branchName" 
                          value={branch.branchName} 
                          onChange={(e) => handleBranchChange(index, e)} 
                          placeholder="North Branch"
                        />
                      </div>
                      <div className="form-group">
                        <label>Branch Code <span className="required">*</span></label>
                        <input 
                          type="text" 
                          name="BranchCode" 
                          value={branch.BranchCode} 
                          onChange={(e) => handleBranchChange(index, e)} 
                          placeholder="BR-001"
                        />
                      </div>
                      <div className="form-group">
                        <label>Location <span className="required">*</span></label>
                        <input 
                          type="text" 
                          name="location" 
                          value={branch.location} 
                          onChange={(e) => handleBranchChange(index, e)} 
                          placeholder="Area/Street"
                        />
                      </div>
                      <div className="form-group">
                        <label>State <span className="required">*</span></label>
                        <select 
                          name="state" 
                          value={branch.state} 
                          onChange={(e) => {
                            const updatedBranches = [...branches];
                            updatedBranches[index].state = e.target.value;
                            updatedBranches[index].city = "";
                            setBranches(updatedBranches);
                          }}
                          className="form-select-custom"
                        >
                          <option value="">Select State</option>
                          {Object.keys(IndianStatesWithDistricts).map(state => (
                            <option key={state} value={state}>{state}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>City <span className="required">*</span></label>
                        <select 
                          name="city" 
                          value={branch.city} 
                          onChange={(e) => handleBranchChange(index, e)}
                          disabled={!branch.state}
                          className="form-select-custom"
                        >
                          <option value="">Select City</option>
                          {branch.state && IndianStatesWithDistricts[branch.state]?.map(city => (
                            <option key={city} value={city}>{city}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Contact Person <span className="required">*</span></label>
                        <input 
                          type="text" 
                          name="contactPerson" 
                          value={branch.contactPerson} 
                          onChange={(e) => handleBranchChange(index, e)} 
                          placeholder="Branch Manager"
                        />
                      </div>
                      <div className="form-group">
                        <label>Email <span className="required">*</span></label>
                        <input 
                          type="email" 
                          name="email" 
                          value={branch.email} 
                          onChange={(e) => handleBranchChange(index, e)} 
                          placeholder="branch@example.com"
                        />
                      </div>
                      <div className="form-group">
                        <label>Phone <span className="required">*</span></label>
                        <div className="phone-input-combined" style={{ display: 'flex', gap: '8px' }}>
                          <span className="country-code-fixed" style={{ 
                            background: '#f1f5f9', 
                            padding: '0 8px', 
                            borderRadius: '6px', 
                            display: 'flex', 
                            alignItems: 'center', 
                            border: '1px solid #e2e8f0',
                            fontSize: '12px',
                            fontWeight: '600'
                          }}>+91</span>
                          <input 
                            type="text" 
                            name="phone" 
                            value={branch.phone} 
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                              const updatedBranches = [...branches];
                              updatedBranches[index].phone = value;
                              setBranches(updatedBranches);
                            }} 
                            placeholder="Contact No"
                            style={{ flex: 1 }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                
                {branches.length === 0 && (
                  <div className="empty-state-light">
                    <p>No branches added yet. If this hospital has multiple locations, add them here.</p>
                  </div>
                )}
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
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  Update Hospital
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
};
