import React, { useState } from 'react';
import { X, Building2, AlignLeft, Send } from 'lucide-react';
import { superAdminApi } from '../../../api/apiService';
import { toast } from 'react-toastify';
import ValidationErrorDialog from '../../Common/ValidationErrorDialog';
import './AddDoctorModal.css'; // Reusing modal styles

const AddDepartmentModal = ({ isOpen, onClose, onSuccess, branchId, hospitalId }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    departmentName: '',
    description: ''
  });
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.departmentName) newErrors["Department Name"] = "is required";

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
      const res = await superAdminApi.addDepartment({
        ...formData,
        branchId
      }, hospitalId);
      if (res.status === 200) {
        toast.success('Department created successfully');
        onSuccess();
        onClose();
        setFormData({ departmentName: '', description: '' });
      }
    } catch (error) {
      console.error('Error adding department:', error);
      toast.error(error.response?.data?.message || 'Failed to add department');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-container doctor-modal" style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <div className="header-title">
            <div className="icon-badge">
              <Building2 size={24} />
            </div>
            <div>
              <h2>Add Department</h2>
              <p>Create a new medical department for this branch.</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form scrollable-form">
          <div className="form-section">
            <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="form-group">
                <label>Department Name *</label>
                <div className="input-with-icon">
                  <Building2 size={18} />
                  <input 
                    type="text" 
                    name="departmentName" 
                    value={formData.departmentName} 
                    onChange={handleChange} 
                    required 
                    placeholder="e.g. Cardiology, Radiology"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description *</label>
                <div className="input-with-icon">
                  <AlignLeft size={18} style={{ top: '15px', transform: 'none' }} />
                  <textarea 
                    name="description" 
                    value={formData.description} 
                    onChange={handleChange} 
                    required
                    placeholder="Brief description of the department..."
                    rows="3"
                    style={{ paddingLeft: '42px', minHeight: '100px' }}
                  ></textarea>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="cancel-pill" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="submit-pill" disabled={loading}>
              {loading ? <div className="spinner-small"></div> : (
                <>
                  <Send size={18} />
                  <span>Create Department</span>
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

export default AddDepartmentModal;
