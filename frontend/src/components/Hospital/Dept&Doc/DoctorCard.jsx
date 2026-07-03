import React from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Award, 
  Clock, 
  CheckCircle2, 
  Stethoscope,
  MoreVertical,
  GraduationCap,
  Calendar,
  Video,
  VideoOff,
  Briefcase,
  IndianRupee,
  ExternalLink,
  Trash2,
  Plus
} from 'lucide-react';
import './DoctorCard.css';

const DoctorCard = ({ doctor }) => {
  const currentUserRole = localStorage.getItem("role");
  // Destructure for easier access based on the provided data structure
  const { doctorObject = {}, email, contact, experience, appointmentFees, name, title: topTitle } = doctor;
  const { 
    timings = {}, 
    degrees = [], 
    opdDays = [], 
    specialties = [], 
    designation, 
    masters, 
    teleMedicine, 
    title: docTitle 
  } = doctorObject;

  // Use doctorObject title if available, otherwise fallback to top level or default
  const displayTitle = docTitle || topTitle || "Dr.";


  const formatTiming = (timer) => {
    if (!timer) return null;
    if (typeof timer === 'string') return timer;
    if (timer.start && timer.end) return `${timer.start} - ${timer.end}`;
    if (timer.start) return `${timer.start}`;
    return null;
  };

  const morningDisplay = formatTiming(timings.morning);
  const eveningDisplay = formatTiming(timings.evening);

  return (
    <div className="doctor-premium-card">
      <div className="card-top-section">
        <div className="doctor-profile-main">
          <div className="avatar-container">
            {doctor.profilePicture ? (
              <img src={doctor.profilePicture.imagePath} alt={name} className="doctor-img" />
            ) : (
              <div className="doctor-placeholder">
                <User size={36} />
              </div>
            )}
            <div className={`status-pill ${doctor.isEnabled ? 'online' : 'offline'}`}></div>
          </div>
          
          <div className="profile-text">
            <div className="name-heading">
              <h3>{displayTitle} {name}</h3>
              {doctor.isEnabled && <CheckCircle2 size={16} className="verified-badge" />}
            </div>
            <p className="sub-designation">
              {designation || 'Medical Professional'} 
              {masters && ` • `}
              {masters && <span className="masters-tag">{masters}</span>}
            </p>
            <div className="specialty-pills">
              {specialties?.map((spec, i) => (
                <span key={i} className="spec-pill">{spec}</span>
              ))}
            </div>
          </div>
        </div>

        {(currentUserRole === 'superadmin' || currentUserRole === 'admin' || currentUserRole === 'medicalDirector') && (
          <div className="card-actions-top">
            <div className="action-menu-container">
              <button className="icon-action-btn"><MoreVertical size={18} /></button>
              <div className="action-dropdown">
                <button 
                  className="dropdown-item delete-item" 
                  onClick={() => {
                    if (window.confirm(`Are you sure you want to delete ${displayTitle} ${name}?`)) {
                      doctor.onDelete && doctor.onDelete(doctor._id);
                    }
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete Doctor</span>
                </button>
              </div>
            </div>
            <button 
              className="secondary-btn add-pa-btn" 
              onClick={() => doctor.onAddPA && doctor.onAddPA(doctor)}
            >
              <Plus size={16} />
              <span>Add PA</span>
            </button>
            <button 
              className="primary-edit-btn" 
              onClick={() => doctor.onEdit && doctor.onEdit(doctor)}
            >
              Edit Details
            </button>
          </div>
        )}
      </div>

      <div className="card-divider-light"></div>

      <div className="info-grid-container">
        {/* Contact & Professional Info */}
        <div className="info-column">
          <div className="info-row">
            <Mail size={15} className="row-icon" />
            <div className="row-content">
              <label>Email Address</label>
              <span>{email || 'N/A'}</span>
            </div>
          </div>
          <div className="info-row">
            <Phone size={15} className="row-icon" />
            <div className="row-content">
              <label>Contact Number</label>
              <span>{contact || 'N/A'}</span>
            </div>
          </div>
          <div className="info-row">
            <Briefcase size={15} className="row-icon" />
            <div className="row-content">
              <label>Experience</label>
              <span>{experience || 0} Years of Practice</span>
            </div>
          </div>
        </div>

        {/* Academic & Timings */}
        <div className="info-column">
          <div className="info-row">
            <GraduationCap size={15} className="row-icon" />
            <div className="row-content">
              <label>Degrees / Qualifications</label>
              <div className="degrees-list">
                {degrees.length > 0 ? degrees.join(', ') : 'Not Specified'}
              </div>
            </div>
          </div>
          <div className="info-row">
            <Clock size={15} className="row-icon" />
            <div className="row-content">
              <label>OPD Timings</label>
              <div className="timings-display">
                {(morningDisplay || eveningDisplay) ? (
                  <>
                    {morningDisplay && <span className="time-tag">Morn: {morningDisplay}</span>}
                    {eveningDisplay && <span className="time-tag">Eve: {eveningDisplay}</span>}
                  </>
                ) : (
                  <span>No timings set</span>
                )}
              </div>
            </div>
          </div>
          <div className="info-row">
            <Calendar size={15} className="row-icon" />
            <div className="row-content">
              <label>Available Days</label>
              <span className="days-text">{opdDays.length > 0 ? opdDays.join(', ') : 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Fees & Services */}
        <div className="info-column highlight-column">
          <div className="fee-box">
             <div className="fee-label">APPOINTMENT FEE</div>
             <div className="fee-amount">
                <IndianRupee size={20} />
                <span>{appointmentFees || 0}</span>
             </div>
          </div>
          
          <div className="service-status">
            <div className={`service-item ${teleMedicine === 'Yes' ? 'active' : 'disabled'}`}>
              {teleMedicine === 'Yes' ? <Video size={14} /> : <VideoOff size={14} />}
              <span>Telemedicine {teleMedicine === 'Yes' ? 'Enabled' : 'Disabled'}</span>
            </div>
          </div>

          {doctorObject.additionalInfo && (
            <div className="additional-note">
               <label>Note:</label>
               <p>{doctorObject.additionalInfo}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorCard;
