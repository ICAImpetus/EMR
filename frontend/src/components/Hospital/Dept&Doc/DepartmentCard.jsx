import React from 'react';
import {
  Building2,
  Users,
  Stethoscope,
  UserPlus,
  ChevronRight,
  MoreVertical,
  BriefcaseMedical
} from 'lucide-react';
import './DoctorCard.css'; // Reusing premium card layout

const DepartmentCard = ({ department, onAssignDoctor }) => {
  return (
    <div className="doctor-premium-card department-premium-card">
      <div className="card-top-section">
        <div className="doctor-profile-main">
          <div className="hospital-logo-sq dept-icon-box">
            <Building2 size={30} />
          </div>

          <div className="profile-text">
            <div className="name-heading">
              <h3>{department.name}</h3>
            </div>
            <p className="sub-designation">{department.description || 'Medical Specialization Department'}</p>
            <div className="specialty-pills">
              <span className="spec-pill">
                <BriefcaseMedical size={12} style={{ marginRight: '6px' }} />
                Clinical Wing
              </span>
            </div>
          </div>
        </div>

        <div className="card-actions-top">
          <button className="icon-action-btn"><MoreVertical size={18} /></button>
          <button className="primary-edit-btn" onClick={() => onAssignDoctor(department)}>
            <UserPlus size={16} /> <span>Assign Doctor</span>
          </button>
        </div>
      </div>

      <div className="card-divider-light"></div>

      <div className="info-grid-container">
        {/* Department Stats */}
        <div className="info-column">
          <div className="info-row">
            <Users size={15} className="row-icon" />
            <div className="row-content">
              <label>Capacity</label>
              <span>{department.doctors?.length || 0} Medical Staff Assigned</span>
            </div>
          </div>
        </div>

        {/* Assigned Staff Preview */}
        <div className="info-column">
          <div className="info-row">
            <Stethoscope size={15} className="row-icon" />
            <div className="row-content">
              <label>Recently Assigned Staff</label>
              <div className="doctor-avatars-stack" style={{ marginTop: '5px' }}>
                {department?.doctors?.length > 0 ? (
                  <>
                    {department?.doctors?.slice(0, 5).map((doctor, index) => (
                      <div key={index} className="stacked-avatar" title={doctor.name}>
                        {doctor.profilePicture ? (
                          <img src={doctor.profilePicture.imagePath} alt={doctor.name} />
                        ) : (
                          <div className="avatar-initials">
                            {doctor?.name?.trim()?.charAt(0)?.toUpperCase() || "N"}
                          </div>
                        )}
                      </div>
                    ))}
                    {department?.doctors?.length > 5 && (
                      <div className="stacked-avatar extra">+{department?.doctors.length - 5}</div>
                    )}
                  </>
                ) : (
                  <span className="no-assigned" style={{ fontSize: '13px', color: '#94a3b8' }}>No doctors assigned yet</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Optimization Suggestion or Note */}
        <div className="info-column highlight-column">
          <div className="fee-box">
            <div className="fee-label">UTILIZATION</div>
            <div className="fee-amount">
              <span>{department.doctors?.length > 0 ? 'ACTIVE' : 'READY'}</span>
            </div>
          </div>

          <div className="service-status">
            <div className="service-item active">
              <ChevronRight size={14} />
              <span>Full Access Operations</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DepartmentCard;
