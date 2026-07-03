import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Search, 
  Plus, 
  Trash2, 
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  Edit
} from "lucide-react";
import { superAdminApi } from "../../api/apiService";
import AddBranchModal from "./AddBranchModal";
import EditBranchModal from "./EditBranchModal";
import "./Hospital.css";
import { toast } from "react-toastify";
import Pagination from "../Common/Pagination";

export default function Branches() {
  const { hospitalId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [data, setData] = useState({ hospital: null, branches: [] });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const role = localStorage.getItem("role");

  const fetchBranches = async (page = currentPage) => {
    try {
      setLoading(true);
      const res = await superAdminApi.getBranches(hospitalId, { page, limit: 10 });
      if (res.status === 200) {
        setData({
          hospital: res.data.data.hospital,
          branches: res.data.data.data
        });
        setPagination(res.data.data.pagination);
      }
    } catch (error) {
      console.error("Error fetching branches:", error);
      toast.error("Failed to load branches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches(currentPage);
  }, [hospitalId, currentPage]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const filteredBranches = data.branches.filter(branch => 
    branch.branchName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    branch.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
    branch.city.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDeleteBranch = async (branchId) => {
    if (!window.confirm("Are you sure you want to delete this branch? This action is permanent (soft delete).")) return;
    try {
      const res = await superAdminApi.deleteBranch(branchId);
      if (res.status === 200) {
        toast.success("Branch deleted successfully");
        fetchBranches();
      }
    } catch (error) {
      console.error("Error deleting branch:", error);
      toast.error(error.response?.data?.message || "Failed to delete branch");
    }
  };

  const openEditModal = (branch) => {
    setSelectedBranch(branch);
    setIsEditModalOpen(true);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading branches...</p>
      </div>
    );
  }

  return (
    <div className="hospitals-page">
      <div className="hospitals-header-row branches-header">
        <div className="header-left">
          <button className="back-btn" onClick={() => navigate(`/${role === 'admin' ? 'admin' : 'super-admin'}/${role === 'admin' ? 'hospitals' : 'super-admin-hospitals'}`)}>
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>
          <div className="hospital-badge-small">
            <Building2 size={16} />
            <span>{data.hospital?.name}</span>
          </div>
        </div>
        <div className="header-controls">
          <div className="search-wrapper">
            <Search className="search-icon" size={20} />
            <input type="text" placeholder="Search branches..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="stats-actions">
            <div className="stats-pill">Showing {filteredBranches.length} Branches</div>
            {(role === 'superadmin' || role === 'admin') && (<button className="add-hospital-btn" onClick={() => setIsModalOpen(true)}><Plus size={18} /><span>Add Branch</span></button>)}
          </div>
        </div>
      </div>

      <div className="hospitals-grid">
        {filteredBranches.map((branch) => (
          <div key={branch._id} className="hospital-card">
            <div className="hospital-card-header">
              <div className="hospital-icon-wrapper" style={{ backgroundColor: '#f0f9ff', color: '#0369a1' }}>
                <ShieldCheck size={24} />
              </div>
              <div className="hospital-main-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3>{branch.branchName}</h3>
                  <span className="branch-pill" style={{ margin: 0 }}>{branch.BranchCode}</span>
                </div>
                <span className="hospital-type">{branch.city}, {branch.state}</span>
              </div>
              {(role === 'superadmin' || role === 'admin') && (
                <button 
                  className="more-btn" 
                  title="Edit Branch" 
                  onClick={() => openEditModal(branch)}
                >
                  <Edit size={18} />
                </button>
              )}
            </div>

            <div className="hospital-card-body">
              <div className="info-row">
                <MapPin size={16} />
                <span>{branch.location}</span>
              </div>
              <div className="info-row">
                <ShieldCheck size={16} />
                <span>Contact: {branch.contactPerson}</span>
              </div>
              <div className="info-row">
                <Phone size={16} />
                <span>{branch.phone}</span>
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
                onClick={() => navigate(`/${role === 'admin' ? 'admin' : 'super-admin'}/branch-detail/${branch._id}`, { 
                  state: { 
                    branch: { 
                      ...branch, 
                      parentHospital: data.hospital 
                    } 
                  } 
                })}
              >
                <span>View Details</span>
                <ChevronRight size={16} />
              </button>
              {role === 'superadmin' && (
                <button className="delete-btn" title="Delete Branch" onClick={() => handleDeleteBranch(branch._id)}>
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

      {filteredBranches.length === 0 && (
        <div className="no-results">
          <ShieldCheck size={48} />
          <h3>No branches found</h3>
          <p>We couldn't find any branches matching your search criteria.</p>
        </div>
      )}

      <AddBranchModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        hospitalId={hospitalId}
        onSuccess={fetchBranches}
      />
      
      {selectedBranch && (
        <EditBranchModal
          isOpen={isEditModalOpen}
          initialData={selectedBranch}
          onClose={() => {
            setIsEditModalOpen(false);
            setSelectedBranch(null);
          }}
          onSuccess={fetchBranches}
        />
      )}
    </div>
  );
}
