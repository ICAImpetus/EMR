import React, { useEffect, useRef, useState } from "react";
import "./Dashboard.css";
import { useApi } from "../../../api/useApi";
import { doctorApi, prescriptionTemplateApi } from "../../../api/apiService";
import { toast } from "react-toastify";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClock, faLink, faFileMedicalAlt, faPrescription, faRupeeSign, faStethoscope, faSyncAlt, faUserPlus } from "@fortawesome/free-solid-svg-icons";
import { useNavigate } from "react-router-dom";
import { HospitalContextHook } from "../../../Context/HospitalContext";

const DashboardComponent = () => {
  const [text, setText] = useState("");
  const [textForLabtest, setextForLabtest] = useState("");
  const [textForsymtomps, setextForsymtomps] = useState("");
  const [textForIllness, setextForIllness] = useState("");
  const [showRevenue, setShowRevenue] = useState(true);
  const [patients, setPatients] = useState([]);
  const [metrices, setMetrices] = useState(null)
  const [loadIllness, setloadIllness] = useState([]);
  const [isImageOpen, setisImageOpen] = useState(null)
  const [diagnosisType, setDiagnosisType] = useState("Provisional");
  const [callingNext, setCallingNext] = useState(false);
  const [state, setState] = useState({
    labTest: [],
    illnessData: [],
    medicieneData: [],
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
  const textareaRef = useRef(null);
  const textareaRefForLabtest = useRef(null);
  const textareaRefForSymtomps = useRef(null);
  const textareaRefForIllness = useRef(null);

  //  Modal State
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [currentPatientForPrescription, setCurrentPatientForPrescription] = useState(null);
  //  NEW: Form view OR Final view (same modal)
  const [isFinalPrescriptionView, setIsFinalPrescriptionView] = useState(false);
  //  NEW: PA Documents Modal State
  const [isPaDocumentsModalOpen, setIsPaDocumentsModalOpen] = useState(false)
  //  NEW: Final Prescription Data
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

  const [loadingAsk, setLoadingAsk] = useState(false);
  const [loadingSummarize, setLoadingSummarize] = useState(false);

  const [prescriptionTemplate, setPrescriptionTemplate] = useState(null);

  useEffect(() => {
    const fetchPrescriptionTemplate = async () => {
      try {
        const profile = JSON.parse(localStorage.getItem('profile') || '{}');
        const hId = currentPatientForPrescription?.hospitalId || profile.hospitalId;
        if (hId && prescriptionTemplateApi) {
          const res = await prescriptionTemplateApi.getTemplate(hId);
          if (res?.data?.data) {
            setPrescriptionTemplate(res.data.data);
          } else if (res?.data) {
            setPrescriptionTemplate(res.data);
          }
        }
      } catch (err) {
        console.error("Failed to load prescription template:", err);
      }
    };
    if (currentPatientForPrescription || !prescriptionTemplate) {
      fetchPrescriptionTemplate();
    }
  }, [currentPatientForPrescription]);

  const navigate = useNavigate()

  const { selectedHospital } = HospitalContextHook()

  const { request: loadpatient, loading, error } = useApi(doctorApi.loadPatient)
  const { request: getAllIllnessAndPharmacydata, loading: loadillnessAndMedicien, error: errorloadillnessAndMedicien } = useApi(doctorApi.getAllIllnessAndPharmacydata)
  const {
    request: savePriscribtion,
    loading: loadingsavePriscribtion,
    error: errorsavePriscribtion,
  } = useApi(doctorApi.savePrescribtion);

  const {
    request: getLoadIllness,
    loading: loadingIllnessBySymptoms,
    error: errorIllnessBySymptoms,
  } = useApi(doctorApi.getIllnessBySymtomps);

  const {
    request: summarizePatient,
    loading: loadingOldSummary,
  } = useApi(doctorApi.summarizePatient);

  const { request: summarizePatientDirect } = useApi(doctorApi.summarizePatientDirect);
  const { request: savePatientSummary } = useApi(doctorApi.savePatientSummary);


  const handleLoadIllness = async () => {
    // Check if there is either selected symptoms or manual notes
    if (selectedState.selectedSymtompsData.length === 0 && !textForsymtomps?.trim()) {
      toast.warn("Please select symptoms or write clinical notes first");
      return;
    }

    try {
      const vitals = currentPatientForPrescription?.initialAssementId?.vitals;

      const formattedVitals = vitals
        ? `BP: ${vitals.bp || "N/A"}, Pulse: ${vitals.pulse || "N/A"}, Temp: ${vitals.temperature || "N/A"}, SpO2: ${vitals.spo2 || "N/A"}`
        : "N/A";

      const historyText = currentPatientForPrescription?.pastDocumentSummary?.snapshot?.importantPoints?.join(". ") || "No significant history";
      const symptomsText = `Symptoms: ${selectedState.selectedSymtompsData.join(", ")} ${textForsymtomps || ""}. Vitals: ${formattedVitals}. History: ${historyText}`;

      console.log("Simplified prompt sent to /ask:", symptomsText);

      setLoadingAsk(true);
      toast.info("Consulting AI for diagnosis based on vitals and symptoms...");

      // Call Render API via native fetch matching Swagger EXACTLY
      const askUrl = import.meta.env.VITE_RAG_ASK_URL || "https://disease-rag-api-2.onrender.com/ask";

      const formData = new URLSearchParams();
      formData.append('symptoms', symptomsText);

      const directResponse = await fetch(askUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body: formData
      });

      if (!directResponse.ok) {
        throw new Error(`RAG /ask API responded with status ${directResponse.status}`);
      }

      const res = await directResponse.json();
      console.log("Direct RAG /ask Response (Native Fetch):", res);

      // Flexible extraction: check root, .prediction, .answer, or .data
      const data = res?.prediction || res?.answer || res?.data || res;
      const illnesses = data?.possibleIllnesses || data?.possible_illnesses || (Array.isArray(data) ? data : []);

      if (illnesses.length > 0) {
        toast.success(`Generated ${illnesses.length} potential diagnoses`);
      } else {
        toast.warn("AI could not determine specific illnesses from the provided context.");
      }

      setloadIllness(illnesses);
    } catch (err) {
      console.error("Load illness error:", err);
      toast.error("Failed to generate illness predictions");
    } finally {
      setLoadingAsk(false);
    }
  };

  const handleSummarize = async () => {
    if (!currentPatientForPrescription?._id) return;
    try {
      setLoadingSummarize(true);
      // 1. Prepare files from pastDocuments with their original metadata
      const filesToProcess = [];
      if (currentPatientForPrescription.pastDocuments) {
        currentPatientForPrescription.pastDocuments.forEach(cat => {
          if (cat.files) {
            cat.files.forEach(f => {
              filesToProcess.push(f); // Push the whole file object
            });
          }
        });
      }

      if (filesToProcess.length === 0) {
        toast.warn("No documents found to summarize");
        return;
      }

      toast.info("Summarizing documents directly via RAG API...");

      // 2. Fetch binary data and prepare FormData
      const formData = new FormData();
      for (const f of filesToProcess) {
        const fileUrl = `${import.meta.env.VITE_BACKEND_URL}/${f.path}`;
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error(`Failed to fetch file: ${f.path}`);

        const buffer = await response.arrayBuffer();

        const fileName = f.path.split('/').pop() || "document.jpg";
        const extension = fileName.split('.').pop().toLowerCase();

        // Use stored mimetype if available, or detect from extension
        let mimeType = f.mimetype;
        if (!mimeType || mimeType === 'application/octet-stream') {
          if (['jpg', 'jpeg'].includes(extension)) mimeType = 'image/jpeg';
          else if (extension === 'png') mimeType = 'image/png';
          else if (extension === 'pdf') mimeType = 'application/pdf';
        }

        // Create a File object for maximum compatibility
        const fileObj = new File([buffer], fileName, { type: mimeType });
        formData.append("files", fileObj);
      }

      // 3. Call Render API via native fetch for absolute parity with Swagger
      const ragUrl = import.meta.env.VITE_RAG_SUMMARIZE_URL || "https://disease-rag-api-2.onrender.com/summarise";

      const directResponse = await fetch(ragUrl, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
        },
        body: formData
      });

      if (!directResponse.ok) {
        throw new Error(`RAG API responded with status ${directResponse.status}`);
      }

      const summaryData = await directResponse.json();
      console.log("Direct RAG AI Response (Native Fetch):", summaryData);

      // 4. Save to Backend for persistence
      await savePatientSummary(currentPatientForPrescription._id, summaryData);

      // 5. Update Local State
      if (summaryData?.snapshot) {
        setCurrentPatientForPrescription(prev => ({
          ...prev,
          pastDocumentSummary: summaryData
        }));
        toast.success("Summary updated successfully");
      } else if (summaryData?.importantPoints) {
        setCurrentPatientForPrescription(prev => ({
          ...prev,
          pastDocumentSummary: { snapshot: summaryData }
        }));
        toast.success("Summary updated (Direct fallback)");
      }
    } catch (err) {
      console.error("Summarization error:", err);
      toast.error("Failed to summarize documents directly");
    } finally {
      setLoadingSummarize(false);
    }
  };
  const handleLoadPatient = async () => {
    try {
      if (!selectedHospital) return
      const res = await loadpatient({ hospitalId: selectedHospital })
      console.log(res)

      setPatients(res?.data?.todayPatient)
      setMetrices(res?.metrices)
    } catch (error) {
      console.log(error);
    }
  }

  // ✅ NEW: Notify PA to send next patient
  const handleCallNextPatient = async () => {
    try {
      setCallingNext(true);
      const res = await doctorApi.callNextPatient();
      const notified = res?.data?.notified ?? 0;
      if (notified > 0) {
        toast.success(`✅ PA notified! Send next patient in.`);
      } else {
        toast.info("No PA is currently online. Notification logged.");
      }
    } catch (error) {
      toast.error("Failed to notify PA. Please try again.");
      console.error("callNextPatient error:", error);
    } finally {
      setCallingNext(false);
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
      setIsPrescriptionModalOpen(false)
      await handleLoadPatient()
      toast.success("Prescription saved:");

    } catch (error) {
      console.error("Save prescription error:", error);
    }
  };



  // useEffect(() => {
  //   handleLoadIllness();
  // }, [selectedState.selectedSymtompsData]);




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
  //  Open Modal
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

  //  Close Modal
  const closePrescriptionModal = () => {
    setIsPrescriptionModalOpen(false);
    setCurrentPatientForPrescription(null);
    setIsFinalPrescriptionView(false);
    document.body.style.overflow = "auto";

    // close PA DOCS model
    setIsPaDocumentsModalOpen(false);

  };

  //  Generate Final Prescription (React version of your JS function)
  const generateFinalPrescription = () => {
    if (!currentPatientForPrescription) return;
    // Textareas values (same ids)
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

    setFinalPrescriptionData({
      formattedDate,
      formattedTime,
      prescriptionId,
      diagnosis,
      clinicalNotes,
      medications,
      tests,
      advice,
    });

    //  Switch modal view to final prescription
    setIsFinalPrescriptionView(true);
  };

  //  Back to Edit (same concept)
  const backToEditPrescription = () => {
    setIsFinalPrescriptionView(false);
  };

  //  Print
  const printFinalPrescription = () => {
    window.print();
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

  useEffect(() => {
    const isError = error || errorloadillnessAndMedicien || null
    if (isError) {
      toast.error(isError)
      navigate("/login")
    }
  })
  return (
    <div className="Dr_Dashboard_section section active" id="dashboardSection" style={{ display: "block" }}>
      {/* Stats Cards */}
      {loading && (
        <div className="center">
          <p>Loading...</p>
          <div className="loader-mini"></div>

        </div>
      )}
      {!loading && (
        <div className="stats-cards">
          <div className="card" id="s" onClick={() => {
            const el = document.getElementById("table-container-id");
            el?.scrollIntoView({ behavior: "smooth" });
          }}

          >
            <div className="card-header">
              <div className="card-alignment">
                {/* {console.log("metircs", metrices?.todayConsultations)
              } */}
                <div className="card-count">{metrices?.todayConsultations || "0"}</div>
                <div className="card-title">Today's Consultations</div>
              </div>
              <div className="card-icon consultation">
                <FontAwesomeIcon icon={faStethoscope} />
              </div>
            </div>
            <div className="card-trend">+2 from yesterday</div>
          </div>

          <div className="card" id="waitingPatientsCard" onClick={() => navigate("/dr/consultation_Queue")}>
            <div className="card-header">
              <div className="card-alignment">
                <div className="card-count">{metrices?.readyforConsultation || "0"}</div>
                <div className="card-title">Ready for Consultation</div>
              </div>
              <div className="card-icon waiting">
                <FontAwesomeIcon icon={faClock} />
              </div>
            </div>
            <div className="card-trend down">-1 from yesterday</div>
          </div>

          <div className="card" id="prescriptionsCard" onClick={() => navigate("/dr/patientRecord")}>
            <div className="card-header">
              <div className="card-alignment" >
                <div className="card-count">{metrices?.todayPrescription || "0"}</div>
                <div className="card-title">Prescriptions Today</div>
              </div>
              <div className="card-icon prescription">
                <FontAwesomeIcon icon={faPrescription} />
              </div>
            </div>
            <div className="card-trend">+4 this week</div>
          </div>


        </div>
      )}

      {/* Consultation Queue */}
      <div className="consultation-queue">
        <div className="queue-header">
          <h2 className="queue-title">Patients Ready for Consultation</h2>
          <div className="queue-controls">
            <button className="btn btn-outline" id="refreshQueueBtn" onClick={handleLoadPatient}>
              <FontAwesomeIcon icon={faSyncAlt} />
              Refresh
            </button>
            <button
              className="btn btn-primary"
              id="callNextPatientBtn"
              onClick={handleCallNextPatient}
              disabled={callingNext}
              style={{ opacity: callingNext ? 0.7 : 1 }}
            >
              <FontAwesomeIcon icon={faUserPlus} />
              {callingNext ? 'Notifying PA…' : 'Call Next Patient'}
            </button>
          </div>
        </div>

        <div id="table-container-id" className="table-container">
          <table  >
            <thead >
              <tr>
                <th>Patient ID</th>
                <th>Patient Name</th>
                <th>Age/Gender</th>
                <th>Chief Complaint</th>
                <th>PA Assessment</th>
                <th>Priority</th>
                <th>Wait Time</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody id="dashboardQueueTable">
              {/*Loading state */}
              {console.log("patient", patients)}

              {loading && (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "20px" }}>
                    <i className="fas fa-spinner fa-spin"></i> Loading patients...
                    <div className="loader-mini"></div>
                  </td>
                </tr>
              )}

              {/*  No data state */}
              {!loading && patients?.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "20px" }}>
                    No patients found for today
                  </td>
                </tr>
              )}

              {/* Patient rows */}
              {!loading && !error && patients?.map((patient, index) => (
                <tr key={patient._id}>
                  {/* Queue No */}
                  <td>
                    <strong>{patient.uid}</strong>
                  </td>

                  {/* Patient Info */}
                  <td>
                    <strong>{patient.name}</strong>
                  </td>

                  {/* Age / Gender */}
                  <td>
                    {patient.age} / {patient.gender}
                  </td>

                  {/* Chief Complaint */}
                  <td>
                    {patient.initialAssementId?.complaint || "-"}
                  </td>

                  {/* Assessment */}
                  <td>
                    <div style={{ fontSize: "11px" }}>
                      <div>
                        <i className="fas fa-notes-medical"></i> Initial Assessment
                      </div>
                      <div>
                        {patient.initialAssementId?.notes
                          ? patient.initialAssementId.notes.substring(0, 40) + "..."
                          : "-"}
                      </div>
                    </div>
                  </td>

                  {/* Priority / Status */}
                  <td>
                    <span className="priority normal">
                      {patient.status}
                    </span>
                  </td>

                  {/* Prescription Status */}
                  <td>
                    {patient.isPrescbribedDone ? "Completed" : "Pending"}
                  </td>

                  {/* Action */}
                  <td>
                    {patient?.currentPrescriptionId ?
                      (
                        <button

                          disabled={true}
                          className="btn btn-primary"
                          onClick={() => showPrescriptionModal(patient._id)}

                        >
                          {"Prescribe Done"}
                        </button>
                      ) :
                      (<button
                        className="btn btn-primary"
                        onClick={() => showPrescriptionModal(patient._id)}

                      >

                        {"Prescribe"}
                      </button>)
                    }

                  </td>
                </tr>
              ))}
            </tbody>

          </table>
        </div>
      </div>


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

          <div className="">
            <div className="modal-header">
              <div className="dianosis-and-prescription ">
                <h2 className="modal-title">Prescription </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="type">Diagnosis Type:</span>

                  <label className="diagnosis-toggle">
                    <input
                      type="checkbox"
                      checked={diagnosisType === "Final"}
                      onChange={(e) =>
                        setDiagnosisType(e.target.checked ? "Final" : "Provisional")
                      }
                    />

                    <span className="diagnosis-toggle-slider">
                      <span className="diagnosis-toggle-option">Provisional</span>
                      <span className="diagnosis-toggle-option">Final</span>
                    </span>
                  </label>
                </div>

              </div>

              <button className="close-modal" id="closePrescriptionModal" onClick={closePrescriptionModal}>
                &times;
              </button>
            </div>
          </div>

          <div className="modal-body">
            <div id="prescriptionFormContent">
              {currentPatientForPrescription && (
                <>
                  {/* ====================== FINAL PRESCRIPTION VIEW ====================== */}
                  {isFinalPrescriptionView ? (
                    <>
                      <div className="final-prescription" style={{
                        width: "100%", maxWidth: "800px", margin: "0 auto",
                        fontFamily: prescriptionTemplate?.fontFamily || "'Inter', -apple-system, sans-serif",
                        fontSize: `${prescriptionTemplate?.fontSize || 12}px`,
                        padding: prescriptionTemplate?.margins ? `${prescriptionTemplate.margins.top}mm ${prescriptionTemplate.margins.right}mm ${prescriptionTemplate.margins.bottom}mm ${prescriptionTemplate.margins.left}mm` : "20mm",
                        position: "relative",
                        backgroundColor: "#fff",
                        minHeight: "297mm",
                        backgroundImage: prescriptionTemplate?.backgroundImg ? `url(${prescriptionTemplate.backgroundImg.startsWith('data:') ? prescriptionTemplate.backgroundImg : `${import.meta.env.VITE_BACKEND_URL}/${prescriptionTemplate.backgroundImg}`})` : 'none',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat'
                      }}>
                        {/* Watermark */}
                        {prescriptionTemplate?.watermarkText && !prescriptionTemplate?.backgroundImg && (
                          <div style={{
                            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(-45deg)',
                            fontSize: '80px', fontWeight: 'bold', color: '#000', opacity: prescriptionTemplate.watermarkOpacity || 0.05,
                            zIndex: 0, pointerEvents: 'none', whiteSpace: 'nowrap'
                          }}>
                            {prescriptionTemplate.watermarkText}
                          </div>
                        )}

                        <div className="prescription-header" style={{ position: 'relative', zIndex: 1, borderBottom: prescriptionTemplate?.backgroundImg ? 'none' : `2px solid ${prescriptionTemplate?.primaryColor || '#1a5276'}`, paddingBottom: '10px' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', marginBottom: '10px', visibility: prescriptionTemplate?.backgroundImg ? 'hidden' : 'visible' }}>
                            {prescriptionTemplate?.hospitalLogo && (
                              <img src={prescriptionTemplate.hospitalLogo.startsWith('data:') ? prescriptionTemplate.hospitalLogo : `${import.meta.env.VITE_BACKEND_URL}/${prescriptionTemplate.hospitalLogo}`} alt="Logo" style={{ maxHeight: '70px', objectFit: 'contain' }} />
                            )}
                            <div style={{ textAlign: 'center' }}>
                              <div className="hospital-name" style={{ color: prescriptionTemplate?.primaryColor || '#1a5276', fontSize: '26px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                                {prescriptionTemplate?.hospitalName || 'S.R. KALLA'}
                              </div>
                              {prescriptionTemplate?.tagline && (
                                <div style={{ color: prescriptionTemplate?.accentColor || '#3498db', fontSize: '13px', fontStyle: 'italic', marginTop: '2px', marginBottom: '6px' }}>
                                  {prescriptionTemplate.tagline}
                                </div>
                              )}
                              <div className="hospital-address" style={{ fontSize: '12px', color: '#555', marginTop: '5px' }}>
                                {prescriptionTemplate?.hospitalAddress || 'No. 21, Greams Road, Chennai - 600006, Tamil Nadu'}
                              </div>
                              <div className="hospital-contact" style={{ fontSize: '11px', color: '#777', marginTop: '4px' }}>
                                {prescriptionTemplate?.hospitalPhone ? `Phone: ${prescriptionTemplate.hospitalPhone}` : 'Phone: 044-2829 3333'}
                                {prescriptionTemplate?.hospitalEmail ? ` | Email: ${prescriptionTemplate.hospitalEmail}` : ' | Emergency: 044-2829 4444'}
                              </div>
                            </div>
                          </div>
                          <div className="prescription-title" style={{ color: prescriptionTemplate?.secondaryColor || '#2c3e50', fontSize: '18px', fontWeight: 'bold', textAlign: 'center', marginTop: '16px' }}>MEDICAL PRESCRIPTION</div>
                        </div>

                        <div className="prescription-patient-info">
                          <div>
                            <div className="prescription-field">
                              <span className="prescription-label">Patient Name:</span>
                              <span className="prescription-value">{currentPatientForPrescription.name}</span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Age / Gender:</span>
                              <span className="prescription-value">
                                {currentPatientForPrescription.age} Years / {currentPatientForPrescription.gender}
                              </span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Patient ID:</span>
                              <span className="prescription-value">{currentPatientForPrescription?._id}</span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Blood Group:</span>
                              <span className="prescription-value">
                                {currentPatientForPrescription?.initialAssementId.vitals.bp}
                              </span>
                            </div>
                          </div>

                          <div>
                            <div className="prescription-field">
                              <span className="prescription-label">Date:</span>
                              <span className="prescription-value">{finalPrescriptionData.formattedDate}</span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Prescription ID:</span>
                              <span className="prescription-value">{finalPrescriptionData.prescriptionId}</span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Diagnosis Type:</span>
                              <span className="prescription-value">{diagnosisType} Diagnosis</span>
                            </div>

                            <div className="prescription-field">
                              <span className="prescription-label">Weight/Height:</span>
                              <span className="prescription-value">
                                {currentPatientForPrescription?.initialAssementId?.vitals?.weight} /{" "}
                                {currentPatientForPrescription?.initialAssementId?.vitals?.height}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="section-divider"></div>

                        {/* PA Assessment */}
                        <div className="pa-assessment">
                          <div className="pa-info">
                            <div>
                              <span className="pa-name">
                                PA Assessment by: {currentPatientForPrescription?.registerarId?.name}
                              </span>
                            </div>
                            <div className="pa-time">Time: {currentPatientForPrescription?.registerarId?.updatedAt}</div>
                          </div>

                          <div className="assessment-findings">
                            <div className="assessment-section">
                              <span className="assessment-label">Chief Complaint:</span>
                              <span>{currentPatientForPrescription?.initialAssementId?.complaint}</span>
                            </div>

                            <div className="assessment-section">
                              <span className="assessment-label">Vitals:</span>
                              <span>
                                Temp: {currentPatientForPrescription?.initialAssementId.vitals.temperature}, BP:{" "}
                                {currentPatientForPrescription?.initialAssementId.vitals.bp}, Pulse:{" "}
                                {currentPatientForPrescription?.initialAssementId.vitals.heartRate}, RR:{" "}
                                {currentPatientForPrescription?.initialAssementId.vitals.respRate}, SpO2:{" "}
                                {currentPatientForPrescription?.initialAssementId.vitals.spo2}
                              </span>
                            </div>

                            <div className="assessment-section">
                              <span className="assessment-label">Allergies:</span>
                              <span>{currentPatientForPrescription?.initialAssementId?.selectedSym?.join(",")}</span>
                            </div>
                          </div>
                        </div>

                        {/* Doctor's Diagnosis */}
                        <div className="compact-section">
                          <div className="compact-section-title">
                            DOCTOR'S {diagnosisType} DIAGNOSIS
                          </div>
                          <div style={{ marginBottom: "6px" }}>
                            <strong>Diagnosis:</strong> {finalPrescriptionData.diagnosis}
                          </div>
                          <div>
                            <strong>Clinical Findings:</strong> {finalPrescriptionData.clinicalNotes}
                          </div>
                        </div>

                        {/* Medications */}
                        <div className="prescription-medications">
                          <div
                            style={{
                              fontWeight: 700,
                              color: "#2c3e50",
                              marginBottom: "10px",
                              fontSize: "14px",
                              textAlign: "center",
                            }}
                          >
                            MEDICATIONS PRESCRIBED
                          </div>

                          <div
                            style={{
                              whiteSpace: "pre-line",
                              padding: "8px",
                              backgroundColor: "#f8f9fa",
                              borderRadius: "6px",
                              border: "1px solid #dee2e6",
                              fontSize: "11px",
                              display: "flex",
                              alignItems: "start",
                              justifyItems: "start"
                            }}
                          >
                            {finalPrescriptionData.medications}
                          </div>
                        </div>

                        {/* Investigations & Advice */}
                        <div className="compact-section">
                          <div className="compact-section-title">INVESTIGATIONS ADVISED</div>
                          <div style={{ fontSize: "11px", display: "flex", alignItems: "start" }}>{finalPrescriptionData.tests}</div>
                        </div>

                        <div className="compact-section">
                          <div className="compact-section-title">GENERAL ADVICE</div>
                          <div style={{ fontSize: "11px" }}>{finalPrescriptionData.advice}</div>
                        </div>

                        <div
                          style={{
                            margin: "12px 0",
                            padding: "8px",
                            backgroundColor: "#fff3cd",
                            borderRadius: "6px",
                            border: "1px solid #ffeaa7",
                            fontSize: "11px",
                            display: "flex"
                          }}
                        >
                          <strong>ALLERGIES:</strong> {currentPatientForPrescription?.initialAssementId?.medicalHistory}
                        </div>

                        <div className="doctor-signature" style={{ position: 'relative', zIndex: 1, marginTop: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `1px solid ${prescriptionTemplate?.primaryColor || '#e2e8f0'}`, paddingTop: '20px' }}>
                          <div style={{ fontSize: '10px', color: '#7f8c8d', maxWidth: '60%' }}>
                            {prescriptionTemplate?.disclaimer || "This is a computer-generated prescription. Valid only with doctor's signature and hospital stamp."}
                          </div>
                          <div className="doctor-info" style={{ textAlign: 'right' }}>
                            {prescriptionTemplate?.signatureImg ? (
                              <div style={{ marginBottom: '8px' }}>
                                <img src={prescriptionTemplate.signatureImg.startsWith('data:') ? prescriptionTemplate.signatureImg : `${import.meta.env.VITE_BACKEND_URL}/${prescriptionTemplate.signatureImg}`} alt="Signature" style={{ maxHeight: '60px', display: 'inline-block' }} />
                              </div>
                            ) : (
                              <div className="signature-line" style={{ borderBottom: '1px solid #000', width: '150px', marginBottom: '8px', marginLeft: 'auto' }}></div>
                            )}
                            <div className="doctor-name" style={{ fontWeight: 'bold' }}>Dr. Mahesh Kumar</div>
                            <div className="doctor-credentials" style={{ fontSize: '11px', color: '#555' }}>MBBS, MD (General Medicine)</div>
                            <div className="doctor-credentials" style={{ fontSize: '11px', color: '#555' }}>Reg. No: MED123456 | MCI: 12345/2010</div>
                          </div>
                        </div>

                        {prescriptionTemplate?.hospitalName && (
                          <div className="stamp-overlay">{prescriptionTemplate.hospitalName}</div>
                        )}

                        <div className="footer-stamp">
                          This is a computer-generated prescription. Valid only with doctor's signature and hospital stamp.
                          <div style={{ marginTop: "6px", fontSize: "9px" }}>
                            Generated: {finalPrescriptionData.formattedDate} | ID: {finalPrescriptionData.prescriptionId} |
                            Valid for 30 days
                          </div>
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

                        <button className="btn btn-success" id="printFinalPrescriptionBtn" onClick={printFinalPrescription}>
                          <i className="fas fa-print"></i>
                          Print & Complete
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* ====================== EDIT PRESCRIPTION VIEW ====================== */}

                      <div className="model-patient-history-documnet">
                        {
                          Array.isArray(currentPatientForPrescription?.pastDocuments) &&
                          currentPatientForPrescription.pastDocuments.length > 0 && (
                            <div className="patient-history-documents">
                              {currentPatientForPrescription.pastDocuments.map((category, catIndex) => {
                                return category?.files?.map((file, fileIndex) => {
                                  return (
                                    <div
                                      onClick={() => setisImageOpen(file)}
                                      key={`${catIndex}-${fileIndex}`}
                                      className="patient-history-document-card"
                                    >
                                      <img
                                        src={`${import.meta.env.VITE_BACKEND_URL}/${file?.path}`}
                                        alt={`${fileIndex + 1}`}

                                      />
                                      <p>{`Doc-${fileIndex + 1}`}</p>
                                    </div>
                                  )
                                })
                              })}
                            </div>
                          )
                        }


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

                          {/* <div className="detail-row">
                            <div className="detail-label">Last Consultation:</div>
                            <div className="detail-value">{currentPatientForPrescription?.lastVisit || "0"}</div>
                          </div> */}

                          {/* <div className="detail-row">
                            <div className="detail-label">Next Appointment:</div>
                            <div className="detail-value">{currentPatientForPrescription?.nextAppointment || "-/"}</div>
                          </div> */}

                          {/* <div className="detail-row">
                            <div className="detail-label">Assessed by PA:</div>
                            <div className="detail-value">{currentPatientForPrescription.registerarId?.name}</div>
                          </div> */}

                          {/* <div className="detail-row">
                            <div className="detail-label">Assessment Time:</div>
                            <div className="detail-value">{currentPatientForPrescription.registerarId?.updatedAt}</div>
                          </div> */}

                          <div className="ps-imp-points">
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                              <p className="ps-section-header" style={{ margin: 0 }}>Patient Summary:</p>
                              <button
                                onClick={handleSummarize}
                                disabled={loadingSummarize}
                                className="btn btn-primary"
                                style={{ padding: "4px 8px", fontSize: "11px", height: "auto" }}
                              >
                                {loadingSummarize ? (
                                  <><i className="fas fa-spinner fa-spin"></i> Summarizing...</>
                                ) : (
                                  <><i className="fas fa-magic"></i> Summarize</>
                                )}
                              </button>
                            </div>
                            <ul className="ps-imp-points-body">
                              {currentPatientForPrescription?.pastDocumentSummary?.snapshot?.importantPoints.map((f, i) => (
                                <li key={i} className="ps-imp-point">
                                  {f}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="prescription-card">
                          <h3>
                            <i className="fas fa-heartbeat"></i> Patient Vitals
                          </h3>

                          <div className="vitals-grid-enhanced">
                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals.temperature}
                              </div>
                              <div className="vital-label-enhanced">Temperature</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals.bp} / 120
                              </div>
                              <div className="vital-label-enhanced">Blood Pressure</div>
                            </div>

                            {/* <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId.vitals?.pulseRate}
                              </div>
                              <div className="vital-label-enhanced">Pulse Rate</div>
                            </div> */}

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals?.bloodgroup}
                              </div>
                              <div className="vital-label-enhanced">Blood Group</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals?.spo2}
                              </div>
                              <div className="vital-label-enhanced">SpO₂</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals.height}
                              </div>
                              <div className="vital-label-enhanced">Height</div>
                            </div>

                            <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId?.vitals.weight}
                              </div>
                              <div className="vital-label-enhanced">Weight</div>
                            </div>

                            {/* <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">{currentPatientForPrescription?.initialAssementId?.vitals.bmi}</div>
                              <div className="vital-label-enhanced">BMI</div>
                            </div> */}

                            {/* <div className="vital-card-enhanced">
                              <div className="vital-value-enhanced">
                                {currentPatientForPrescription?.initialAssementId.vitals.bg}
                              </div>
                              <div className="vital-label-enhanced">Blood Group</div>
                            </div> */}
                          </div>

                          <div className="ps-flags-dashboard">
                            <p className="ps-section-header">Flags:</p>
                            <ul className="ps-flags-body">
                              {currentPatientForPrescription?.pastDocumentSummary?.snapshot?.flags.map((f, i) => (
                                <li key={i} className={`ps-flag-card ${f.level}`}>
                                  {f.message}
                                </li>
                              ))}
                            </ul>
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

                              <button onClick={handleLoadIllness} disabled={loadingAsk} className="btn btn-primary">
                                {loadingAsk ? (
                                  <><i className="fas fa-spinner fa-spin me-2"></i> Generating...</>
                                ) : (
                                  <><FontAwesomeIcon icon={faLink} className="me-2" /> Generate</>
                                )}
                              </button>
                            </div>
                            <textarea
                              ref={textareaRefForSymtomps}
                              value={textForsymtomps}
                              onChange={handleChangeForSymtomps}
                              id="clinicalNotes"
                              placeholder="Add clinical notes..."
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
                            <p style={{
                              display: 'flex',
                              justifyContent: 'start',
                              marginBottom: '10px'
                            }}>AI Generated: </p>
                            {loadingAsk && (
                              <div className="loader-mini"></div>
                            )}

                            {!loadingAsk && loadIllness?.length > 0 && (
                              <div className="illness-grid">
                                {loadIllness.map((item, index) => {
                                  const isSelected = selectedState.selectedIllnessData.includes(item?.illness);
                                  const score = (item.confidence_score || item.confidence || 0) * 100;
                                  const riskColor = item.riskLevel?.toLowerCase() === 'high' ? '#e74c3c' : item.riskLevel?.toLowerCase() === 'medium' ? '#f39c12' : '#27ae60';

                                  return (
                                    <div
                                      onClick={() => {
                                        const itemName = item?.illness;
                                        if (isSelected) {
                                          // Deselect: Remove from state
                                          setselectedState(prev => ({
                                            ...prev,
                                            selectedIllnessData: prev.selectedIllnessData.filter(i => i !== itemName)
                                          }));
                                          // Deselect: Remove from textarea string
                                          const currentTextItems = textForIllness.split(',').map(s => s.trim()).filter(Boolean);
                                          const filteredItems = currentTextItems.filter(s => s !== itemName);
                                          const newText = filteredItems.join(', ');
                                          setextForIllness(newText ? newText + ', ' : '');
                                        } else {
                                          // Select: Append to state and text
                                          handleSelectCommon(
                                            itemName,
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
                                      className="illness-card"
                                      key={index}
                                      style={{ borderLeft: `4px solid ${riskColor}` }}
                                    >
                                      <div className="illness-header">
                                        <input checked={isSelected} readOnly type="checkbox" />
                                        <p style={{ fontWeight: '600' }}>{item.illness}</p>
                                      </div>

                                      <div className="illness-details" style={{ fontSize: '11px', marginTop: '5px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                          <span style={{ color: score > 70 ? 'green' : score > 40 ? 'orange' : 'red' }}>
                                            Match: <b>{score.toFixed(0)}%</b>
                                          </span>
                                          {item.riskLevel && (
                                            <span style={{ color: riskColor }}>
                                              Risk: <b>{item.riskLevel.toUpperCase()}</b>
                                            </span>
                                          )}
                                        </div>
                                        {item.reasoning && (
                                          <p style={{ color: '#666', marginTop: '4px', fontStyle: 'italic', borderTop: '1px solid #eee', paddingTop: '4px' }}>
                                            {item.reasoning}
                                          </p>
                                        )}
                                        {item.Treatment && (
                                          <p style={{ color: '#27ae60', marginTop: '2px', fontWeight: '500' }}>
                                            💡 {item.Treatment}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}


                          </div>
                          <div className="form-group">
                            <label htmlFor="doctorDiagnosis">Diagnosis</label>
                            <textarea
                              ref={textareaRefForIllness}
                              value={textForIllness}
                              onChange={(e) => {
                                const val = e.target.value;
                                handleChangeCommon(
                                  e,
                                  state.illnessData,
                                  setextForIllness,
                                  setfilterState,
                                  "filterIllnessData",
                                  "illnessName"
                                );

                                // Sync AI Checkmarks: Update selectedState if doctor erases text manually
                                const currentAIItems = (loadIllness || []).map(i => i.illness);
                                const textItems = val.split(',').map(s => s.trim().toLowerCase());
                                const matchedAI = (loadIllness || []).filter(item =>
                                  textItems.includes(item.illness.toLowerCase())
                                ).map(item => item.illness);

                                setselectedState(prev => ({
                                  ...prev,
                                  selectedIllnessData: [
                                    ...prev.selectedIllnessData.filter(s => !currentAIItems.includes(s)), // Keep manual selections
                                    ...matchedAI // Add verified AI items present in text
                                  ]
                                }));
                              }}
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
                              style={{
                                display: 'flex',
                                justifyContent: 'start'
                              }}
                              id="advice"
                              placeholder="Add general advice for patient..."
                              defaultValue=
                              {`1. Take adequate rest for 3-5 days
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
                          <div>{currentPatientForPrescription?.initialAssementId?.complaint}</div>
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
              {isImageOpen && (
                <div
                  className="image-viewer"
                  onClick={() => setisImageOpen(null)}
                >
                  <div
                    className="image-viewer-div"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="image-viewer-header">
                      <p className="doc-title">
                        {isImageOpen?.name || "Patient Document"}
                      </p>

                      <button
                        className="close-btn"
                        onClick={() => setisImageOpen(null)}
                      >
                        ✕
                      </button>
                    </div>

                    <div className="image-viewer-image-div">
                      <img
                        src={`${import.meta.env.VITE_BACKEND_URL}/${isImageOpen?.path}`}
                        alt="document"
                      />
                    </div>
                  </div>
                </div>
              )}


            </div>
          </div>
        </div>

      </div>

      {/* ===================== NEW: PA Documents Modal ===================== */}
      {/* <div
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
              <i className="fas fa-file-medical-alt"></i> PA Uploaded Documents
            </h2>
            <button className="close-modal" id="closePaDocsModal" onClick={closePaDocumentsModal}>
              &times;
            </button>
          </div>


        </div>

      </div> */}

    </div >
  );
};

export default DashboardComponent;
