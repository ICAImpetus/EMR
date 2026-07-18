import React, { useEffect, useMemo, useRef, useState } from 'react';
import "./Initial_Assessment.css";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faFile, faPlus, faSearch, faClose, faUpload, faCloudUploadAlt } from '@fortawesome/free-solid-svg-icons';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApi } from '../../../api/useApi';
import { personalAssistantApi } from '../../../api/apiService';
import Pagination from '../../Common/Pagination';
import { toast } from 'react-toastify';
import { HospitalContextHook } from '../../../Context/HospitalContext';

const Initialassessment = () => {
  // State to toggle form visibility
  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const FileinputRef = useRef(null);
  const [files, setFiles] = useState([])
  const [categoryName, setCategoryName] = useState(null)
  const MAX_UPLOAD_SIZE_MB = 5;
  const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;
  // const navigate = useNavigate()

  const [assessmentData, setAssessmentData] = useState({
    vitals: {
      bp: "",
      heartRate: "",
      temperature: "",
      respRate: "",
      spo2: "",
      weight: "",
      height: "",
      bloodgroup: ""
    },
    complaint: "",
    medicalHistory: "",
    // physicalExam: "",
    notes: "",
    mergeWithExistingPatient: false
  });

  const location = useLocation();
  const editPatient = location.state?.patient || null;

  const { selectedHospital } = HospitalContextHook()

  useEffect(() => {
    if (editPatient) {
      setShowForm(true)
      setSelectedPatient(editPatient)
    }
  })


  const resetInitialAssessment = () => {
    setAssessmentData({
      vitals: {
        bp: "",
        heartRate: "",
        temperature: "",
        respRate: "",
        spo2: "",
        weight: "",
        height: ""
      },
      complaint: "",
      medicalHistory: "",
      // physicalExam: "",
      notes: "",
      selectedSym: []
    });
  };


  const handleVitalsChange = (e) => {
    const { name, value } = e.target;
    setAssessmentData(prev => ({
      ...prev,
      vitals: { ...prev.vitals, [name]: value }
    }));
  };

  const handleTextChange = (e) => {
    const { name, value } = e.target;
    setAssessmentData(prev => ({
      ...prev,
      [name]: value
    }));
  };


  setTimeout(() => {
    document.getElementById("assessmentForm")?.scrollIntoView({ behavior: "smooth" });
  }, 100);

  // Dummy Data for Tabl
  const { request: loadpatient, loading, error } = useApi(personalAssistantApi.assessmentsPatient)
  const { request: saveIntialAssessment, loading: intiLoading, error: intialError } = useApi(personalAssistantApi.saveInitialAssessments)
  const { request: uploadPatientDocuments, loading: uploadLoading, error: uploadApiError } = useApi(personalAssistantApi.uploadPatientDocuments)

  const handleLoadPatient = async (page = currentPage) => {
    try {

      if (!selectedHospital) return
      const res = await loadpatient({ page, limit: 10, hospitalId: selectedHospital })
      setPatients(res?.data || [])
      setPagination(res?.pagination)
    } catch (error) {
      console.log(error);
    }
  }

  useEffect(() => {
    handleLoadPatient(currentPage)
  }, [currentPage, selectedHospital])

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  }


  const openFileDialog = (type = null) => {
    if (type && type === "addhar") {
      AadharFileInputRef.current.click();
    }
    else {
      FileinputRef.current.click();
    }

  }
  const handleSaveIntialAssement = async (patientId) => {
    try {
      const formdata = new FormData();

      /* ================= 1. APPEND PATIENT ID ================= */
      formdata.append("patientId", patientId);

      /* ================= 2. APPEND FILES & CATEGORIES ================= */
      files.forEach((doc, index) => {
        formdata.append(`categories[${index}]`, doc.category || "Uncategorized");

        // Send the count of files belonging ONLY to this specific category
        const currentCatFileCount = doc.files && Array.isArray(doc.files) ? doc.files.length : 0;
        formdata.append(`fileCount[${index}]`, currentCatFileCount);

        if (doc.files && Array.isArray(doc.files)) {
          doc.files.forEach((file) => {
            const rawFile = file.originFileObj || file.file || file;
            formdata.append("documents", rawFile);
          });
        }
      });
      Object.keys(assessmentData).forEach((key) => {
        let value = assessmentData[key];

        if (
          typeof value === "object" &&
          value !== null &&
          !(value instanceof File)
        ) {
          value = JSON.stringify(value);
        }

        formdata.append(key, value ?? "");
      });

      /* ================= 3. APPEND ASSESSMENT FIELDS ================= */
      // Instead of stringifying the entire object into "data", 
      // stringify it into "initialAssessment" so your backend can destructure it!
      // Optional: Log to check your entries before sending
      console.log("FormData Entries:");
      for (let pair of formdata.entries()) {
        console.log(pair[0] + ': ', pair[1]);
      }

      /* ================= 4. CALL API ================= */
      const res = await saveIntialAssessment(formdata, { hospitalId: selectedHospital, patientId });

      handleLoadPatient();
      toast.success(res.message);
      setSelectedPatient(null);
      setShowForm(false);

    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    if (intialError) toast.error(intialError)
    if (error) toast.error(error)
    if (uploadApiError) toast.error(uploadApiError)
  }, [intialError, error, uploadApiError])

  const resetUploadState = () => {
    setSelectedFiles([]);
    setUploadError("");
    setUploadSuccess("");
    if (FileinputRef.current) {
      FileinputRef.current.value = "";
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    setUploadError("");
    setUploadSuccess("");

    if (!files.length) {
      setUploadError("Please choose at least one file.");
      setSelectedFiles([]);
      return;
    }

    const emptyFile = files.find((file) => !file || file.size === 0);
    if (emptyFile) {
      setUploadError("The selected file is empty. Please choose a valid document.");
      setSelectedFiles([]);
      e.target.value = "";
      return;
    }

    const oversizedFile = files.find((file) => file.size > MAX_UPLOAD_SIZE_BYTES);
    if (oversizedFile) {
      setUploadError(`"${oversizedFile.name}" exceeds the ${MAX_UPLOAD_SIZE_MB} MB size limit.`);
      setSelectedFiles([]);
      e.target.value = "";
      return;
    }

    setSelectedFiles(files);
    setUploadSuccess(`${files.length} file${files.length > 1 ? 's' : ''} ready to upload.`);
  };

  const handleUploadPastDocuments = async () => {
    if (!selectedPatient?._id) {
      setUploadError("Please select a patient before uploading documents.");
      return;
    }

    if (!selectedFiles.length) {
      setUploadError("Please select a file before uploading.");
      return;
    }

    try {
      setUploadingFiles(true);
      setUploadError("");
      setUploadSuccess("");
      const formData = new FormData();
      formData.append("patientId", selectedPatient._id)
      files.forEach((doc, index) => {
        formData.append(`categories[${index}]`, doc.category);
        formData.append(`fileCount[${index}]`, files.length);

        if (doc.files && Array.isArray(doc.files)) {
          doc.files.forEach((file) => {
            formData.append("files", file);
          });
        }
      });

      const res = await uploadPatientDocuments(selectedPatient._id, formData, { hospitalId: selectedHospital });
      toast.success(res?.message || "Past documents uploaded successfully.");
      resetUploadState();
    } catch (error) {
      console.error(error);
      setUploadError(error?.response?.data?.message || "Failed to upload documents.");
    } finally {
      setUploadingFiles(false);
    }
  };

  const filteredPatients = useMemo(() => {
    if (!searchTerm) return patients;

    return patients?.filter((item) =>
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.uid?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [patients, searchTerm]);

  return (
    <div className="section" id="initialAssessmentSection" style={{ display: 'block' }}>
      <div className="section-header">
        <h2 className="section-title">Initial Patient Assessments</h2>
        <div className="search-box1">
          <FontAwesomeIcon icon={faSearch} />
          <input
            type="text"
            id="globalSearch"
            placeholder="Search patients by name or id..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Patient ID</th>
              <th>Patient Name</th>
              <th>Vitals</th>
              <th>Chief Complaint</th>
              <th>Assessment Time</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="assessmentsTable">
            {loading && (
              <tr>
                <td colSpan="7">Loading...</td>
              </tr>
            )}

            {!loading && patients.length > 0 &&
              filteredPatients.map((item, index) => (
                <tr key={item._id}>
                  <td>{index + 1}</td>
                  <td>{item.name}</td>
                  <td>
                    {item?.initialAssementId?.vitals ? (
                      <div className="vitals-important">
                        <span>BP: {item.initialAssementId.vitals.bp}</span>{" | "}
                        <span>HR: {item.initialAssementId.vitals.heartRate}</span>{" | "}
                        <span>Temp: {item.initialAssementId.vitals.temperature}</span>{" | "}
                        <span>SpO₂: {item.initialAssementId.vitals.spo2}</span>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>

                  <td>{item.age}</td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                  <td>
                    <span className={`status ${item.status?.toLowerCase()}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="action-handler">
                    <button
                      onClick={() => {
                        if (item?.initialAssementId) {
                          console.log("call");

                          setAssessmentData(item?.initialAssementId);
                          console.log("call", assessmentData);

                        } else {
                          // reset form for new assessment
                          resetInitialAssessment()
                        }
                        setSelectedPatient(item);
                        setShowForm(true);

                        setTimeout(() => {

                          const el = document.getElementById(`assessmentForm-${item?._id}`);
                          el?.scrollIntoView({ behavior: "smooth" })
                        }, 100);
                        <a href={`assessmentForm-${selectedPatient?._id}`}></a>
                      }}

                      className="action-btn">

                      <FontAwesomeIcon icon={faFile} /> Assess
                    </button>
                  </td>
                </tr>
              ))
            }

            {!loading && patients.length === 0 && (
              <tr>
                <td colSpan="7">No patients found</td>
              </tr>
            )}
          </tbody>

        </table>
      </div>

      <Pagination
        pagination={pagination}
        onPageChange={handlePageChange}
      />

      {/* Assessment Form (Conditionally rendered based on state) */}

      {showForm && selectedPatient && (
        <div
          className="assessment-form"
          id={`assessmentForm-${selectedPatient._id}`}
          style={{ marginTop: "30px" }}
        >
          <div className="modal-header">
            <h3 style={{ marginBottom: "20px" }}>Initial Assessment Form</h3>

            <button
              className="close-modal"
              onClick={() => {
                resetUploadState();
                setShowForm(false)
                setSelectedPatient(null)
              }}
            >
              <FontAwesomeIcon icon={faClose} />
            </button>

          </div>

          {/* ================= Patient Info ================= */}
          <div className="patient-info" style={{ marginBottom: "30px" }}>
            <div className="patient-avatar">
              {selectedPatient.name
                .split(" ")
                .map(w => w[0])
                .join("")
                .toUpperCase()}
            </div>

            <div>
              <h3>{selectedPatient.name}</h3>
              <p>
                #{selectedPatient._id.slice(-6)} | {selectedPatient.age} years,{" "}
                {selectedPatient.gender}
              </p>
            </div>
          </div>

          {/* ================= Vital Signs ================= */}
          <h4 style={{ marginBottom: "15px" }}>Vital Signs</h4>

          <div className="vitals-grid">
            <div className="vital-item">
              <div className="vital-label">Blood Pressure</div>
              <input
                type="text"
                className="vital-input"
                name="bp"
                placeholder="120/80"
                value={assessmentData?.vitals?.bp}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">Heart Rate</div>
              <input
                type="text"
                className="vital-input"
                name="heartRate"
                placeholder="72 bpm"
                value={assessmentData.vitals?.heartRate}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">Temperature</div>
              <input
                type="text"
                className="vital-input"
                name="temperature"
                placeholder="98.6°F"
                value={assessmentData.vitals?.temperature}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">Respiratory Rate</div>
              <input
                type="text"
                className="vital-input"
                name="respRate"
                placeholder="16/min"
                value={assessmentData.vitals?.respRate}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">SpO2</div>
              <input
                type="text"
                className="vital-input"
                name="spo2"
                placeholder="98%"
                value={assessmentData.vitals?.spo2}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">Weight</div>
              <input
                type="text"
                className="vital-input"
                name="weight"
                placeholder="75 kg"
                value={assessmentData.vitals?.weight}
                onChange={handleVitalsChange}
              />
            </div>

            <div className="vital-item">
              <div className="vital-label">Height</div>
              <input
                type="text"
                className="vital-input"
                name="height"
                placeholder="175 cm"
                value={assessmentData.vitals?.height}
                onChange={handleVitalsChange}
              />
            </div>
            <div className="vital-item">
              <div className="vital-label">Blood Group</div>
              <select
                className="vital-input"
                name="bloodgroup"
                value={assessmentData?.vitals?.bloodgroup || ""}
                onChange={handleVitalsChange}
              >
                <option value="">Blood Group</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>

            </div>
          </div>

          {/* ================= Text Sections ================= */}
          <div className="form-group">
            <label>Chief Complaint *</label>
            <textarea
              name="complaint"
              placeholder="Describe the patient's main symptoms and duration"
              value={assessmentData.complaint}
              onChange={handleTextChange}
              required
            />
          </div>

          {/* <div className="form-group">
      <label>Physical Examination Findings</label>
      <textarea
        name="physicalExam"
        placeholder="Findings from physical examination"
        value={assessmentData.physicalExam}
        onChange={handleTextChange}
      />
    </div> */}

          <div className="form-group">
            <label>Assessment Notes</label>
            <textarea
              name="notes"
              placeholder="Initial assessment and observations"
              value={assessmentData.notes}
              onChange={handleTextChange}
            />
          </div>
          <div className="file-upload-section">
            <div className='file-upload-section-heading'>
              <h3 style={{ marginBottom: '15px' }}>Upload Previous Medical Records</h3>
              <div>
                <div className='checkbox-div'>

                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={assessmentData.mergeWithExistingPatient}
                      onChange={(e) => setAssessmentData(prev => ({
                        ...prev,
                        mergeWithExistingPatient: e.target.checked
                      }))}
                    />
                    <span>Merge with existing patient</span>
                  </label>
                </div>

                <select
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  style={{ width: "150px", height: "30px", color: "black", borderRadius: "10px", padding: "5px", border: "0.3px solid lightgray", }} name="" id="category">

                  <option value="">Select Category</option>
                  <option value="Prescription">Prescription</option>
                  <option value="Blood test">Blood test related</option>
                  <option value="Xray">Xray</option>
                  <option value="MRI & CT Scan">MRI & CT Scan</option>
                  <option value="Other">Other</option>
                </select>
                {!categoryName && (
                  <p style={{
                    fontSize: '12px',
                    color: 'orange',
                    boxShadow: "1px"

                  }}>Pleae Select Cateogry First</p>
                )}
              </div>

            </div>



            <div onClick={openFileDialog} className="file-upload-box" id="fileUploadBox">

              <i className="fas fa-cloud-upload-alt"><FontAwesomeIcon icon={faCloudUploadAlt} /></i>

              <p>Click to upload or drag and drop</p>
              <span>Supports PDF, JPG, PNG (Max 10MB each)</span>
            </div>
            <input type="file"
              ref={FileinputRef}
              multiple
              accept='.pdf,.jpg,.jpeg,.png'
              style={{ display: "none" }}
              onChange={(e) => {
                const files = Array.from(e.target.files);
                setFiles((prev) => [
                  ...prev,
                  { category: categoryName, files },
                ]);

                setCategoryName("")
              }}
            />
            <div className="uploaded-files">
              {files.length > 0 && (
                <div className="uploaded-docs">
                  <h4>Uploaded Documents:</h4>
                  <br />

                  {files.map((obj, index) => (
                    <div key={index}>
                      <h5>{obj?.category}</h5>

                      {obj?.files?.map((file, i) => (
                        <div
                          key={i}
                          style={{ display: "flex", alignItems: "center", justifyContent: 'center' }}
                        >
                          <p>✓ {file.name || file} (Processing)</p>

                          <i
                            className="ri-close-fill"
                            style={{ cursor: "pointer", color: "red", fontSize: "20px", marginLeft: 8 }}
                            onClick={() => {
                              setFiles(prev =>
                                prev.map((item, idx) => {
                                  if (idx !== index) return item;

                                  return {
                                    ...item,
                                    files: item.files.filter((_, fileIndex) => fileIndex !== i)
                                  };
                                })
                              );
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  ))}


                </div>
              )}
            </div>
          </div>
          {/* <div className="form-group">
            <label>Relevant Medical History</label>
            <textarea
              name="medicalHistory"
              placeholder="Any relevant medical history for current complaint"
              value={assessmentData.medicalHistory}
              onChange={handleTextChange}
            />
          </div> */}

          {/* ================= Actions ================= */}

          {selectedPatient?.pastDocumentSummary && (
            <div className='form-group'>
              <label>Patient Summary</label>
              <div className="ps-card">
                {/* Important Points */}
                <div className="ps-imp-points">
                  <p className="ps-section-header">Important Points:</p>
                  <ul className="ps-imp-points-body">
                    {selectedPatient?.pastDocumentSummary?.snapshot?.importantPoints.map((f, i) => (
                      <li key={i} className="ps-imp-point">
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                {/* Flags */}
                <div className="ps-flags">
                  <p className="ps-section-header">Flags:</p>
                  <ul className="ps-flags-body">
                    {selectedPatient?.pastDocumentSummary?.snapshot?.flags.map((f, i) => (
                      <li key={i} className={`ps-flag-card ${f.level}`}>
                        {f.message}
                      </li>
                    ))}
                  </ul>
                </div>


              </div>

            </div>
          )}


          <div
            className="form-group"
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "15px",
              marginTop: "30px"
            }}
          >
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setShowForm(false);
                setSelectedPatient(null);
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="btn btn-primary"
              disabled={intiLoading}
              onKeyDown={(e) => {
                console.log("wwww", e);

                if (e.key === "Enter") {
                  e.preventDefault();
                  console.log("call");
                  // form submit / newline prevent
                  handleSaveIntialAssement(
                    selectedPatient._id
                  );
                }
              }}
              onClick={() =>
                handleSaveIntialAssement(selectedPatient._id)
              }
            >
              {intiLoading ? (
                <>
                  <span className="spinner" /> Submitting...
                </>
              ) : (
                "Submit Assessment"
              )}
            </button>

          </div>
        </div>
      )}


    </div>
  );
};

export default Initialassessment;