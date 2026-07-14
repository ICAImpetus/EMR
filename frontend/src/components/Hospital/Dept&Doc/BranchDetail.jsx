import React, { useState, useEffect } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import {
  Building,
  MapPin,
  Phone,
  Mail,
  ArrowLeft,
  Plus,
  Search,
  Users,
  Stethoscope,
  ChevronRight,
  Upload
} from "lucide-react";
import { superAdminApi } from "../../../api/apiService";
import DoctorCard from "./DoctorCard";
import DepartmentCard from "./DepartmentCard";
import AddDoctorModal from "./AddDoctorModal";
import AddDepartmentModal from "./AddDepartmentModal";
import AddPAModal from "./AddPAModal";
import AssignDoctorModal from "./AssignDoctorModal";
import { toast } from "react-toastify";
import "./BranchDetail.css";
import "./DoctorCard.css";

const BranchDetail = () => {
  const { branchId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const branchInfo = location.state?.branch || {};

  const [doctors, setDoctors] = useState([]);
  const [assistant, setAssistant] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("departments");
  const currentUserRole = localStorage.getItem("role");

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editDoctor, setEditDoctor] = useState(null);

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isPAModalOpen, setIsPAModalOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState(null);
  const [selectedDoctorForPA, setSelectedDoctorForPA] = useState(null);
  const fileInputRef = React.useRef(null);

  const [branchDetails, setBranchDetails] = useState(branchInfo);

  const fetchData = async () => {
    try {
      setLoading(true);
      let currentBranch = branchDetails;

      // Robust source: If branch details or the link to parent hospital is missing, fetch full info
      if (!currentBranch || (!currentBranch.hospitalId && !currentBranch.parentHospital)) {
        try {
          const branchRes = await superAdminApi.getBranchById(branchId);
          if (branchRes.status === 200) {
            currentBranch = branchRes.data.data;
            setBranchDetails(currentBranch);
          }
        } catch (e) {
          console.error("Critical: Could not load branch information", e);
          toast.error("Failed to load branch basic details");
          return; // Stop further parallel fetching if core info is missing
        }
      }

      // Resolve hospitalId from the branch object
      const hospitalId = currentBranch.parentHospital?._id || currentBranch.parentHospital || currentBranch.hospitalId?._id || currentBranch.hospitalId;

      const [docRes, deptRes, assisRes] = await Promise.all([
        superAdminApi.getDoctorsByBranch(branchId, hospitalId),
        superAdminApi.getDepartmentsByBranch(branchId, hospitalId),
        superAdminApi.getAssistantByBranch(branchId, hospitalId)
      ]);

      if (docRes.status === 200) setDoctors(docRes.data.data);
      if (assisRes.status === 200) setAssistant(assisRes.data.data);
      if (deptRes.status === 200) setDepartments(deptRes.data.data);

    } catch (error) {
      console.error("Error fetching related branch data:", error);
      toast.error("Could not load departments or doctors for this branch");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [branchId]);

  const handleAddPA = (doctor) => {
    setSelectedDoctorForPA(doctor);
    setIsPAModalOpen(true);
  };

  const handleEditDoctor = (doctor) => {
    setEditDoctor(doctor);
    setIsModalOpen(true);
  };

  const handleDeleteDoctor = async (id) => {
    if (window.confirm("Are you sure you want to delete this doctor?")) {
      try {
        await superAdminApi.deleteGenericUser(id);
        toast.success("Doctor deleted successfully");
        fetchData();
      } catch (error) {
        toast.error("Failed to delete doctor");
      }
    }
  };

  const handleImportCSV = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.type !== "text/csv" && !file.name.endsWith(".csv")) {
        toast.error("Please upload a valid CSV file");
        return;
      }
      console.log("Selected CSV file:", file);
      // Future implementation: parse and upload CSV
      toast.info(`CSV file "${file.name}" selected for import`);
    }
  };

  const filteredDoctors = doctors.filter(doc =>
    doc.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.doctorObject?.specialties?.some(s => s.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredAssistant = assistant?.filter(assis =>
    assis.name?.toLowerCase().includes(searchTerm.toLowerCase())
    // assis.doctorObject?.specialties?.some(s => s.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredDepartments = departments.filter(dept =>
    dept.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dept.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="branch-detail-container">
      <div className="top-actions-row">
        <button className="back-btn-pill" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} />
          <span>Back to Branches</span>
        </button>
      </div>

      <div className="branch-premium-header">
        <div className="hospital-profile-section">
          <div className="hospital-logo-sq">
            <Building size={32} />
          </div>
          <div className="hospital-details-main">
            <div className="breadcrumb-nav">HOSPITALS / {branchDetails.parentHospital?.name?.toUpperCase() || branchDetails.hospitalId?.name?.toUpperCase() || 'HOSPITAL'}</div>
            <h1 className="hospital-name-text">{branchDetails.branchName || branchDetails.name || 'Branch Details'}</h1>
            <div className="contact-badges-row">
              <div className="badge-item"><MapPin size={12} /> <span>{branchDetails.city}, {branchDetails.state}</span></div>
              <div className="badge-item"><Phone size={12} /> <span>{branchDetails.phone || branchDetails.hospitalId?.contact || 'N/A'}</span></div>
              <div className="badge-item"><Mail size={12} /> <span>{branchDetails.email || branchDetails.hospitalId?.email || 'N/A'}</span></div>
            </div>
          </div>
        </div>

        <div className="hospital-metrics-grid">
          <div className="metric-pill" onClick={() => setActiveTab("doctors")}>
            <span className="metric-value">{doctors.length}</span>
            <span className="metric-label">TOTAL DOCTORS</span>
          </div>
          <div className="metric-pill" onClick={() => setActiveTab("departments")}>
            <span className="metric-value">{departments.length}</span>
            <span className="metric-label">DEPARTMENTS</span>
          </div>
        </div>
      </div>
      <div className="viewport-content-card">
        <div className="tabs-navigation-bar">
          <div className="tabs-switch">
            <button
              className={`tab-trigger ${activeTab === 'departments' ? 'active' : ''}`}
              onClick={() => setActiveTab('departments')}
            >
              <Building size={16} /> <span>Departments</span>
            </button>
            <button
              className={`tab-trigger ${activeTab === 'doctors' ? 'active' : ''}`}
              onClick={() => setActiveTab('doctors')}
            >
              <Users size={16} /> <span>Doctors</span>
            </button>

            <button
              className={`tab-trigger ${activeTab === 'assistant' ? 'active' : ''}`}
              onClick={() => setActiveTab('assistant')}
            >
              <Users size={16} /> <span>Personal Assistant</span>
            </button>

          </div>
          <div className="controls-group">
            <div className="search-pill-input">
              <Search size={16} />
              <input
                type="text"
                placeholder={`Search ${activeTab}...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            {activeTab === 'doctors' ? (
              (currentUserRole === 'admin' || currentUserRole === 'superadmin' || currentUserRole === 'medicalDirector') && (
                <>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    accept=".csv"
                    onChange={handleImportCSV}
                  />
                  <button className="primary-add-btn" onClick={() => setIsModalOpen(true)}>
                    <Plus size={18} />
                    <span>Add Doctor</span>
                  </button>
                  <button
                    className="secondary-btn-pill"
                    style={{
                      marginLeft: "10px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "8px 16px",
                      borderRadius: "50px",
                      border: "1px solid #e2e8f0",
                      background: "white",
                      color: "#64748b",
                      fontWeight: "500",
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={16} />
                    <span>Import from CSV</span>
                  </button>
                </>
              )
            ) : (
              activeTab === "assistant" ? (
                (currentUserRole === 'admin' || currentUserRole === 'superadmin' || currentUserRole === 'medicalDirector') && (
                  <>
                    <button className="primary-add-btn" onClick={handleAddPA}>
                      <Plus size={18} />
                      <span>Add Personal Assitant</span>
                    </button>

                  </>


                )
              ) : (
                (currentUserRole === 'admin' || currentUserRole === 'superadmin' || currentUserRole === 'medicalDirector') && (
                  <button className="primary-add-btn" onClick={() => setIsDeptModalOpen(true)}>
                    <Plus size={18} />
                    <span>Add Department</span>
                  </button>
                )
              )

            )}
          </div>
        </div>

        {activeTab === 'doctors' ? (
          <div className="doctor-list-container">
            {loading ? (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>Loading doctors...</p>
              </div>
            ) : filteredDoctors.length > 0 ? (
              filteredDoctors.map(doctor => (
                <DoctorCard
                  key={doctor._id}
                  doctor={{
                    ...doctor,
                    onEdit: handleEditDoctor,
                    onDelete: handleDeleteDoctor,
                    // onAddPA: handleAddPA
                  }}
                />
              ))
            ) : (
              <div className="empty-state">
                <Users size={48} />
                <h3>No Doctors Found</h3>
                <p>Start by adding a doctor to this branch.</p>
              </div>
            )}
          </div>
        ) : (

          activeTab === "assistant" ? (
            <div className="doctor-list-container">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <p>Loading Assistant...</p>
                </div>
              ) : filteredAssistant?.length > 0 ? (
                filteredAssistant?.map(assis => (
                  <DoctorCard
                    key={assis._id}
                    doctor={{
                      ...assis,
                      onEdit: handleEditDoctor,
                      onDelete: handleDeleteDoctor,
                      // onAddPA: handleAddPA
                    }}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <Users size={48} />
                  <h3>No Assistant Found</h3>
                  <p>Start by adding a doctor to this branch.</p>
                </div>
              )}
            </div>
          ) :
            (


              <div className="department-list-container">
                {filteredDepartments.length > 0 ? (
                  filteredDepartments.map(dept => (
                    <DepartmentCard
                      key={dept._id}
                      department={dept}
                      onAssignDoctor={(d) => {
                        setSelectedDept(d);
                        setIsAssignModalOpen(true);
                      }}
                    />
                  ))
                ) : (
                  <div className="empty-state">
                    <Building size={48} />
                    <h3>No Departments Found</h3>
                    <p>Create a department to organize your staff.</p>
                  </div>
                )}
              </div>
            )

        )}
      </div>

      <AddDoctorModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditDoctor(null);
        }}
        onSuccess={fetchData}
        branchId={branchId}
        hospitalId={branchDetails.parentHospital?._id || branchDetails.hospitalId?._id || branchDetails.hospitalId}
        editUser={editDoctor}
      // isEdit={isEdit}
      />

      <AddPAModal
        isOpen={isPAModalOpen}
        onClose={() => {
          setIsPAModalOpen(false);
          setSelectedDoctorForPA(null);
        }}
        onSuccess={fetchData}
        branchId={branchId}
        hospitalId={branchDetails.parentHospital?._id || branchDetails.hospitalId?._id || branchDetails.hospitalId}
        initialDoctorId={selectedDoctorForPA?._id}
        preSelectedDoctorName={selectedDoctorForPA?.name}
        doctors={doctors}
      />

      <AddDepartmentModal
        isOpen={isDeptModalOpen}
        onClose={() => setIsDeptModalOpen(false)}
        onSuccess={fetchData}
        branchId={branchId}
        hospitalId={branchDetails.parentHospital?._id || branchDetails.hospitalId?._id || branchDetails.hospitalId}
      />

      {selectedDept && (
        <AssignDoctorModal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          onSuccess={fetchData}
          branchId={branchId}
          hospitalId={branchDetails.parentHospital?._id || branchDetails.hospitalId?._id || branchDetails.hospitalId}
          departmentId={selectedDept._id}
          departmentName={selectedDept.name}
        />
      )}
    </div>
  );
};

export default BranchDetail;
