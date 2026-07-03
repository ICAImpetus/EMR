import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  User, 
  Mail, 
  Lock, 
  Shield, 
  Phone, 
  Stethoscope, 
  Award, 
  Clock, 
  Plus, 
  Trash2,
  Video,
  Monitor,
  IndianRupee,
  Briefcase,
  Building2,
  CheckCircle2
} from 'lucide-react';
import { superAdminApi } from '../../../api/apiService';
import { toast } from 'react-toastify';
import ValidationErrorDialog from '../../Common/ValidationErrorDialog';
import './AddDoctorModal.css';

const AddDoctorModal = ({ isOpen, onClose, onSuccess, hospitalId, branchId, editUser = null }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: 'Dr.',
    name: '',
    email: '',
    password: '',
    role: 'doctor',
    refId: '',
    countryCode: '+91',
    contactNumber: '',
    whatsappNumber: '',
    designation: '',
    experience: '',
    consultationCharges: '',
    specialties: [],
    degrees: [],
    opdDays: [],
    masters: 'Physician',
    teleMedicine: 'No',
    additionalInfo: '',
    timings: {
      morning: { start: '', end: '' },
      evening: { start: '', end: '' }
    },
    department: '',
    sameAsContact: false
  });

  const [newSpecialty, setNewSpecialty] = useState('');
  const [newDegree, setNewDegree] = useState('');

  const [departments, setDepartments] = useState([]);
  const [showDeptSuggestions, setShowDeptSuggestions] = useState(false);
  const [deptSearchTerm, setDeptSearchTerm] = useState('');
  const [isAddingDept, setIsAddingDept] = useState(false);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const deptRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (deptRef.current && !deptRef.current.contains(event.target)) {
        setShowDeptSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const normalizeDay = (day) => {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const shortDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    if (days.includes(day)) return day;
    const idx = shortDays.indexOf(day);
    return idx !== -1 ? days[idx] : day;
  };

  const normalizeTime = (timeStr) => {
    if (!timeStr) return "";
    if (/^\d{2}:\d{2}$/.test(timeStr)) return timeStr;
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (match) {
      let hours = parseInt(match[1]);
      const minutes = match[2];
      const ampm = match[3].toUpperCase();
      if (ampm === 'PM' && hours < 12) hours += 12;
      if (ampm === 'AM' && hours === 12) hours = 0;
      return `${hours.toString().padStart(2, '0')}:${minutes}`;
    }
    return timeStr;
  };

  useEffect(() => {
    if (isOpen) {
      if (editUser) {
        // Populating for edit
        const docObj = editUser.doctorObject || {};
        const opdDaysRaw = docObj.opdDays || docObj.days || editUser.opdDays || editUser.days || [];
        const timingsRaw = docObj.timings || editUser.timings || {};

        setFormData({
          title: editUser.title || docObj.title || 'Dr.',
          name: editUser.name || docObj.name || '',
          email: editUser.email || docObj.email || '',
          password: '', 
          role: editUser.role || 'doctor',
          refId: editUser.refId || docObj.refId || '',
          countryCode: '+91', 
          contactNumber: editUser.contact || docObj.contact || '',
          whatsappNumber: editUser.whatsappNumber || docObj.whatsappNumber || '',
          sameAsContact: (editUser.contact || docObj.contact) === (editUser.whatsappNumber || docObj.whatsappNumber) && !!(editUser.contact || docObj.contact),
          designation: docObj.designation || editUser.designation || '',
          experience: docObj.experience || editUser.experience || '',
          consultationCharges: docObj.appointmentFees || editUser.appointmentFees || '',
          specialties: docObj.specialties || editUser.specialties || [],
          degrees: docObj.degrees || editUser.degrees || [],
          opdDays: (Array.isArray(opdDaysRaw) ? opdDaysRaw : []).map(normalizeDay),
          masters: docObj.masters || editUser.masters || 'Physician',
          teleMedicine: docObj.teleMedicine || editUser.teleMedicine || 'No',
          additionalInfo: docObj.additionalInfo || editUser.additionalInfo || '',
          timings: {
            morning: { 
              start: normalizeTime(timingsRaw.morning?.start), 
              end: normalizeTime(timingsRaw.morning?.end) 
            },
            evening: { 
              start: normalizeTime(timingsRaw.evening?.start), 
              end: normalizeTime(timingsRaw.evening?.end) 
            }
          },
          department: docObj.department?._id || docObj.department || editUser.department?._id || editUser.department || ''
        });
        if (docObj.department) {
            setDeptSearchTerm(docObj.department.name || '');
        }
      }
      
      if (branchId) {
        fetchDepartments();
      }
    }
  }, [isOpen, branchId, editUser]);

  const fetchDepartments = async () => {
    try {
      const res = await superAdminApi.getDepartmentsByBranch(branchId, hospitalId);
      if (res.status === 200) {
        setDepartments(res.data.data);
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
    }
  };

  const handleDepartmentSelect = (dept) => {
    setFormData(prev => ({ ...prev, department: dept._id }));
    setDeptSearchTerm(dept.name);
    setShowDeptSuggestions(false);
  };

  const createNewDepartment = async () => {
    if (!deptSearchTerm) return;
    setIsAddingDept(true);
    try {
      const res = await superAdminApi.addDepartment({
        departmentName: deptSearchTerm,
        description: `Auto-created department for Dr. ${formData.name}`,
        branchId
      }, hospitalId);
      if (res.status === 200) {
        toast.success(`Department "${deptSearchTerm}" created!`);
        const newDept = res.data.data;
        setDepartments(prev => [...prev, newDept]);
        setFormData(prev => ({ ...prev, department: newDept._id }));
        setShowDeptSuggestions(false);
      }
    } catch (error) {
      console.error('Error creating department:', error);
      toast.error('Failed to create department');
    } finally {
      setIsAddingDept(false);
    }
  };
  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes('.')) {
      const parts = name.split('.');
      if (parts.length === 3) {
        const [grandParent, parent, child] = parts;
        setFormData(prev => ({
          ...prev,
          [grandParent]: {
            ...prev[grandParent],
            [parent]: {
              ...prev[grandParent][parent],
              [child]: value
            }
          }
        }));
      } else {
        const [parent, child] = parts;
        setFormData(prev => {
          const parentValue = (prev[parent] && typeof prev[parent] === 'object') ? prev[parent] : {};
          return {
            ...prev,
            [parent]: { ...parentValue, [child]: value }
          };
        });
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleDayToggle = (day) => {
    setFormData(prev => ({
      ...prev,
      opdDays: prev.opdDays.includes(day)
        ? prev.opdDays.filter(d => d !== day)
        : [...prev.opdDays, day]
    }));
  };

  const addSpecialty = () => {
    if (newSpecialty && !formData.specialties.includes(newSpecialty)) {
      setFormData(prev => ({ ...prev, specialties: [...prev.specialties, newSpecialty] }));
      setNewSpecialty('');
    }
  };

  const addDegree = () => {
    if (newDegree && !formData.degrees.includes(newDegree)) {
      setFormData(prev => ({ ...prev, degrees: [...prev.degrees, newDegree] }));
      setNewDegree('');
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name) newErrors["Full Name"] = "is required";
    if (!formData.email) newErrors["Email ID"] = "is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors["Email ID"] = "is invalid format";
    if (!editUser && !formData.password) newErrors["Password"] = "is required"; 
    if (!formData.department) newErrors["Department"] = "selection is required";
    if (!formData.contactNumber) newErrors["Contact Number"] = "is required";
    else if (!/^\d{10}$/.test(formData.contactNumber)) newErrors["Contact Number"] = "must be 10 digits";
    if (formData.sameAsContact && !formData.contactNumber) newErrors["WhatsApp Number"] = "contact number is required for sync";
    else if (!formData.sameAsContact && formData.whatsappNumber && !/^\d{10}$/.test(formData.whatsappNumber)) newErrors["WhatsApp Number"] = "must be 10 digits";
    
    if (!formData.experience) newErrors["Experience"] = "is required";
    if (!formData.consultationCharges) newErrors["Consultation Fee"] = "is required";
    if (formData.specialties.length === 0) newErrors["Specialties"] = "add at least one";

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
      const payload = {
        ...formData,
        hospital: hospitalId,
        branch: branchId
      };
      
      if (editUser) {
        // Prepare edit payload
        const editPayload = { ...payload };
        if (!editPayload.password) delete editPayload.password;
        
        // Include specific doctorObject for backend
        editPayload.doctorObject = {
            designation: formData.designation,
            experience: formData.experience,
            specialties: formData.specialties,
            degrees: formData.degrees,
            timings: formData.timings,
            opdDays: formData.opdDays,
            masters: formData.masters,
            teleMedicine: formData.teleMedicine,
            additionalInfo: formData.additionalInfo,
            department: formData.department,
            appointmentFees: formData.consultationCharges
        };
        editPayload.appointmentFees = formData.consultationCharges;
        editPayload.contact = formData.contactNumber;
        editPayload.whatsappNumber = formData.whatsappNumber;

        await superAdminApi.updateUser(editUser._id, editPayload);
        toast.success('Doctor updated successfully');
      } else {
        const res = await superAdminApi.addDoctor(payload);
        if (res.status === 201) {
          toast.success('Doctor created successfully');
        }
      }
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error handling doctor:', error);
      toast.error(error.response?.data?.message || `Failed to ${editUser ? 'update' : 'add'} doctor`);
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
              <Stethoscope size={24} />
            </div>
            <div>
              <h2>{editUser ? 'Edit Doctor Profile' : 'Add New Doctor'}</h2>
              <p>{editUser ? 'Update personal and professional details.' : 'Register a new medical professional to this branch.'}</p>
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
                <label>Title</label>
                <select name="title" value={formData.title} onChange={handleChange}>
                  <option value="Dr.">Dr.</option>
                  <option value="Prof. Dr.">Prof. Dr.</option>
                  <option value="Associate Prof. Dr.">Associate Prof. Dr.</option>
                </select>
              </div>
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
                    placeholder="doctor@example.com"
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
                <label>Department <span className="required">*</span></label>
                <div className="autocomplete-wrapper" ref={deptRef}>
                  <div className="input-with-icon">
                    <Building2 size={18} />
                    <input 
                      type="text" 
                      placeholder="Search or add department..."
                      value={deptSearchTerm}
                      onChange={(e) => {
                        setDeptSearchTerm(e.target.value);
                        setShowDeptSuggestions(true);
                      }}
                      onFocus={() => setShowDeptSuggestions(true)}
                    />
                  </div>
                  
                  {showDeptSuggestions && (
                    <div className="suggestions-list">
                      {departments
                        .filter(d => d.name.toLowerCase().includes(deptSearchTerm.toLowerCase()))
                        .map(dept => (
                          <div 
                            key={dept._id} 
                            className="suggestion-item"
                            onClick={() => handleDepartmentSelect(dept)}
                          >
                            <Building2 size={14} />
                            {dept.name}
                          </div>
                        ))
                      }
                      {deptSearchTerm && !departments.some(d => d.name.toLowerCase() === deptSearchTerm.toLowerCase()) && (
                        <div className="add-new-suggestion" onClick={createNewDepartment}>
                          {isAddingDept ? <div className="spinner-small" style={{ borderColor: '#10b981', borderTopColor: 'transparent' }}></div> : <Plus size={16} />}
                          Add "{deptSearchTerm}" as new department
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label>Designation</label>
                <div className="input-with-icon">
                  <Briefcase size={18} />
                  <input 
                    type="text" 
                    name="designation" 
                    value={formData.designation} 
                    onChange={handleChange} 
                    placeholder="Senior Surgeon"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3><Phone size={18} /> Contact Details</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Contact Number *</label>
                <div className="phone-input">
                  <span className="country-code">+91</span>
                  <input 
                    type="tel" 
                    name="contactNumber" 
                    value={formData.contactNumber} 
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setFormData(prev => ({ 
                        ...prev, 
                        contactNumber: value,
                        whatsappNumber: prev.sameAsContact ? value : prev.whatsappNumber 
                      }));
                    }} 
                    required 
                    placeholder="9876543210"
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
                          whatsappNumber: checked ? prev.contactNumber : prev.whatsappNumber
                        }));
                      }}
                    />
                    Same as Contact
                  </label>
                </div>
                <div className="phone-input">
                  <span className="country-code">+91</span>
                  <input 
                    type="tel" 
                    name="whatsappNumber" 
                    value={formData.sameAsContact ? formData.contactNumber : formData.whatsappNumber} 
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setFormData(prev => ({ ...prev, whatsappNumber: value }));
                    }} 
                    placeholder="9876543210"
                    disabled={formData.sameAsContact}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3><Award size={18} /> Academic & Expertise</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Experience (Years) *</label>
                <input 
                  type="number" 
                  name="experience" 
                  value={formData.experience} 
                  onChange={handleChange} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Consultation Fee (₹) *</label>
                <div className="input-with-icon">
                  <IndianRupee size={18} />
                  <input 
                    type="number" 
                    name="consultationCharges" 
                    value={formData.consultationCharges} 
                    onChange={handleChange} 
                    required 
                  />
                </div>
              </div>
            </div>

            <div className="tag-input-group">
              <label>Specialties</label>
              <div className="tag-input">
                <input 
                  type="text" 
                  value={newSpecialty} 
                  onChange={(e) => setNewSpecialty(e.target.value)}
                  placeholder="Add specialty..."
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSpecialty())}
                />
                <button type="button" onClick={addSpecialty}><Plus size={18} /></button>
              </div>
              <div className="tags-container">
                {formData.specialties.map((tag, i) => (
                  <span key={i} className="tag">
                    {tag}
                    <button type="button" onClick={() => setFormData(p => ({ ...p, specialties: p.specialties.filter((_, idx) => idx !== i) }))}>
                      <Trash2 size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="tag-input-group">
              <label>Degrees / Qualifications</label>
              <div className="tag-input">
                <input 
                  type="text" 
                  value={newDegree} 
                  onChange={(e) => setNewDegree(e.target.value)}
                  placeholder="Add degree (MBBS, MD...)"
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addDegree())}
                />
                <button type="button" onClick={addDegree}><Plus size={18} /></button>
              </div>
              <div className="tags-container blue-tags">
                {formData.degrees.map((tag, i) => (
                  <span key={i} className="tag">
                    {tag}
                    <button type="button" onClick={() => setFormData(p => ({ ...p, degrees: p.degrees.filter((_, idx) => idx !== i) }))}>
                      <Trash2 size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3><Clock size={18} /> OPD Schedule & Timings</h3>
            <div className="days-selector">
              <label>Available Days</label>
              <div className="days-grid">
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                  <button 
                    key={day} 
                    type="button"
                    className={`day-btn ${formData.opdDays.includes(day) ? 'selected' : ''}`}
                    onClick={() => handleDayToggle(day)}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Morning OPD Start</label>
                <input type="time" name="timings.morning.start" value={formData.timings.morning.start} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Morning OPD End</label>
                <input type="time" name="timings.morning.end" value={formData.timings.morning.end} onChange={handleChange} />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Evening OPD Start</label>
                <input type="time" name="timings.evening.start" value={formData.timings.evening.start} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Evening OPD End</label>
                <input type="time" name="timings.evening.end" value={formData.timings.evening.end} onChange={handleChange} />
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3><Monitor size={18} /> Services & Additional</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Master Category</label>
                <select name="masters" value={formData.masters} onChange={handleChange}>
                  <option value="Physician">Physician</option>
                  <option value="Surgeon">Surgeon</option>
                </select>
              </div>
              <div className="form-group">
                <label>Tele-Medicine</label>
                <select name="teleMedicine" value={formData.teleMedicine} onChange={handleChange}>
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
            </div>
            <div className="form-group full-width">
              <label>Additional Information</label>
              <textarea 
                name="additionalInfo" 
                value={formData.additionalInfo} 
                onChange={handleChange} 
                rows="3"
                placeholder="Brief bio or notes..."
              ></textarea>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="cancel-pill" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="submit-pill" disabled={loading}>
              {loading ? <div className="spinner-small"></div> : 'Create Doctor Profile'}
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

export default AddDoctorModal;
