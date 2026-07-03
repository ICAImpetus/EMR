import "./Priscription.css"
import React, { useState, useEffect, useRef } from 'react';
import { prescriptionTemplateApi } from "../../../api/apiService";
import { useApi } from "../../../api/useApi";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSpinner, faPrint, faTimes, faFileMedical, faSearch } from '@fortawesome/free-solid-svg-icons';

const PrescriptionManagement = () => {
  const [showPreview, setShowPreview] = useState(false);
  const [selectedRx, setSelectedRx] = useState(null);
  const [renderedHtml, setRenderedHtml] = useState("");
  const [loadingHtml, setLoadingHtml] = useState(false);
  const iframeRef = useRef(null);

  // Get hospitalId from profile
  const profile = JSON.parse(localStorage.getItem('profile') || '{}');
  const hospitalId = profile.hospitalId;

  const prescriptions = [
    {
      id: "RX-9902",
      name: "Rajesh Kumar",
      date: "16 Jan 2024",
      medications: "Paracetamol, Amoxicillin",
      refills: "0",
      status: "Active",
      prescriptionId: "6615abc123def456789"
    }
  ];

  const handleViewPrescription = async (rx) => {
    setSelectedRx(rx);
    setShowPreview(true);
    setLoadingHtml(true);
    try {
      const res = await prescriptionTemplateApi.renderPrescription(rx.prescriptionId || rx.id, hospitalId);
      if (res?.data?.data) {
        setRenderedHtml(res.data.data);
      }
    } catch (err) {
      console.error("Failed to render prescription:", err);
      setRenderedHtml("<p style='padding: 20px; text-align: center; color: red;'>Failed to load branded prescription.</p>");
    } finally {
      setLoadingHtml(false);
    }
  };

  useEffect(() => {
    if (showPreview && renderedHtml && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(renderedHtml);
        doc.close();
      }
    }
  }, [showPreview, renderedHtml]);

  return (
    <div className="section active" id="prescriptionsSection">
      <div className="section-header">
        <h2 className="section-title">Prescription Management</h2>
        <div style={{ display: 'flex', gap: '15px' }}>
          <div className="search-box" style={{ width: '300px' }}>
            <i className="fas fa-search"></i>
            <input
              type="text"
              id="prescriptionSearch"
              placeholder="Search prescriptions..."
            />
          </div>
          <button
            className="btn btn-outline"
            id="viewFinalPrescriptionBtn"
            onClick={() => handleViewPrescription(prescriptions[0])}
          >
            <FontAwesomeIcon icon={faFileMedical} /> View Sample Prescription
          </button>
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Prescription ID</th>
              <th>Patient Name</th>
              <th>Date</th>
              <th>Medications</th>
              <th>Refills</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="prescriptionsTable">
            {prescriptions.map((rx, index) => (
              <tr key={index}>
                <td>{rx.id}</td>
                <td><strong>{rx.name}</strong></td>
                <td>{rx.date}</td>
                <td>{rx.medications}</td>
                <td>{rx.refills}</td>
                <td>
                  <span className="status-badge" style={{ padding: '4px 8px', borderRadius: '4px', background: '#e8f5e9', color: '#2e7d32' }}>
                    {rx.status}
                  </span>
                </td>
                <td>
                  <button className="btn btn-sm" title="View" onClick={() => handleViewPrescription(rx)}>
                    <FontAwesomeIcon icon={faFileMedical} />
                  </button>
                  <button className="btn btn-sm" title="Print" style={{ marginLeft: '5px' }} onClick={() => handleViewPrescription(rx)}>
                    <FontAwesomeIcon icon={faPrint} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Final Prescription View - Controlled by showPreview state */}
      {/* Dynamic Prescription View */}
      <div
        id="finalPrescriptionView"
        style={{
          display: showPreview ? 'block' : 'none',
          marginTop: '30px'
        }}
      >
        <div style={{ width: "100%", maxWidth: "800px", margin: "0 auto", background: "#fff", boxShadow: "0 2px 10px rgba(0,0,0,0.1)", borderRadius: "8px", overflow: "hidden" }}>
          {loadingHtml ? (
            <div style={{ padding: "100px", textAlign: "center", color: "#888" }}>
              <FontAwesomeIcon icon={faSpinner} spin size="2x" style={{ marginBottom: "15px", color: "#667eea" }} />
              <p>Rendering branded prescription...</p>
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title="Prescription View"
              style={{ width: "100%", minHeight: "900px", border: "none", display: "block" }}
              sandbox="allow-same-origin"
            />
          )}
        </div>

        <div style={{ display: 'flex', gap: '15px', marginTop: '30px', justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => iframeRef.current?.contentWindow.print()}>
            <FontAwesomeIcon icon={faPrint} /> Print Prescription
          </button>
          <button
            className="btn btn-outline"
            onClick={() => setShowPreview(false)}
          >
            <FontAwesomeIcon icon={faTimes} />
            Close View
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionManagement;