import React, { useState, useEffect } from "react";
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Search, 
  Plus, 
  MoreVertical, 
  Trash2, 
  ShieldCheck,
  ChevronRight,
  Edit,
  FileText
} from "lucide-react";
import AddHospitalModal from "./AddHospitalModal";
import EditHospitalModal from "./EditHospitalModal";
import { adminApi, superAdminApi } from "../../api/apiService";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import Pagination from "../Common/Pagination";
import "./Hospital.css";

export default function AllHospitals() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [hospitals, setHospitals] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(null);

  const role = localStorage.getItem("role");

  const fetchHospitals = async (page = currentPage) => {
    try {
      setLoading(true);
      const params = { page, limit: 10 };
      const res = role === 'admin' 
        ? await adminApi.getHospitals(params) 
        : await superAdminApi.getHospitals(params);
        
      if (res.status === 200) {
        setHospitals(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (error) {
      console.error("Error fetching hospitals:", error);
      toast.error("Failed to load hospitals list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHospitals(currentPage);
  }, [currentPage]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const filteredHospitals = hospitals.filter(hospital => 
    hospital.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (hospital.city || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddSuccess = () => {
    fetchHospitals();
  };
  
  const handleEditSuccess = () => {
    fetchHospitals();
    setSelectedHospital(null);
  };

  const openEditModal = (hospital) => {
    setSelectedHospital(hospital);
    setIsEditModalOpen(true);
  };

  const handleDeleteHospital = async (hospitalId) => {
    if (!window.confirm("Are you sure you want to delete this hospital? This action is permanent (soft delete).")) return;
    try {
      const res = await superAdminApi.deleteHospital(hospitalId);
      if (res.status === 200) {
        toast.success("Hospital deleted successfully");
        fetchHospitals();
      }
    } catch (error) {
      console.error("Error deleting hospital:", error);
      toast.error(error.response?.data?.message || "Failed to delete hospital");
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading Hospitals...</p>
      </div>
    );
  }

  return (
    <div className="hospitals-page">
      <div className="hospitals-header-row">
        <div className="header-left">
          <h1>Hospitals Management</h1>
          {/* <p>Manage and monitor all registered hospital entities and their branches.</p> */}
        </div>
        <div className="header-controls">
          <div className="search-wrapper">
            <Search className="search-icon" size={20} />
            <input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="stats-actions">
            <div className="stats-pill">{filteredHospitals.length} Hospitals</div>
            {role === 'superadmin' && (<button className="add-hospital-btn" onClick={() => setIsModalOpen(true)}><Plus size={18} /><span>Add</span></button>)}
          </div>
        </div>
      </div>

      <div className="hospitals-grid">
        {filteredHospitals.map((hospital) => (
          <div key={hospital._id} className="hospital-card">
            <div className="hospital-card-header">
              <div className="hospital-icon-wrapper">
                <Building2 size={24} />
              </div>
              <div className="hospital-main-info">
                <h3>{hospital.name}</h3>
                <span className="hospital-type">Hospital Hub</span>
              </div>
              {role === 'superadmin' && (
                <button 
                  className="more-btn" 
                  title="Edit Hospital" 
                  onClick={() => openEditModal(hospital)}
                >
                  <Edit size={18} />
                </button>
              )}
            </div>

            <div className="hospital-card-body">
              <div className="info-row">
                <MapPin size={16} />
                <span>{hospital.city}, {hospital.state}</span>
              </div>
              <div className="info-row">
                <ShieldCheck size={16} />
                <span>ID: {hospital.hospitalCode}</span>
              </div>
              <div className="info-row">
                <Phone size={16} />
                <span>{hospital.contactNumber}</span>
              </div>
              <div className="info-row" style={{ justifyContent: 'flex-end' }}>
                <span className={`status-badge active`}>
                  Active
                </span>
              </div>
            </div>

            <div className="hospital-card-footer">
              <button 
                className="manage-btn" 
                onClick={() => navigate(`/${role === 'admin' ? 'admin' : 'super-admin'}/hospital-branches/${hospital._id}`)}
              >
                <span>Branches</span>
                <ChevronRight size={16} />
              </button>
              <button 
                className="template-btn" 
                // style={{ marginLeft: '10px', backgroundColor: '#eef2ff', color: '#4f46e5', borderColor: '#c7d2fe' }}
                onClick={() => navigate(`/${role === 'admin' ? 'admin' : 'super-admin'}/prescription-template?hospitalId=${hospital._id}`)}
              >
                <span>Rx Template</span>
                <FileText size={16} />
              </button>
              {role === 'superadmin' && (
                <button className="delete-btn" title="Delete Hospital" onClick={() => handleDeleteHospital(hospital._id)}>
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Pagination 
        pagination={pagination} 
        onPageChange={handlePageChange} 
      />

      {filteredHospitals.length === 0 && (
        <div className="no-results">
          <Building2 size={48} />
          <h3>No hospitals found</h3>
          <p>We couldn't find any hospitals matching your search criteria.</p>
        </div>
      )}

      <AddHospitalModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={handleAddSuccess}
      />
      
      {selectedHospital && (
        <EditHospitalModal
          isOpen={isEditModalOpen}
          initialData={selectedHospital}
          onClose={() => {
            setIsEditModalOpen(false);
            setSelectedHospital(null);
          }}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
}