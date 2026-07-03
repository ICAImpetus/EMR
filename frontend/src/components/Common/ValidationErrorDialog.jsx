import React from 'react';
import { X, AlertCircle, AlertTriangle } from 'lucide-react';
import './ValidationErrorDialog.css';

const ValidationErrorDialog = ({ isOpen, onClose, errors, title = "Validation Error" }) => {
  if (!isOpen) return null;

  return (
    <div className="error-dialog-overlay">
      <div className="error-dialog-container">
        <div className="error-dialog-header">
          <div className="error-title">
            <AlertCircle size={24} className="error-icon" />
            <h2>{title}</h2>
          </div>
          <button className="error-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        
        <div className="error-dialog-content">
          <p className="error-message-detail">
            Please correct the following issues before submitting the form:
          </p>
          <ul className="error-list">
            {Object.entries(errors).map(([field, message], index) => (
              <li key={index}>
                <AlertTriangle size={14} />
                <span><strong>{field}:</strong> {message}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="error-dialog-footer">
          <button className="error-ok-btn" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  );
};

export default ValidationErrorDialog;
