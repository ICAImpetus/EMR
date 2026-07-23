import React, { useEffect, useRef, useState } from 'react';
import "./NewPatientRegister.css"
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClipboard, faClipboardList, faCloudUploadAlt, faEdit, faEye, faFolder, faList, faScaleUnbalanced, faSyncAlt, faUserMd, faUserPlus } from "@fortawesome/free-solid-svg-icons";
import { faIdCard } from '@fortawesome/free-regular-svg-icons';
import { calculateAge, extractTextFromImage, indianStates, parseAadhaarText } from '../../../api/Ocr';
import { toast } from 'react-toastify';
import { useApi } from '../../../api/useApi';
import { authApi, patientApi } from '../../../api/apiService';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserContextHook } from '../../../Context/UserContext';
import { HospitalContextHook } from '../../../Context/HospitalContext';
import { IndianStatesWithDistricts } from '../../../utils/State';




const NewPatient = () => {

  const [categoryName, setCategoryName] = useState(null)

  const [files, setFiles] = useState([])
  const [aadhaarDoc, setAadhaarDoc] = useState([]);
  const [symtomps, setSymptopms] = useState([])
  const [selectedSymtomps, setselectedSymtomps] = useState([]);
  const [searchTermforsymtoms, setsearchTermforsymtoms] = useState("");
  const [filteredsymtomps, setfilteredsymtomps] = useState([]);
  const [assinDoc, setAssignDoc] = useState([]);
  const [loading, setLoading] = useState(false);
  const [patient, setPatient] = useState({
    name: "",
    age: "",
    gender: "",
    contact: "",
    state: "",
    city: "",
    permanentAddress: "",
    attendeeName: "",
    attendeePhone: "",
    doctorId: "",
    visitType: "consultation",
    files: [],
  });

  const location = useLocation();

  const editPatient = location.state?.patient || null;

  const { currentUser } = UserContextHook()
  const [isEditMode, setIsEditMode] = useState(false);

  const { selectedHospital } = HospitalContextHook()
  useEffect(() => {
    if (editPatient) {
      setIsEditMode(true);
      setPatient({
        name: editPatient.name || "",
        age: editPatient.age || "",
        gender: editPatient.gender || "",
        contact: editPatient.attendeePhone || "",
        state: editPatient.state || "",
        city: editPatient.city || "",
        permanentAddress: editPatient.permanentAddress || "",
        attendeeName: editPatient.attendeeName || "",
        attendeePhone: editPatient.attendeePhone || "",
        doctorId: editPatient.doctorId || "",
        visitType: editPatient.visitType || "consultation",
        files: editPatient.files || [],
      });
    }
  }, [editPatient]);

  const navigate = useNavigate()
  const FileinputRef = useRef(null)
  const AadharFileInputRef = useRef(null)

  useEffect(() => {

    if (!currentUser) {
      navigate("/login", { replace: true })
    }
    // console.log("prfie", profile)
    setAssignDoc(currentUser?.assignDoctors || [])
  }, [currentUser])

  const openFileDialog = (type = null) => {
    if (type && type === "addhar") {
      AadharFileInputRef.current.click();
    }
    else {
      FileinputRef.current.click();
    }

  }
  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...selectedFiles]);
  };

  const handleAddharFileChange = async (e) => {
    try {


      setLoading(true)
      const files = Array.from(e.target.files);

      if (files.length < 2) {
        toast.info("Please select only 2 files (Aadhaar Front & Back)");
        e.target.value = ""; // reset input
        return;
      }

      // Optional: size check (example 5MB each)
      for (let file of files) {
        if (file.size > 5 * 1024 * 1024) {
          toast.info("Each file should be less than 5MB");
          e.target.value = "";
          return;
        }
      }
      const combinedText = await extractTextFromImage(files)
      const parsed = await parseAadhaarText(combinedText);

      console.log("combinedText", combinedText);
      console.log("parsed", parsed);

      setPatient((prev) => ({
        ...prev,
        name: parsed.name,
        age: parsed.DOB ? calculateAge(parsed.DOB) : prev.age,
        gender: parsed.gender || prev.gender,
        permanentAddress: parsed.address || prev.permanentAddress,
        aadhaarNumber: parsed?.aadhaarNumber ? parsed?.aadhaarNumber : parsed?.aadhaarNumber,
        city: parsed.city,
        state: parsed.state,
        pinCode: parsed.pinCode,
      }));
      toast.success("Aadhaar details extracted successfully ");
      setAadhaarDoc(files)
    } catch (error) {
      toast.error("Error To Extract Details")

    }
    finally {
      setLoading(false)
    }

  };

  const handleChange = (key, value) => {
    setPatient((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const { request: registerPatient, loading: patientLoading, error: patientRegError } = useApi(patientApi.registerPatient)
  const { request: updatedPatient, loading: updatePatientLoading, error: updatepatientRegError } = useApi(patientApi.updatePatient)
  const { request: validateMobileNoApi, loading: validateMobileNoLoading, error: validateMobileNoError } = useApi(patientApi.validateMobileNo)
  const { request: fetchProfile, loading: fetchProfileLoading } = useApi(authApi.getProfile)

  const handleDoctorRefresh = async () => {
    if (!selectedHospital) return console.log("hospital not found");

    try {
      const res = await fetchProfile(selectedHospital);

      if (res?.data) {
        setAssignDoc(res?.data);
      }
    } catch (error) {
      console.error("Error refreshing doctors list:", error);
    }
  };

  // useEffect(() => {

  //   const fetchAllIllness = async () => {
  //     try {
  //       const res = await fetchSymtomps()
  //       setSymptopms(res?.data)
  //     } catch (error) {
  //       console.log(error);
  //     }
  //   }

  //   fetchAllIllness()

  // }, [])

  const handleRegisterPatient = async (e) => {
    e.preventDefault(); // correct spelling

    try {
      const formdata = new FormData();

      /* ================= FILES ================= */
      files.forEach((doc, index) => {
        formdata.append(`categories[${index}]`, doc.category);
        formdata.append(`fileCount[${index}]`, files.length);

        if (doc.files && Array.isArray(doc.files)) {
          doc.files.forEach((file) => {
            formdata.append("files", file);
          });
        }
      });

      /* ================= AADHAAR ================= */


      if (aadhaarDoc?.[0]) formdata.append("aadhaarFront", aadhaarDoc[0]);
      if (aadhaarDoc?.[1]) formdata.append("aadhaarBack", aadhaarDoc[1]);

      /* ================= PATIENT DATA ================= */
      Object.keys(patient).forEach((key) => {
        let value = patient[key];

        if (
          typeof value === "object" &&
          value !== null &&
          !(value instanceof File)
        ) {
          value = JSON.stringify(value);
        }

        formdata.append(key, value ?? "");
      });

      /* ================= API CALL ================= */
      const res = await registerPatient(formdata, { hospitalId: selectedHospital, refId: currentUser?.refId });
      toast.success("Patient Registered")

      // console.log("Patient Registered:", res);
      navigate("/pa/pa_initial_assessment")

    } catch (error) {
      console.error("Register Patient Error:", error);
    }
  };

  const handleUpdatePatient = async (e) => {
    e.preventDefault(); // correct spelling

    try {
      const formdata = new FormData();

      /* ================= FILES ================= */
      files.forEach((doc, index) => {
        formdata.append(`categories[${index}]`, doc.category);
        formdata.append(`fileCount[${index}]`, files.length);

        if (doc.files && Array.isArray(doc.files)) {
          doc.files.forEach((file) => {
            formdata.append("files", file);
          });
        }
      });

      /* ================= AADHAAR ================= */


      if (aadhaarDoc?.[0]) formdata.append("aadhaarFront", aadhaarDoc[0]);
      if (aadhaarDoc?.[1]) formdata.append("aadhaarBack", aadhaarDoc[1]);

      /* ================= PATIENT DATA ================= */
      Object.keys(patient).forEach((key) => {
        let value = patient[key];

        if (
          typeof value === "object" &&
          value !== null &&
          !(value instanceof File)
        ) {
          value = JSON.stringify(value);
        }

        formdata.append(key, value ?? "");
      });

      /* ================= API CALL ================= */

      formdata.append("patientId", editPatient?._id)
      const res = await updatedPatient(formdata);
      toast.success("Patient Updated")
      // console.log("Patient Registered:", res);
      navigate("/pa/pa_initial_assessment")

    } catch (error) {
      console.error("Update Patient Error:", error);
    }
  };

  // const handleChangeSymtomps = (e) => {
  //   const value = e.target.value;

  //   // split by comma
  //   const parts = value
  //     .split(",")
  //     .map((p) => p.trim())
  //     .filter(Boolean);

  //   // last part = search term
  //   const searchTerm = parts[parts.length - 1] || "";

  //   setsearchTermforsymtoms(searchTerm);

  //   if (!searchTerm) {
  //     setfilteredsymtomps([]);
  //     return;
  //   }

  //   const filtered = symtomps.filter((ill) =>
  //     ill.symptoms?.some((sym) =>
  //       sym.toLowerCase().includes(searchTerm.toLowerCase())
  //     )
  //   );

  //   setfilteredsymtomps(filtered);
  // };


  const handleValidateNumber = async (contactNumber) => {
    try {
      await validateMobileNoApi({
        hospitalId: selectedHospital,
        phone: contactNumber
      });
    } catch (error) {
      // Extract string message from error object
      const message = error?.response?.data?.message || error?.message || "Invalid mobile number";
      toast.error(message);
    }
  };

  useEffect(() => {
    const contact = patient?.contact?.trim() || "";

    // Validate only when length is exactly between 10 and 12 digits
    if (contact.length >= 10 && contact.length <= 12) {
      // Debounce API call by 500ms so it doesn't trigger repeatedly while typing
      const timer = setTimeout(() => {
        handleValidateNumber(contact);
      }, 500);

      return () => clearTimeout(timer); // Cleanup timer if user types another digit quickly
    }
  }, [patient?.contact, selectedHospital]);

  const handleStateChange = (e) => {
    const selectedState = e.target.value;
    handleChange("state", selectedState);
    handleChange("city", ""); // Reset city when state changes
  };

  const availableCities = patient?.state ? IndianStatesWithDistricts[patient.state] || [] : [];
  useEffect(() => {
    const error = updatepatientRegError || patientRegError || null;
    if (error) {
      toast.error(error)
    }
  })


  if (loading) {
    return <div style={{
      display: 'flex',
      justifyContent: 'center',
      gap: '10px'
    }} >
      <p>Extracting Details</p>
      <div className='loader-mini'>

      </div>
    </div>
  }
  return (
    <div className="section active" id="newPatientSection">
      <div className="section-header">
        <h2 className="section-title">New Patient Registration </h2>
        <button className="btn btn-outline" id="scanAadharBtn">
          <FontAwesomeIcon icon={faIdCard} /> Scan Aadhar Card
        </button>
      </div>

      <div className="patient-details">
        <form id="newPatientForm" onSubmit={(e) => {
          e.preventDefault();
          isEditMode
            ? handleUpdatePatient(e)
            : handleRegisterPatient(e);
        }}>
          {/* Aadhar Scan Section */}
          <div onClick={() => openFileDialog("addhar")} className="aadhar-scan" id="aadharScanBtnSection">
            <i className=" fa-id-card"><FontAwesomeIcon icon={faIdCard} /></i>
            <p>Scan Aadhar Card to Auto-fetch Patient Details</p>
            <span>Click here or use scanner to capture Aadhar details</span>
            <input
              type="file"
              ref={AadharFileInputRef}
              accept=".pdf,.jpg,.jpeg,.png"
              multiple
              style={{ display: "none" }}
              onChange={handleAddharFileChange}
            />
            <div className="uploaded-files">
              {aadhaarDoc && aadhaarDoc?.length > 0 && aadhaarDoc?.map((file, index) => (
                <p key={index}>{file.name}</p>
              ))}
            </div>
          </div>


          <div
            className="patient-preview"
            id="patientPreview"
            style={{ display: 'none' }}
          >
            <h3>Patient Details from Aadhar</h3>
            <div className="preview-grid">
              <div className="preview-item">
                <label>Full Name</label>
                <p id="previewName">Rajesh Kumar</p>
              </div>
              <div className="preview-item">
                <label>Date of Birth</label>
                <p id="previewDOB">15-08-1981</p>
              </div>
              <div className="preview-item">
                <label>Gender</label>
                <p id="previewGender">Male</p>
              </div>
              <div className="preview-item">
                <label>Aadhar Number</label>
                <p id="previewAadhar">XXXX-XXXX-1234</p>
              </div>
            </div>
          </div>

          <div className='patient-detail-heading'>
            <h3 style={{ marginBottom: '20px' }}>Patient Information</h3>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="patientName">Full Name *</label>
              <input
                onChange={(e) => handleChange("name", e.target.value)}
                value={patient?.name}
                type="text"
                id="patientName"
                className="form-control"
                placeholder="Enter patient full name"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="patientAge">Age *</label>
              <input
                onChange={(e) => handleChange("age", e.target.value)}
                value={patient?.age}
                type="number"
                id="patientAge"
                className="form-control"
                placeholder="Age"
                min="0"
                max="120"
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="patientGender">Gender *</label>
              <select
                onChange={(e) => handleChange("gender", e.target.value)}
                value={patient?.gender}
                id="patientGender" className="form-control" required defaultValue="">
                <option value="" disabled>Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="patientPhone">Contact Number *</label>
              <input
                onChange={(e) => handleChange("contact", e.target.value)}
                value={patient?.contact}
                type="tel"
                id="patientPhone"
                className="form-control"
                placeholder="+91 00000 00000"
                required
              />
            </div>
          </div>

          <div className="form-row">
            {/* STATE SELECTOR WITH SEARCH */}
            <div className="form-group">
              <label htmlFor="patientState">State *</label>
              <input
                list="state-options"
                id="patientState"
                className="form-control"
                placeholder="Search & Select State"
                value={patient?.state || ""}
                onChange={handleStateChange}
                required
              />
              <datalist id="state-options">
                {Object.keys(IndianStatesWithDistricts).map((state, index) => (
                  <option key={index} value={state} />
                ))}
              </datalist>
            </div>

            {/* CITY SELECTOR WITH SEARCH */}
            <div className="form-group">
              <label htmlFor="patientCity">City / District *</label>
              <input
                list="city-options"
                id="patientCity"
                className="form-control"
                placeholder={patient?.state ? "Search & Select City" : "Select State First"}
                value={patient?.city || ""}
                onChange={(e) => handleChange("city", e.target.value)}
                disabled={!patient?.state} // Disabled until a state is selected
                required
              />
              <datalist id="city-options">
                {availableCities.map((city, index) => (
                  <option key={index} value={city} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="patientAddress">Address</label>
            <textarea
              onChange={(e) => handleChange("permanentAddress", e.target.value)}
              value={patient?.permanentAddress}
              id="patientAddress"
              className="form-control"
              placeholder="Enter patient address"
              rows="3"
            ></textarea>
          </div>

          {/* Emergency Contact Fields */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="emergencyName">Emergency Contact Name</label>
              <input
                onChange={(e) => handleChange("attendeeName", e.target.value)}
                value={patient?.attendeeName}
                type="text"
                id="emergencyName"
                className="form-control"
                placeholder="Emergency contact person name"
              />
            </div>
            <div className="form-group">
              <label htmlFor="emergencyPhone">Emergency Contact Number</label>
              <input
                onChange={(e) => handleChange("attendeePhone", e.target.value)}
                value={patient?.attendeePhone}
                type="tel"
                id="emergencyPhone"
                className="form-control"
                placeholder="Emergency contact phone number"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="consultingDoctor">Consulting Doctor *</label>
              <select
                onFocus={handleDoctorRefresh}
                onChange={(e) => handleChange("doctorId", e.target.value)}
                value={patient?.doctorId}
                id="consultingDoctor" className="form-control" required defaultValue="">
                <option value="" disabled>Select Doctor</option>

                {fetchProfileLoading && (
                  <option disabled key={0} >Loading....</option>
                )}
                {!fetchProfileLoading && assinDoc?.length > 0 && (
                  assinDoc?.map((doc, index) => {
                    return <option key={index} value={doc._id}>{`${doc.name}`}</option>
                  })
                )}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="visitType">Visit Type</label>
              <select
                onChange={(e) => handleChange("visitType", e.target.value)}
                value={patient?.visitType}
                id="visitType" className="form-control" defaultValue="consultation">
                <option value="consultation">Consultation</option>
                <option value="followup">Follow Up</option>
              </select>
            </div>
          </div>

          {/* <div className="form-group">
            <div className='form-group-heading'>
              <label htmlFor="patientHistory">Medical History Summary</label>
              <div>
                <input type="search" placeholder="Search & add symptoms..." onChange={handleChangeSymtomps} value={searchTermforsymtoms} />
                {filteredsymtomps.length > 0 && searchTermforsymtoms.trim() !== "" && (
                  <div className="illnessSuggenstion">
                    {filteredsymtomps.map((ill, i) =>
                      ill.symptoms?.map((sym, index) => {
                        return (
                          <div
                            key={`${i}-${index}`}
                            className="illCard"
                            onClick={() => {
                              setselectedSymtomps((prev) => [...prev, sym]);
                              setsearchTermforsymtoms("");
                              setfilteredsymtomps([]);
                            }}
                          >
                            <div>
                              <h5>{sym}</h5>
                              <p>{ill?.illnessName}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

            </div>


            <div
              id="patientHistory"
              className="form-control-show-sym"
            >
              {console.log(
                "sum", selectedSymtomps)
              }
              {selectedSymtomps.length > 0 && (
                selectedSymtomps.map((sym, index) => {
                  // console.log(sym);

                  return <p key={index}>{sym} </p>
                })
              )}
            </div>
          </div> */}

          {/* File Upload Section */}
          <div className="file-upload-section">
            <div className='file-upload-section-heading'>
              <h3 style={{ marginBottom: '15px' }}>Upload Previous Medical Records</h3>
              <div>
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

          <div
            // className="form-group1"
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '15px',
              marginTop: '30px'
            }}
          >
            <button type="button" className="btn btn-outline" id="cancelPatientBtn">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={patientLoading || updatePatientLoading}
            >
              {(patientLoading || updatePatientLoading) ? (
                <div className="loader-mini" />
              ) : (
                isEditMode ? "Update Patient" : "Register Patient"
              )}
            </button>

          </div>

        </form>
      </div >
    </div >
  );
};

export default NewPatient;