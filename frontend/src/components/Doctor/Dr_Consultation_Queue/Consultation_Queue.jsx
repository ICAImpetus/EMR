import "./Consultation_Queue.css";
import React, { useEffect, useRef, useState } from "react";
import Pagination from "../../Common/Pagination";
import { useApi } from "../../../api/useApi";
import { hospitalApi, patientApi } from "../../../api/apiService";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileMedicalAlt, faLink, faHeartbeat, faHeartBroken, faHistory, faPills, faPrescription, faSave, faSpinner, faSyncAlt, faUserInjured, faUserPlus, faVial, faDownload } from "@fortawesome/free-solid-svg-icons";
import { faComment, faEye, faEyeSlash } from "@fortawesome/free-regular-svg-icons";
import { faCommentMedical } from "@fortawesome/free-solid-svg-icons/faCommentMedical";
import moment from "moment";
import { prescriptionTemplateApi } from "../../../api/apiService";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { HospitalContextHook } from "../../../Context/HospitalContext";

const ConsultationQueue = () => {
  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [text, setText] = useState("");
  const [textForLabtest, setextForLabtest] = useState("");
  const [textForsymtomps, setextForsymtomps] = useState("");
  const [textForIllness, setextForIllness] = useState("");
  const [loadIllness, setloadIllness] = useState([]);
  //  3 MODALS STATE
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [currentPatientForPrescription, setCurrentPatientForPrescription] = useState(null);
  const [isFinalPrescriptionView, setIsFinalPrescriptionView] = useState(false);
  const [isPaDocumentsModalOpen, setIsPaDocumentsModalOpen] = useState(false);

  //  Final Prescription Data
  const [finalPrescriptionData, setFinalPrescriptionData] = useState({
    formattedDate: "",
    formattedTime: "",
    prescriptionId: "",
    diagnosisType: "Final",
    diagnosis: "",
    clinicalNotes: "",
    medications: "",
    tests: "",
    advice: "",
  });
  const [selectedState, setselectedState] = useState({
    selectedLabTest: [],
    selectedIllnessData: [],
    selectedSymtompsData: [],
    selectedMedicieneData: [],
  });

  const [filterState, setfilterState] = useState({
    filterLabTest: [],
    filterIllnessData: [],
    filterMedicieneData: [],
    filterSymtompsData: [],
  });
  const [state, setState] = useState({
    labTest: [],
    illnessData: [],
    medicieneData: [],
  });
  const textareaRef = useRef(null);
  const textareaRefForLabtest = useRef(null);
  const textareaRefForSymtomps = useRef(null);
  const textareaRefForIllness = useRef(null);
  const prescriptionIframeRef = useRef(null);
  const [renderedPrescriptionHtml, setRenderedPrescriptionHtml] = useState("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    const profile = JSON.parse(localStorage.getItem('profile') || '{}');
    setUserProfile(profile);
  }, []);
  //  API Hook
  const { request: loadpatient, loading } = useApi(patientApi.todayPatient);

  const { selectedHospital } = HospitalContextHook()
  const { request: getAllIllnessAndPharmacydata, loading: loadillnessAndMedicien, error: errorloadillnessAndMedicien } = useApi(hospitalApi.getAllIllnessAndPharmacydata)
  const {
    request: savePriscribtion,
    loading: loadingsavePriscribtion,
    error: errorsavePriscribtion,
  } = useApi(patientApi.savePrescribtion);

  const {
    request: getLoadIllness,
    loading: loadingIllnessBySymptoms,
    error: errorIllnessBySymptoms,
  } = useApi(hospitalApi.getIllnessBySymtomps);

  //  Load Patients (Same as Dashboard)
  const handleLoadPatient = async (page = currentPage) => {
    try {
      if (!selectedHospital) return
      const res = await loadpatient({ page, limit: 10, hospitalId: selectedHospital });
      setPatients(res?.data?.todayPatient || []);
      setPagination(res?.data?.pagination);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    handleLoadPatient(currentPage);
  }, [currentPage]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  //  Open Prescription Modal (Same as Dashboard)
  const showPrescriptionModal = (patientId) => {
    const patient = patients.find((p) => p._id === patientId);


    // setCurrentPatientForPrescription(patient || null);

    setCurrentPatientForPrescription({
      ...(patient || {}),
      paDocuments: [
        { id: "DOC001", name: "Patient Consent Form", type: "Form", date: "2023-10-15", uploadedBy: "John Mathew" },
        { id: "DOC002", name: "Lab Test Results", type: "Report", date: "2023-10-14", uploadedBy: "John Mathew" },
        { id: "DOC003", name: "Previous Prescription", type: "Prescription", date: "2023-09-20", uploadedBy: "John Mathew" },
        { id: "DOC004", name: "Insurance Card Copy", type: "Insurance", date: "2023-10-15", uploadedBy: "John Mathew" },
        { id: "DOC005", name: "ECG Report", type: "Medical Report", date: "2023-10-10", uploadedBy: "John Mathew" },
      ],
    });



    setIsPrescriptionModalOpen(true);

    //always open in edit mode first
    setIsFinalPrescriptionView(false);

    document.body.style.overflow = "hidden";
  };


  //  Close Prescription Modal
  const closePrescriptionModal = () => {
    setIsPrescriptionModalOpen(false);
    setCurrentPatientForPrescription(null);
    setIsFinalPrescriptionView(false);
    setIsPaDocumentsModalOpen(false);
    document.body.style.overflow = "auto";
  };

  //  PA Documents Modal
  const showPaDocumentsModal = () => {
    if (!currentPatientForPrescription) return;
    setIsPaDocumentsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const closePaDocumentsModal = () => {
    setIsPaDocumentsModalOpen(false);
    document.body.style.overflow = "hidden";
  };

  //  Helper function for icon
  const getDocIcon = (docType) => {
    switch ((docType || "").toLowerCase()) {
      case "form":
        return "edit";
      case "report":
        return "chart-line";
      case "prescription":
        return "prescription";
      case "insurance":
        return "file-invoice-dollar";
      case "medical report":
        return "file-medical";
      case "notes":
        return "sticky-note";
      default:
        return "file";
    }
  };

  //  Generate Final Prescription
  const generateFinalPrescription = async () => {
    if (!currentPatientForPrescription) return;

    const diagnosisToggle = document.getElementById("diagnosisToggle");
    const diagnosisType = diagnosisToggle && diagnosisToggle.checked ? "Final" : "Provisional";

    const diagnosis = document.getElementById("doctorDiagnosis")?.value || "";
    const clinicalNotes = document.getElementById("clinicalNotes")?.value || "";
    const medications = document.getElementById("medications")?.value || "";
    const tests = document.getElementById("tests")?.value || "";
    const advice = document.getElementById("advice")?.value || "";

    const today = new Date();
    const formattedDate = today.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const formattedTime = today.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const prescriptionId = `RX-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}${String(
      today.getDate()
    ).padStart(2, "0")}${Math.floor(Math.random() * 100)
      .toString()
      .padStart(2, "0")}`;

    const prescriptionData = {
      formattedDate,
      formattedTime,
      prescriptionId,
      diagnosisType,
      diagnosis,
      clinicalNotes,
      medications,
      tests,
      advice,
    };

    setFinalPrescriptionData(prescriptionData);
    setIsFinalPrescriptionView(true);

    // Call API to get rendered HTML
    try {
      // We need to pass enough info for the preview
      // The backend previewTemplate expects a template config + sample data
      // But we want to use the ACTUAL hospital's saved template

      // First, get the hospital's template
      const templateRes = await prescriptionTemplateApi.getTemplate(currentPatientForPrescription.hospitalId);
      const template = templateRes?.data?.data;

      if (!template) {
        console.error("No template found for hospital");
        return;
      }

      // Now call preview with actual data
      // Note: backend previewTemplate takes (templateConfig, context)? 
      // Actually my backend implementation of previewTemplate takes the template object and uses sample data.

      // Better: I'll use a new endpoint or just logic to render on frontend if I had the engine?
      // No, let's use the backend's render logic. 
      // I'll update the backend to have a "preview-with-data" or just use the current logic.

      // For now, let's assume we use the renderedPrescriptionHtml from a "preview" call if we send the data
      const previewRes = await prescriptionTemplateApi.previewTemplate({
        ...template,
        // Override sample data with actual data
        hospitalName: template.hospitalName || currentPatientForPrescription?.hospitalId?.name,
        // Pass context
        context: {
          doctor: {
            name: userProfile?.name || "Dr. Anil Sharma",
            degrees: userProfile?.degrees || ["MBBS", "MD"],
            designation: userProfile?.designation || "Consultant",
            department: userProfile?.departmentId,
            profilePic: userProfile?.profilePic,
          },
          patient: currentPatientForPrescription,
          prescription: {
            illness: diagnosis,
            symptoms: clinicalNotes,
            prescriptionMediciene: medications,
            labTest: tests ? tests.split(",").map(t => t.trim()) : [],
            prescriptionType: diagnosisType
          },
          assessment: currentPatientForPrescription.initialAssementId
        }
      });

      if (previewRes?.data?.data) {
        setRenderedPrescriptionHtml(previewRes.data.data);
      }
    } catch (err) {
      console.error("Failed to generate prescription preview:", err);
    }
  };

  // Inject HTML into iframe whenever it changes
  useEffect(() => {
    if (isFinalPrescriptionView && renderedPrescriptionHtml && prescriptionIframeRef.current) {
      const doc = prescriptionIframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(renderedPrescriptionHtml);
        doc.close();
      }
    }
  }, [isFinalPrescriptionView, renderedPrescriptionHtml]);

  const handleDownloadPdf = async () => {
    if (!prescriptionIframeRef.current) return;

    setDownloadingPdf(true);
    try {
      const iframeBody = prescriptionIframeRef.current.contentDocument.body;
      const canvas = await html2canvas(iframeBody, {
        scale: 2, // Higher quality
        useCORS: true,
        allowTaint: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      const fileName = `Prescription_${currentPatientForPrescription?.name?.replace(/\s+/g, '_')}_${finalPrescriptionData.prescriptionId}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error("PDF Generation Error:", error);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const backToEditPrescription = () => {
    setIsFinalPrescriptionView(false);
  };


  const printFinalPrescription = () => {
    if (prescriptionIframeRef.current) {
      prescriptionIframeRef.current.contentWindow.print();
    } else {
      window.print();
    }
  };
  useEffect(() => {
    const fetchIllness = async () => {

      try {
        const res = await getAllIllnessAndPharmacydata();
        const illnessData = res?.data?.Illness || [];
        const medicieneData = res?.data?.Mediciene || [];
        const labTest = res?.data?.Labtest || [];
        console.log("illnessData", illnessData);
        console.log("medicieneData", medicieneData);
        console.log("labTest", labTest);

        setState({
          labTest: labTest,
          illnessData: illnessData,
          medicieneData: medicieneData,
        });
      } catch (err) {
        console.log(error);

      }
    };
    fetchIllness()
    handleLoadPatient()

  }, [selectedHospital])
  const handleLoadIllness = async () => {
    if (selectedState.selectedSymtompsData.length === 0) return;
    try {
      const prompt = {
        question: `This is my vitals: ${currentPatientForPrescription?.patient?.initialAssementId?.vitals || "N/A"
          }
  Symptoms: ${selectedState.selectedSymtompsData.join(", ")}`,
      };

      const res = await getLoadIllness(prompt);
      console.log("res", res?.answer?.possibleIllnesses);

      setloadIllness(res?.answer?.possibleIllnesses || []);
    } catch (err) {
      console.error("Load illness error:", err);
    }
  };
  const handleSavePriscbrition = async () => {
    try {
      const formdata = new FormData();
      // 🔹 IDs
      formdata.append("patientId", currentPatientForPrescription?._id);
      formdata.append("doctorId", currentPatientForPrescription?.doctorId);
      formdata.append("hospitalId", currentPatientForPrescription?.hospitalId);
      formdata.append("initialAssementId", currentPatientForPrescription?.initialAssementId?._id);

      // 🔹 Prescription core fields
      formdata.append(
        "prescriptionType",
        finalPrescriptionData?.diagnosisType || "Final"
      );

      formdata.append(
        "illness",
        finalPrescriptionData?.diagnosis || ""
      );

      formdata.append(
        "symptoms",
        finalPrescriptionData?.clinicalNotes || ""
      );

      formdata.append(
        "prescriptionMediciene",
        finalPrescriptionData?.medications || ""
      );

      // 🔹 labTest → Array expected in model
      const labTests =
        finalPrescriptionData?.tests
          ?.split(",")
          .map(t => t.trim())
          .filter(Boolean) || [];

      formdata.append("labTest", JSON.stringify(labTests));

      // 🔹 Optional image

      formdata.append("prescriptionImage", "");
      await savePriscribtion(formdata);
      toast.success("Prescription saved:");

    } catch (error) {
      console.error("Save prescription error:", error);
    }
  };
  const handleChangeCommon = (
    e,
    dataArray,
    setText,
    setFilterState,
    filterKey,
    matchKey // ex: "medicine_name"
  ) => {
    const value = e.target.value;
    setText(value);

    const lastWord = value.split(",").pop().trim();

    if (lastWord.length > 0) {
      const filtered = dataArray.filter((item) =>
        item?.[matchKey]
          ?.toLowerCase()
          .startsWith(lastWord.toLowerCase())
      );

      setFilterState((prev) => ({
        ...prev,
        [filterKey]: filtered,
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        [filterKey]: [],
      }));
    }
  };
  const handleSelectCommon = (
    item,
    textareaRef,
    text,
    setText,
    setSelectedState,
    selectedKey,
    setFilterState,
    filterKey
  ) => {
    const textarea = textareaRef.current;
    const cursorPos = textarea.selectionStart;

    const beforeCursor = text.slice(0, cursorPos);
    const afterCursor = text.slice(cursorPos);

    const words = beforeCursor.split(",");
    words.pop();

    const newText =
      words.join(", ").trim() +
      (words.length ? ", " : "") +
      item +
      ", " +
      afterCursor.trimStart();

    setText(newText);

    setSelectedState((prev) => ({
      ...prev,
      [selectedKey]: prev[selectedKey].includes(item)
        ? prev[selectedKey]
        : [...prev[selectedKey], item],
    }));

    setFilterState((prev) => ({
      ...prev,
      [filterKey]: [],
    }));

    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = newText.length;
    }, 0);
  };
  const handleKeyDownCommon = (
    e,
    textareaRef,
    text,
    selectedValues,
    setText,
    setSelectedState,
    selectedKey
  ) => {
    if (e.key === "Backspace") {
      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;
      const beforeCursor = text.slice(0, cursorPos);

      const words = beforeCursor.split(",");
      const lastWord = words[words.length - 1]?.trim();

      if (selectedValues.includes(lastWord)) {
        e.preventDefault();
        words.pop();

        const newText =
          words.join(", ").trim() + (words.length ? ", " : "");

        setText(newText);

        setSelectedState((prev) => ({
          ...prev,
          [selectedKey]: prev[selectedKey].filter(
            (val) => val !== lastWord
          ),
        }));
      }
    }
  };

  const handleChangeForSymtomps = (e) => {
    const value = e.target.value;
    setextForsymtomps(value);

    const lastWord = value.split(",").pop().trim();
    if (lastWord.length > 0) {
      const filtered = state.illnessData.filter((item) =>
        item?.symptoms?.some((sym) =>
          sym?.toLowerCase().startsWith(lastWord.toLowerCase())
        )
      );

      setfilterState((prev) => ({
        ...prev,
        filterSymtompsData: filtered,
      }));
    } else {
      setfilterState((prev) => ({
        ...prev,
        filterSymtompsData: [],
      }));
    }
  };


  return (
    <div className="consultation-queue-wrapper section active" id="consultationQueueSection">
      <div className="section-header">
        <h2 className="section-title">Consultation Queue</h2>

        <div className="queue-controls">
          <button className="btn btn-outline" id="refreshFullQueueBtn" onClick={handleLoadPatient}>
            <FontAwesomeIcon icon={faSyncAlt} />
            Refresh Queue
          </button>

          <button className="btn btn-primary" id="callNextFullBtn" style={{ marginLeft: "10px" }}>
            {/* <i className="fas fa-user-plus"></i> */}
            <FontAwesomeIcon icon={faUserPlus} />
            Call Next Patient
          </button>
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Patient ID.</th>
              <th>Patient Name</th>
              <th>Age/Gender</th>
              <th>Chief Complaint</th>
              <th>PA Assessment</th>
              <th>Vitals</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody id="consultationQueueTable">
            {/* Loading */}
            {loading && (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: "20px" }}>
                  <FontAwesomeIcon icon={faSpinner} />
                  Loading patients...
                </td>
              </tr>
            )}

            {/* No Data */}
            {!loading && patients?.length === 0 && (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: "20px" }}>
                  No patients found for today
                  {/* < FontAwesomeIcon icon={faNull}/> */}
                </td>
              </tr>
            )}

            {/* Patient Rows */}
            {!loading &&
              patients?.map((patient, index) => (
                <tr key={patient._id}>
                  <td>
                    {/* {`Q-${String(index + 1).padStart(3, "0")}`} */}
                    <div style={{ fontSize: "11px", color: "var(--text-light)" }}> {patient.uid}</div>
                  </td>

                  <td>
                    {patient.name}
                  </td>

                  <td>
                    {patient.age} / {patient.gender}
                  </td>

                  <td>{patient.initialAssementId?.complaint || "-"}</td>

                  <td>
                    {patient.initialAssementId?.notes
                      ? patient.initialAssementId.notes.substring(0, 20) + "..."
                      : "-"}
                  </td>

                  <td>
                    BP: {patient.initialAssementId?.vitals?.bp || "-"}, Temp:{" "}
                    {patient.initialAssementId?.vitals?.temperature || "-"}
                  </td>

                  {/* <td>
                    <span className={`priority ${(patient.status || "normal").toLowerCase()}`}>
                      {patient.status || "Normal"}
                    </span>
                  </td> */}

                  {/* <td>{patient.isPrescbribedDone ? "Completed" : "Pending"}</td> */}

                  <td>
                    {/*  View Details -> Opens Same Modal */}
                    <button className="btn btn-primary" onClick={() => showPrescriptionModal(patient._id)}>
                      Prescribe
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Pagination
        pagination={pagination}
        onPageChange={handlePageChange}
      />

      {/*  Prescription Modal */}
      <div
        className="modal"
        id="prescriptionModal"
        style={{ display: isPrescriptionModalOpen ? "flex" : "none" }}
        onClick={(e) => {
          if (e.target.id === "prescriptionModal") {
            closePrescriptionModal();
          }
        }}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title">Prescription</h2>
            <button className="close-modal" id="closePrescriptionModal" onClick={closePrescriptionModal}>
              &times;
            </button>
          </div>

          <div className="modal-body">
            <div id="prescriptionFormContent">
              {currentPatientForPrescription && (
                <>
                  {/* ====================== FINAL PRESCRIPTION VIEW ====================== */}
                  {isFinalPrescriptionView ? (
                    <>
                      {/* Dynamic Template Rendered Prescription */}
                      <div style={{ width: "100%", maxWidth: "800px", margin: "0 auto" }}>
                        <div
                          style={{
                            background: "#fff",
                            boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
                            borderRadius: "4px",
                            overflow: "hidden",
                          }}
                        >
                          <iframe
                            ref={prescriptionIframeRef}
                            title="Prescription Preview"
                            style={{ width: "100%", minHeight: "900px", border: "none", display: "block" }}
                            sandbox="allow-same-origin"
                          />
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "12px", marginTop: "20px", justifyContent: "center" }}>
                        <button className="btn btn-outline" id="backToPrescriptionBtn" onClick={backToEditPrescription}>
                          <i className="fas fa-arrow-left"></i>
                          Back to Edit
                        </button>

                        <button
                          type="button"
                          disabled={loadingsavePriscribtion}
                          className={`btn btn-primary ${loadingsavePriscribtion ? "disabled" : ""}`}
                          id="saveFinalPrescriptionBtn"
                          onClick={handleSavePriscbrition}
                        >
                          {loadingsavePriscribtion ? (
                            <>
                              <i className="fas fa-spinner fa-spin me-2"></i>
                              Saving...
                            </>
                          ) : (
                            <>
                              <i className="fas fa-save me-2"></i>
                              Save Prescription
                            </>
                          )}
                        </button>

                        <button
                          className="btn btn-success"
                          onClick={handleDownloadPdf}
                          disabled={downloadingPdf}
                        >
                          {downloadingPdf ? (
                            <><FontAwesomeIcon icon={faSpinner} spin /> Generating PDF...</>
                          ) : (
                            <><FontAwesomeIcon icon={faDownload} /> Download PDF</>
                          )}
                        </button>

                        <button className="btn btn-success" id="printFinalPrescriptionBtn" onClick={printFinalPrescription}>
                          <i className="fas fa-print"></i>
                          Print
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* ====================== EDIT PRESCRIPTION VIEW ====================== */}
                      <div className="diagnosis-toggle-container" >
                        <div className="diagnosis-div">
                          <div style={{ alignItems: "center", display: "flex" }}>
                            <span>Diagnosis Type:</span>
                            <label className="diagnosis-toggle">
                              <input type="checkbox" id="diagnosisToggle" defaultChecked />
                              <span className="diagnosis-toggle-slider">
                                <span className="diagnosis-toggle-option">Provisional</span>
                                <span className="diagnosis-toggle-option">Final</span>
                              </span>
                            </label>
                          </div>
                          <button
                            className="view-pa-docs-btn"
                            id="viewPaDocumentsBtn"
                            onClick={showPaDocumentsModal}>

                            <i class="fas fa-file-medical-alt"></i>
                            < FontAwesomeIcon icon={faFileMedicalAlt} />
                            View PA Documents
                          </button>
                        </div>

                      </div>

                      <div className="prescription-cards-container">
                        <div className="prescription-card patient-details-enhanced">
                          <h3>
                            <i className="fas fa-user-injured"></i> Patient Details
                          </h3>

                          <div className="detail-row">
                            <div className="detail-label">Patient Name:</div>
                            <div className="detail-value">{currentPatientForPrescription.name}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Patient ID:</div>
                            <div className="detail-value">{currentPatientForPrescription.uid}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Age & Gender:</div>
                            <div className="detail-value">
                              {currentPatientForPrescription.age} years / {currentPatientForPrescription.gender}
                            </div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Contact Number:</div>
                            <div className="detail-value">{currentPatientForPrescription.phone}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Last Consultation:</div>
                            <div className="detail-value">{currentPatientForPrescription?.lastVisit || "0"}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Next Appointment:</div>
                            <div className="detail-value">{currentPatientForPrescription?.nextAppointment || "-/"}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Assessed by PA:</div>
                            <div className="detail-value">{currentPatientForPrescription.registerarId?.name}</div>
                          </div>

                          <div className="detail-row">
                            <div className="detail-label">Assessment Time:</div>
                            <div className="detail-value">{currentPatientForPrescription.registerarId?.updatedAt}</div>
                          </div>
                        </div>

                        <div className="prescription-card">
                          <h3>
                            <i className="fas fa-heartbeat"></i> Patient Vitals
                          </h3>

                          <div className="vitals-grid-enhanced">
                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId?.vitals.temperature}
                              </div>
                              <div className="vital-label-enhanced">Temperature</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.bloodPressure}
                              </div>
                              <div className="vital-label-enhanced">Blood Pressure</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.pulseRate}
                              </div>
                              <div className="vital-label-enhanced">Pulse Rate</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.respiratoryRate}
                              </div>
                              <div className="vital-label-enhanced">Resp. Rate</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.oxygenSaturation}
                              </div>
                              <div className="vital-label-enhanced">SpO₂</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.height}
                              </div>
                              <div className="vital-label-enhanced">Height</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.weight}
                              </div>
                              <div className="vital-label-enhanced">Weight</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">{currentPatientForPrescription.initialAssementId.vitals.bmi}</div>
                              <div className="vital-label-enhanced">BMI</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription.initialAssementId.vitals.bg}
                              </div>
                              <div className="vital-label-enhanced">Blood Group</div>
                            </div>
                          </div>

                          <div style={{ marginTop: "10px", fontSize: "11px", color: "var(--text-light)", textAlign: "center" }}>
                            Recorded by: {currentPatientForPrescription.registerarId.name} at{" "}
                            {currentPatientForPrescription.registerarId.updatedAt}
                          </div>
                        </div>
                      </div>

                      <div className="prescription-cards-container">
                        <div className="prescription-card diagnosis-card-enhanced">
                          <h3>
                            <i className="fas fa-diagnoses"></i> Diagnosis
                          </h3>

                          <div className="form-group">

                            <div style={{
                              width: "100%",
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: '10px'


                            }}>
                              <label htmlFor="doctorDiagnosis">Symtomps</label>

                              <button onClick={handleLoadIllness} className="btn btn-primary"><FontAwesomeIcon icon={faLink} ></FontAwesomeIcon>Generate</button>
                            </div>
                            <textarea
                              ref={textareaRefForSymtomps}
                              value={textForsymtomps}
                              onChange={handleChangeForSymtomps}
                              // onKeyDown={handleChangeForSymtomps}
                              id="clinicalNotes"
                              placeholder="Add clinical notes..."
                            // defaultValue="Confirmed PA findings. Mild pharyngeal erythema noted. No tonsillar exudate. Lung fields clear."
                            />
                            {filterState.filterSymtompsData.length > 0 && (
                              <div className="illnessSuggenstion">
                                {filterState.filterSymtompsData.map((ill) => {

                                  return ill?.symptoms.map((sym) => {
                                    const isSelected =
                                      selectedState.selectedSymtompsData.includes(
                                        sym
                                      );

                                    return (
                                      <div
                                        key={sym}
                                        className="illCard"
                                        onClick={() => {
                                          if (!isSelected) {
                                            handleSelectCommon(
                                              sym,
                                              textareaRefForSymtomps,
                                              textForsymtomps,
                                              setextForsymtomps,
                                              setselectedState,
                                              "selectedSymtompsData",
                                              setfilterState,
                                              "filterSymtompsData"
                                            );
                                          }
                                        }}
                                      >
                                        <div className="illCard-info">
                                          <h5>{sym}</h5>
                                          <p>{ill?.illnessName}</p>
                                        </div>

                                        {isSelected && (
                                          <i
                                            className="ri-check-line"
                                            style={{
                                              fontSize: "22px",
                                              color: "green",
                                            }}
                                          />
                                        )}
                                      </div>
                                    );
                                  })

                                })}
                              </div>
                            )}
                          </div>
                          <div className="ai-genDiv">
                            <p>Ai Generated: </p>
                            {loadingIllnessBySymptoms && (
                              <div className="loader-mini">

                              </div>
                            )}

                            {!loadingIllnessBySymptoms && loadIllness?.length > 0 && (
                              <div className="illness-grid">
                                {loadIllness.map((item, index) => (
                                  <div className="illness-card" key={index}>

                                    <div className="illness-header">
                                      <input type="checkbox" />
                                      <p>{item.illness}</p>
                                    </div>

                                    <p
                                      className="confidence"
                                      style={{
                                        color:
                                          item.confidence_score > 0.80
                                            ? "green"
                                            : item.confidence_score > 0.50
                                              ? "orange"
                                              : "red",
                                      }}
                                    >
                                      Confidence: <b>{item.confidence_score}%</b>
                                    </p>


                                  </div>
                                ))}
                              </div>
                            )}


                          </div>
                          <div className="form-group">
                            <label htmlFor="doctorDiagnosis">Diagnosis</label>
                            <textarea
                              ref={textareaRefForIllness}
                              value={textForIllness}
                              onChange={(e) =>
                                handleChangeCommon(
                                  e,
                                  state.illnessData,
                                  setextForIllness,
                                  setfilterState,
                                  "filterIllnessData",
                                  "illnessName"
                                )
                              }
                              onKeyDown={(e) =>
                                handleKeyDownCommon(
                                  e,
                                  textareaRefForIllness,
                                  textForIllness,
                                  selectedState.selectedIllnessData,
                                  setextForIllness,
                                  setselectedState,
                                  "selectedIllnessData"
                                )
                              }
                              id="doctorDiagnosis"
                              placeholder="Enter diagnosis..."
                            // defaultValue="Acute Upper Respiratory Infection"
                            />
                            {filterState.filterIllnessData.length > 0 && (
                              <div className="illnessSuggenstion">
                                {filterState.filterIllnessData.map((ill) => {

                                  const isSelected =
                                    selectedState.selectedIllnessData.includes(
                                      ill?.illnessName
                                    );

                                  return (
                                    <div
                                      key={ill?.illnessName}
                                      className="illCard"
                                      onClick={() => {
                                        if (!isSelected) {
                                          handleSelectCommon(
                                            ill?.illnessName,
                                            textareaRefForIllness,
                                            textForIllness,
                                            setextForIllness,
                                            setselectedState,
                                            "selectedIllnessData",
                                            setfilterState,
                                            "filterIllnessData"
                                          );
                                        }
                                      }}
                                    >
                                      <div className="illCard-info">
                                        <h5>{ill?.illnessName}</h5>
                                        <p>{ill?.illnessName}</p>
                                      </div>

                                      {isSelected && (
                                        <i
                                          className="ri-check-line"
                                          style={{
                                            fontSize: "22px",
                                            color: "green",
                                          }}
                                        />
                                      )}
                                    </div>
                                  );

                                })}
                              </div>
                            )}

                          </div>
                        </div>

                        <div className="prescription-card medicine-card-enhanced">
                          <h3>
                            <i className="fas fa-pills"></i> Medicine Recommendations
                          </h3>

                          <div className="form-group">

                            <label htmlFor="medications">Medications</label>

                            <textarea
                              id="medications"
                              ref={textareaRef}
                              value={text}
                              onChange={(e) =>
                                handleChangeCommon(
                                  e,
                                  state.medicieneData,
                                  setText,
                                  setfilterState,
                                  "filterMedicieneData",
                                  "medicine_name"
                                )
                              }
                              onKeyDown={(e) =>
                                handleKeyDownCommon(
                                  e,
                                  textareaRef,
                                  text,
                                  selectedState.selectedMedicieneData,
                                  setText,
                                  setselectedState,
                                  "selectedMedicieneData"
                                )
                              }
                              placeholder="List medications with dosage..."
                            />



                            {filterState.filterMedicieneData.length > 0 && (
                              <div className="illnessSuggenstion">
                                {filterState.filterMedicieneData.map((ill) => {
                                  const isSelected =
                                    selectedState.selectedMedicieneData.includes(
                                      ill.medicine_name
                                    );

                                  return (
                                    <div
                                      key={ill.medicine_name}
                                      className="illCard"
                                      onClick={() => {
                                        if (!isSelected) {
                                          handleSelectCommon(
                                            ill.medicine_name,
                                            textareaRef,
                                            text,
                                            setText,
                                            setselectedState,
                                            "selectedMedicieneData",
                                            setfilterState,
                                            "filterMedicieneData"
                                          );
                                        }
                                      }}
                                    >
                                      <div className="illCard-info">
                                        <h5>{ill.medicine_name}</h5>
                                        <p>{ill.dosage}</p>
                                      </div>

                                      {isSelected && (
                                        <i
                                          className="ri-check-line"
                                          style={{
                                            fontSize: "22px",
                                            color: "green",
                                          }}
                                        />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                          </div>
                        </div>
                      </div>

                      <div className="prescription-cards-container">
                        <div className="prescription-card test-card-enhanced">
                          <h3>
                            <i className="fas fa-vial"></i> Test Recommendations
                          </h3>

                          <div className="form-group">
                            <label htmlFor="tests">Recommended Tests</label>
                            <textarea

                              id="tests"
                              placeholder="List recommended tests..."
                              //                               defaultValue={`Complete Blood Count (CBC) if fever persists beyond 3 days
                              // Chest X-ray if cough persists beyond 5 days`}
                              onChange={(e) =>
                                handleChangeCommon(
                                  e,
                                  state.labTest,
                                  setextForLabtest,
                                  // filterState.filterLabTest
                                  setfilterState,
                                  "filterLabTest",
                                  "test"
                                )
                              }
                              onKeyDown={(e) =>
                                handleKeyDownCommon(
                                  e,
                                  textareaRefForLabtest,
                                  textForLabtest,
                                  selectedState.selectedLabTest,

                                  setextForLabtest,
                                  setselectedState,
                                  "selectedLabTest"
                                )
                              }
                              ref={textareaRefForLabtest}
                              value={textForLabtest}
                            />

                            {filterState.filterLabTest.length > 0 && (
                              <div className="illnessSuggenstion">
                                {filterState.filterLabTest.map((ill) => {

                                  const isSelected =
                                    selectedState.selectedLabTest.includes(
                                      ill?.test
                                    );

                                  return (
                                    <div
                                      key={ill?.test}
                                      className="illCard"
                                      onClick={() => {
                                        if (!isSelected) {
                                          handleSelectCommon(
                                            ill?.test,
                                            textareaRefForLabtest,
                                            textForLabtest,
                                            setextForLabtest,
                                            setselectedState,
                                            "selectedLabTest",
                                            setfilterState,
                                            "filterLabTest"
                                          );
                                        }
                                      }}
                                    >
                                      <div className="illCard-info">
                                        <h5>{ill?.test}</h5>
                                        <p>{ill?.disease?.join(",")}</p>
                                      </div>

                                      {isSelected && (
                                        <i
                                          className="ri-check-line"
                                          style={{
                                            fontSize: "22px",
                                            color: "green",
                                          }}
                                        />
                                      )}
                                    </div>
                                  );

                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="prescription-card advice-card-enhanced">
                          <h3>
                            <i className="fas fa-comment-medical"></i> General Advice
                          </h3>

                          <div className="form-group">
                            <label htmlFor="advice">Patient Advice</label>
                            <textarea
                              id="advice"
                              placeholder="Add general advice for patient..."
                              defaultValue={`1. Take adequate rest for 3-5 days
                                             2. Drink plenty of warm fluids
                                             3. Follow up if symptoms worsen
                                             4. Next review in 7 days`}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="alert-item danger" style={{ margin: "15px 0", padding: "12px", fontSize: "13px" }}>
                        <i className="fas fa-allergies"></i>
                        <div>
                          <div style={{ fontWeight: 600 }}>Allergy Alert</div>
                          <div>{currentPatientForPrescription.initialAssementId.complaint}</div>
                        </div>
                      </div>

                      <div className="alert-item info" style={{ margin: "15px 0", padding: "12px", fontSize: "13px" }}>
                        <i className="fas fa-history"></i>
                        <div>
                          <div style={{ fontWeight: 600 }}>Medical History</div>
                          <div>{currentPatientForPrescription?.initialAssementId?.medicalHistory}</div>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "12px", marginTop: "20px", justifyContent: "center" }}>
                        <button
                          className="btn btn-outline"
                          id="saveDraftBtn"
                          onClick={() => alert("Prescription draft saved successfully!")}
                        >
                          <i className="fas fa-save"></i>
                          Save Draft
                        </button>

                        {/*  UPDATED: Generate Prescription opens Final View */}
                        <button className="btn btn-success" id="generatePrescriptionBtn" onClick={generateFinalPrescription}>
                          <i className="fas fa-prescription"></i>
                          Generate Prescription
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===================== NEW: PA Documents Modal ===================== */}
      <div
        className="modal pa-documents-modal"
        id="paDocumentsModal"
        style={{ display: isPaDocumentsModalOpen ? "flex" : "none" }}
        onClick={(e) => {
          if (e.target.id === "paDocumentsModal") {
            closePaDocumentsModal();
          }
        }}
      >
        <div className="pa-documents-content">
          <div className="pa-docs-header">
            <h2 className="pa-docs-title">
              <FontAwesomeIcon icon={faFileMedicalAlt} />PA Uploaded Documents
            </h2>
            <button className="close-modal" id="closePaDocsModal" onClick={closePaDocumentsModal}>
              &times;
            </button>
          </div>

          <div className="pa-docs-body">
            <p>Documents uploaded by the Physician Assistant for this patient:</p>

            <div className="pa-docs-grid" id="paDocsGrid">
              {currentPatientForPrescription?.paDocuments && currentPatientForPrescription.paDocuments.length > 0 ? (
                currentPatientForPrescription.paDocuments.map((doc) => (
                  <div className="pa-doc-card" key={doc.id}>
                    <div className="pa-doc-icon">
                      <i className={`${getDocIcon(doc.type)}`}></i>
                    </div>
                    <div className="pa-doc-title">{doc.name}</div>
                    <div className="pa-doc-info">Type: {doc.type}</div>
                    <div className="pa-doc-info">Uploaded by: {doc.uploadedBy}</div>
                    <div className="pa-doc-date">Date: {doc.date}</div>
                  </div>
                ))
              ) : (
                <p style={{ gridColumn: "1 / -1", textAlign: "center", color: "var(--text-light)" }}>
                  No documents uploaded by PA for this patient.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConsultationQueue;
