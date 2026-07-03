import React, { useState, useEffect } from 'react';
import { X, Search, Check, Stethoscope, Briefcase } from 'lucide-react';
import { superAdminApi } from '../../../api/apiService';
import { toast } from 'react-toastify';
import './AddDoctorModal.css';

const AssignDoctorModal = ({ isOpen, onClose, onSuccess, branchId, hospitalId, departmentId, departmentName }) => {
  const [loading, setLoading] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);

  const fetchDoctors = async () => {
    try {
      const res = await superAdminApi.getDoctorsByBranch(branchId, hospitalId);
      if (res.status === 200) {
        setDoctors(res.data.data);
      }
    } catch (error) {
      console.error('Error fetching doctors for assignment:', error);
      toast.error('Failed to load doctors list');
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDoctors();
      setSelectedDoctorId(null);
      setSearchTerm('');
    }
  }, [isOpen, branchId, hospitalId]);

  const handleAssign = async () => {
    if (!selectedDoctorId) return toast.error("Please select a doctor");
    
    setLoading(true);
    try {
      const res = await superAdminApi.assignDoctorToDepartment(selectedDoctorId, departmentId, hospitalId);
      if (res.status === 200) {
        toast.success(`Doctor assigned to ${departmentName}`);
        onSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Error assigning doctor:', error);
      toast.error(error.response?.data?.message || 'Failed to assign doctor');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const filteredDoctors = doctors.filter(doc => 
    doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.designation?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="modal-overlay">
      <div className="modal-container doctor-modal" style={{ maxWidth: '600px' }}>
        <div className="modal-header">
          <div className="header-title">
            <div className="icon-badge">
              <Stethoscope size={24} />
            </div>
            <div>
              <h2>Assign Doctor</h2>
              <p>Associate a medical professional with <strong>{departmentName}</strong>.</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '0 32px 32px' }}>
          <div className="search-box" style={{ width: '100%', marginBottom: '24px', position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input 
              type="text" 
              placeholder="Search by doctor name or designation..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', padding: '12px 14px 12px 42px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '0.95rem' }}
            />
          </div>

          <div className="doctor-assignment-list">
            {filteredDoctors.length > 0 ? (
              filteredDoctors.map(doctor => (
                <div 
                  key={doctor._id} 
                  className={`doctor-assign-item ${selectedDoctorId === doctor._id ? 'selected' : ''}`}
                  onClick={() => setSelectedDoctorId(doctor._id)}
                >
                  <div className="doctor-assign-left">
                    <div className="doctor-avatar-small">
                      {doctor.profilePicture ? (
                        <img src={doctor.profilePicture.imagePath} alt={doctor.name} />
                      ) : (
                        <div className="initials">{doctor.name[0]}</div>
                      )}
                    </div>
                    <div className="doctor-assign-info">
                      <h4>{doctor.name}</h4>
                      <span><Briefcase size={12} style={{ marginRight: '4px' }} /> {doctor.designation || 'Medical Professional'}</span>
                    </div>
                  </div>
                  {selectedDoctorId === doctor._id && <Check size={20} className="check-icon" />}
                  {doctor.department === departmentId && !selectedDoctorId && (
                    <span className="already-assigned">Assigned</span>
                  )}
                </div>
              ))
            ) : (
              <div className="no-doctors-found">
                <Search size={40} />
                <p>No doctors found in this branch.</p>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="cancel-pill" onClick={onClose} disabled={loading}>Cancel</button>
          <button 
            type="button" 
            className="submit-pill" 
            onClick={handleAssign}
            disabled={loading || !selectedDoctorId}
          >
            {loading ? <div className="spinner-small"></div> : 'Confirm Assignment'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssignDoctorModal;
