import React, { useState, useEffect, useRef } from "react";
import {
  UserPlus,
  Trash2,
  Key,
  UserCircle,
  Building2,
  Search,
  ChevronDown,
  X,
  Loader2,
  CheckCircle,
  Briefcase,
  Mail,
  Lock,
  Phone,
  Stethoscope,
  Filter,
} from "lucide-react";
import "./Users.css";
import { superAdminApi } from "../../api/apiService";
import { UserCog } from "lucide-react";
import Pagination from "../Common/Pagination";
import { HospitalContextHook } from "../../Context/HospitalContext";

const SearchableMultiSelect = ({
  options,
  selectedValues,
  onSelect,
  placeholder,
  icon: Icon,
  disabledOptions = [],
  editUserId = null,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const filteredOptions = options.filter((opt) =>
    opt.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const toggleOption = (id) => {
    // If option is disabled (already assigned to someone else), don't allow selection
    if (disabledOptions.includes(id)) return;

    const isSelected = selectedValues.includes(id);
    if (isSelected) {
      onSelect(selectedValues.filter((v) => v !== id));
    } else {
      onSelect([...selectedValues, id]);
    }
  };

  const removeValue = (e, id) => {
    e.stopPropagation();
    onSelect(selectedValues.filter((v) => v !== id));
  };

  return (
    <div className="searchable-multi-select" ref={wrapperRef}>
      <div className="select-trigger" onClick={() => setIsOpen(!isOpen)}>
        <Icon size={18} className="trigger-icon" />
        <div className="selected-pills">
          {selectedValues.length > 0 ? (
            selectedValues.map((id) => {
              const opt = options.find((o) => o._id === id);
              return (
                <span key={id} className="select-pill">
                  {opt?.name}
                  {opt?.adminId && opt.adminId.role !== "superadmin" && (
                    <span
                      style={{
                        fontSize: "10px",
                        color: "#94a3b8",
                        marginLeft: "5px",
                      }}
                    >
                      ({opt.adminId.name})
                    </span>
                  )}
                  <X size={12} onClick={(e) => removeValue(e, id)} />
                </span>
              );
            })
          ) : (
            <span className="placeholder">{placeholder}</span>
          )}
        </div>
        <ChevronDown size={18} className={`chevron ${isOpen ? "open" : ""}`} />
      </div>

      {isOpen && (
        <div className="select-dropdown">
          <div className="dropdown-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              autoFocus
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="dropdown-options">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isDisabled = disabledOptions.includes(opt._id);
                // Even if disabled, if it's CURRENTLY selected (for this user), we show it as selected but enabled
                return (
                  <div
                    key={opt._id}
                    className={`dropdown-option ${selectedValues.includes(opt._id) ? "selected" : ""} ${isDisabled ? "disabled" : ""}`}
                    onClick={() => toggleOption(opt._id)}
                    style={{
                      opacity: isDisabled ? 0.6 : 1,
                      cursor: isDisabled ? "not-allowed" : "pointer",
                      pointerEvents: isDisabled ? "none" : "auto",
                    }}
                  >
                    <div className="option-checkbox">
                      {selectedValues.includes(opt._id) && (
                        <CheckCircle size={14} />
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontWeight: 600 }}>{opt.name}</span>
                      {opt.adminId && opt.adminId.role !== "superadmin" && (
                        <span
                          style={{
                            fontSize: "11px",
                            color: isDisabled ? "#ef4444" : "#94a3b8",
                          }}
                        >
                          {isDisabled ? "Already Assigned to: " : "Admin: "}
                          {opt.adminId.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="no-options">No results found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const currentUserRole = localStorage.getItem("role"); // 'admin' or 'medicalDirector'
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState(1); // 1: Choose Role, 2: Form
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isEditMode, setIsEditMode] = useState(false);
  const [editUserId, setEditUserId] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    contact: "",
    password: "",
    creationfor: [],
    role: "admin",
    experience: "",
    whatsappNumber: "",
    sameAsContact: false,
  });

  const [selectedRole, setSelectedRole] = useState("all");
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);

  const { hospitals, selectedHospital, setSelectedHospital } = HospitalContextHook()

  console.log("selectedHospital", selectedHospital);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async (page = currentPage) => {
    setLoading(true);
    try {
      const [usersRes] = await Promise.all([
        superAdminApi.getAllUsers({ page, limit: 10, selectedHospital }),
      ]);

      setUsers(usersRes.data.data || []);
      setPagination(usersRes.data.pagination);

    } catch (err) {
      console.error("Error fetching users:", err);
      setError("Failed to load user management data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData(currentPage);
  }, [currentPage]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (isEditMode) {
        // Prepare payload excluding password if empty
        const payload = { ...formData };
        if (!payload.password) delete payload.password;

        if (formData.role === "personalAssistant") {
          await superAdminApi.updateUser(editUserId, {
            ...payload,
            paObject: {
              assignDoctors: formData.doctorId,
              shiftTiming: formData.shiftTiming || "General Shift",
              experience: formData.experience,
              qualification: formData.qualification,
            },
          });
        } else if (formData.role === "doctor") {
          await superAdminApi.updateUser(editUserId, {
            ...payload,
            doctorObject: {
              experience: formData.experience,
              qualification: formData.qualification,
            },
          });
        } else {
          await superAdminApi.updateUser(editUserId, payload);
        }
        alert(`${formatRoleName(formData.role)} updated successfully`);
        setIsModalOpen(false);
        fetchInitialData();
        resetForm();
      } else {
        if (formData.role === "personalAssistant") {
          await superAdminApi.createPA({
            ...formData,
            hospital: Array.isArray(formData.creationfor)
              ? formData.creationfor[0]
              : formData.creationfor,
            branch: Array.isArray(formData.creationfor)
              ? formData.creationfor[0]
              : formData.creationfor, // Simplified for now
          });
        } else if (formData.role === "doctor") {
          await superAdminApi.addDoctor({
            ...formData,
            hospital: Array.isArray(formData.creationfor)
              ? formData.creationfor[0]
              : formData.creationfor,
            branch: Array.isArray(formData.creationfor)
              ? formData.creationfor[0]
              : formData.creationfor,
          });
        } else {
          await superAdminApi.addAdminUser(formData);
        }

        alert(`${formatRoleName(formData.role)} created successfully`);
        setIsModalOpen(false);
        fetchInitialData();
        resetForm();
      }
    } catch (err) {
      console.error(
        isEditMode ? "Error updating user:" : "Error adding user:",
        err,
      );
      alert(
        err.response?.data?.message ||
        (isEditMode ? "Failed to update user" : "Failed to create user."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      contact: "",
      password: "",
      creationfor: [],
      role: "admin",
      experience: "",
      whatsappNumber: "",
      sameAsContact: false,
    });
    setModalStep(1);
    setIsEditMode(false);
    setEditUserId(null);
  };

  const openEditModal = (user) => {
    setFormData({
      name: user.name || "",
      email: user.email || "",
      contact: user.contact || "",
      password: "", // blank password for edit, only update if typed
      creationfor:
        user.hospitalIds && user.hospitalIds.length > 0
          ? user.hospitalIds.map((h) => h._id)
          : user.hospitalId
            ? [user.hospitalId._id || user.hospitalId]
            : [],
      role: user.role || "admin",
      experience: user.experience || "",
      doctorId:
        user.paObject?.assignDoctors?._id || user.paObject?.assignDoctors || "",
      shiftTiming: user.paObject?.shiftTiming || "",
      qualification: user.paObject?.qualification || user.qualification || "",
      whatsappNumber: user.whatsappNumber || "",
      sameAsContact: user.contact === user.whatsappNumber && !!user.contact,
    });
    setEditUserId(user._id);
    setIsEditMode(true);
    setModalStep(2); // Skip role selection
    setIsModalOpen(true);
  };

  const handleDeleteUser = async (userId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this user? This action is permanent (soft delete).",
      )
    )
      return;
    try {
      await superAdminApi.deleteGenericUser(userId);
      alert("User deleted successfully");
      fetchInitialData();
    } catch (err) {
      console.error("Error deleting user:", err);
      alert(err.response?.data?.message || "Failed to delete user");
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole =
      selectedRole === "all" ||
      user.role?.toLowerCase() === selectedRole.toLowerCase();

    return matchesSearch && matchesRole;
  });

  const getRoleBadgeClass = (role) => {
    switch (role?.toLowerCase()) {
      case "admin":
        return "role-admin";
      case "medicaldirector":
        return "role-medical-director";
      case "doctor":
        return "role-doctor";
      case "personalassistant":
        return "role-personal-assistant";
      case "personalAssistant":
        return "role-personal-assistant";
      default:
        return "";
    }
  };

  const formatRoleName = (role) => {
    if (role === "medicalDirector") return "Medical Director";
    if (role === "personalAssistant") return "Personal Assistant";
    return role?.charAt(0).toUpperCase() + role?.slice(1);
  };

  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleHospitalChange = (e) => {
    const val = e.target.value;
    setSelectedHospital(val);

  };


  if (loading && users.length === 0) {
    return (
      <div className="user-management-loading">
        <Loader2 className="spin-animation" size={40} />
        <p>Loading User Management...</p>
      </div>
    );
  }



  return (
    <div className="user-management-container">
      <div className="users-header-row">
        <div className="header-left">
          <h1>User Management</h1>
          <p>You have total {users.length} users in the system.</p>
        </div>
        <div className="header-right">
          <div className="search-box">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="filter-actions" style={{ position: "absolute", display: 'flex', justifyContent: "center", alignItems: "center" }}>
            <button
              className="secondary-action-btn"
              onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
            >
              <ChevronDown
                size={16}
                className={isRoleDropdownOpen ? "open" : ""}
              />
              <span>
                {selectedRole === "all"
                  ? "All Roles"
                  : formatRoleName(selectedRole)}
              </span>
            </button>
            {/* <Filter size={16} /> */}



            {isRoleDropdownOpen === true && (
              <div
                className="filter-dropdown"
                style={{
                  position: "absolute",
                  top: "calc(100% + 4px)",
                  right: 0,
                  background: "white",
                  border: "1px solid var(--border-color)",
                  borderRadius: "12px",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
                  zIndex: 100,
                  minWidth: "200px",
                  padding: "6px",
                  animation: "dropdownFade 0.2s ease-out",
                }}
              >
                {[
                  "all",
                  "admin",
                  "medicalDirector",
                  "doctor",
                  "personalAssistant",
                ].map((role) => (
                  <div
                    key={role}
                    className={`dropdown-option ${selectedRole === role ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedRole(role);
                      setIsRoleDropdownOpen(false);
                    }}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontSize: "0.875rem",
                      color:
                        selectedRole === role
                          ? "var(--primary-color)"
                          : "var(--text-medium)",
                      background:
                        selectedRole === role
                          ? "var(--primary-light)"
                          : "transparent",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      fontWeight: selectedRole === role ? "600" : "400",
                    }}
                  >
                    {selectedRole === role && <CheckCircle size={14} />}
                    {formatRoleName(role)}
                  </div>
                ))}
              </div>
            )}
          </div>


          <div className="sa-filter-group">
            <select
              className="sa-hospital-select"
              value={selectedHospital}
              onChange={handleHospitalChange}
            >
              {!selectedHospital && <option value="">Select Hospital</option>}
              {hospitals.map(h => (
                <option key={h._id} value={h._id}>{h.name}</option>
              ))}
            </select>
          </div>
          <button className="add-user-btn" onClick={() => setIsModalOpen(true)}>
            <UserPlus size={18} />
            <span>Add User</span>
          </button>
        </div>
      </div>

      <div className="users-table-container">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>User Details</th>
                <th>Email Address</th>
                <th>Account Role</th>
                <th>Affiliated Hospital</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user._id}>
                  <td>
                    <div className="user-info-cell">
                      <div className="user-avatar">
                        {getInitials(user.name)}
                      </div>
                      <div className="user-name-group">
                        <span className="user-full-name">{user.name}</span>
                        <span className="mobile-only-email">{user.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="desktop-only-cell">
                    <span className="user-email-text">{user.email}</span>
                  </td>
                  <td>
                    <span
                      className={`role-badge ${getRoleBadgeClass(user.role)}`}
                    >
                      {formatRoleName(user.role)}
                    </span>
                  </td>
                  <td>
                    <div
                      className="hortizontal-list-tags"
                      style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}
                    >
                      {user.hospitalIds && user.hospitalIds.length > 0 ? (
                        user.hospitalIds.map((hosp, i) => (
                          <span
                            key={i}
                            className="hospital-tag"
                            title={hosp.name}
                          >
                            <Building2 size={12} />
                            {hosp.name}
                          </span>
                        ))
                      ) : (
                        <span className="hospital-tag">
                          <Building2 size={12} />
                          {user.hospitalId?.name ||
                            user.hospital?.name ||
                            "Global Admin"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div
                      className="actions-cell"
                      style={{ justifyContent: "flex-end" }}
                    >
                      {(() => {
                        const canUpdate =
                          currentUserRole === "superadmin" ||
                          currentUserRole === "admin" ||
                          (currentUserRole === "medicalDirector" &&
                            (user.role === "doctor" ||
                              user.role === "personalAssistant"));

                        return (
                          canUpdate && (
                            <button
                              className="action-icon-btn btn-update-profile"
                              title="Update Profile"
                              onClick={() => openEditModal(user)}
                            >
                              <UserCircle size={18} />
                            </button>
                          )
                        );
                      })()}

                      {currentUserRole === "superadmin" && (
                        <button
                          className="action-icon-btn btn-delete"
                          title="Delete User"
                          onClick={() => handleDeleteUser(user._id)}
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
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

        {filteredUsers.length === 0 && (
          <div className="no-users-view">
            <p>No users found matching "{searchTerm}"</p>
          </div>
        )}
      </div>

      {/* ADD / EDIT USER MODAL */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content premium-modal">
            <header className="modal-header">
              <h3>
                {isEditMode
                  ? `Edit ${formatRoleName(formData.role)}`
                  : modalStep === 1
                    ? "Select User Role"
                    : `Create New ${formatRoleName(formData.role)}`}
              </h3>
              <button
                className="close-modal-btn"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
              >
                <X size={20} />
              </button>
            </header>

            <div className="modal-body">
              {modalStep === 1 ? (
                <div className="role-selection-grid">
                  {/* SUPERADMIN VIEW: Can create Admin and MD */}
                  {currentUserRole === "superadmin" && (
                    <>
                      <div
                        className="role-option-card"
                        onClick={() => {
                          setFormData({ ...formData, role: "admin" });
                          setModalStep(2);
                        }}
                      >
                        <div className="role-icon-box admin-icon">
                          <UserCog size={24} />
                        </div>
                        <h4>Administrator</h4>
                        <p>
                          Manage hospital entities and high-level
                          configurations.
                        </p>
                      </div>
                      <div
                        className="role-option-card"
                        onClick={() => {
                          setFormData({ ...formData, role: "medicalDirector" });
                          setModalStep(2);
                        }}
                      >
                        <div className="role-icon-box director-icon">
                          <UserCircle size={24} />
                        </div>
                        <h4>Medical Director</h4>
                        <p>
                          Oversee clinical quality and medical staff
                          departments.
                        </p>
                      </div>
                    </>
                  )}

                  {/* ADMIN VIEW: Can create MD and PA */}
                  {currentUserRole === "admin" && (
                    <>
                      <div
                        className="role-option-card"
                        onClick={() => {
                          setFormData({ ...formData, role: "medicalDirector" });
                          setModalStep(2);
                        }}
                      >
                        <div className="role-icon-box director-icon">
                          <UserCircle size={24} />
                        </div>
                        <h4>Medical Director</h4>
                        <p>Assign clinical leadership for managed hospitals.</p>
                      </div>
                      <div
                        className="role-option-card"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            role: "personalAssistant",
                          });
                          setModalStep(2);
                        }}
                      >
                        <div className="role-icon-box pa-icon">
                          <Briefcase size={24} />
                        </div>
                        <h4>Personal Assistant</h4>
                        <p>
                          Support clinical activities and patient management.
                        </p>
                      </div>
                    </>
                  )}

                  {/* MEDICAL DIRECTOR VIEW: Can only create PA */}
                  {currentUserRole === "medicalDirector" && (
                    <div
                      className="role-option-card"
                      onClick={() => {
                        setFormData({ ...formData, role: "personalAssistant" });
                        setModalStep(2);
                      }}
                    >
                      <div className="role-icon-box pa-icon">
                        <Briefcase size={24} />
                      </div>
                      <h4>Personal Assistant</h4>
                      <p>Add support staff for your departments.</p>
                    </div>
                  )}
                </div>
              ) : (
                <form className="user-creation-form" onSubmit={handleAddUser}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Full Name</label>
                      <div className="input-with-icon">
                        <UserCircle size={18} />
                        <input
                          type="text"
                          required
                          placeholder="Enter full name"
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Email Address</label>
                      <div className="input-with-icon">
                        <Mail size={18} />
                        <input
                          type="email"
                          required
                          placeholder="example@emr.com"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Contact Number</label>
                      <div className="input-with-icon">
                        <div style={{ display: 'flex', width: '100%', gap: '8px' }}>
                          <span style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '0 10px',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            fontWeight: '600',
                            color: '#64748b'
                          }}>+91</span>
                          <input
                            type="tel"
                            required
                            placeholder="10-digit number"
                            value={formData.contact}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                              setFormData({
                                ...formData,
                                contact: val,
                                whatsappNumber: formData.sameAsContact ? val : formData.whatsappNumber
                              });
                            }}
                            style={{ flex: 1 }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>WhatsApp Number</label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer', color: 'var(--primary-color)' }}>
                          <input
                            type="checkbox"
                            checked={formData.sameAsContact}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormData({
                                ...formData,
                                sameAsContact: checked,
                                whatsappNumber: checked ? formData.contact : formData.whatsappNumber
                              });
                            }}
                          />
                          Same as Contact
                        </label>
                      </div>
                      <div className="input-with-icon">
                        <div style={{ display: 'flex', width: '100%', gap: '8px' }}>
                          <span style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '0 10px',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            fontWeight: '600',
                            color: '#64748b'
                          }}>+91</span>
                          <input
                            type="tel"
                            placeholder="10-digit number"
                            value={formData.sameAsContact ? formData.contact : formData.whatsappNumber}
                            disabled={formData.sameAsContact}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                              setFormData({ ...formData, whatsappNumber: val });
                            }}
                            style={{ flex: 1 }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="form-group">
                      <label>
                        Password{" "}
                        {isEditMode && "(Leave blank to keep unchanged)"}
                      </label>
                      <div className="input-with-icon">
                        <Lock size={18} />
                        <input
                          type="password"
                          required={!isEditMode}
                          placeholder="Min 6 characters"
                          value={formData.password}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              password: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-group full-width">
                      <label>Assign Hospital</label>
                      <SearchableMultiSelect
                        options={hospitals}
                        selectedValues={
                          Array.isArray(formData.creationfor)
                            ? formData.creationfor
                            : formData.creationfor
                              ? [formData.creationfor]
                              : []
                        }
                        onSelect={(values) =>
                          setFormData({ ...formData, creationfor: values })
                        }
                        placeholder="Select hospitals..."
                        icon={Building2}
                        disabledOptions={
                          formData.role === "admin"
                            ? hospitals
                              .filter(
                                (h) =>
                                  h.adminId &&
                                  h.adminId.role !== "superadmin" &&
                                  h.adminId._id !== editUserId,
                              )
                              .map((h) => h._id)
                            : []
                        }
                        editUserId={editUserId}
                      />
                    </div>

                    {formData.role === "personalAssistant" && (
                      <div className="form-group full-width">
                        <label>Assign Doctor</label>
                        <div className="input-with-icon">
                          <Stethoscope size={18} />
                          <select
                            required
                            value={formData.doctorId || ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                doctorId: e.target.value,
                              })
                            }
                          >
                            <option value="">Select a Doctor</option>
                            {users
                              .filter((u) => u.role === "doctor")
                              .map((doc) => (
                                <option key={doc._id} value={doc._id}>
                                  {doc.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {(formData.role === "admin" ||
                      formData.role === "personalAssistant") && (
                        <div className="form-group full-width">
                          <label>Years of Experience</label>
                          <div className="input-with-icon">
                            <Briefcase size={18} />
                            <input
                              type="number"
                              placeholder="e.g. 5"
                              value={formData.experience}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  experience: e.target.value,
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                  </div>

                  <footer className="form-footer">
                    {!isEditMode && (
                      <button
                        type="button"
                        className="btn-back"
                        onClick={() => setModalStep(1)}
                      >
                        Back
                      </button>
                    )}
                    <button
                      type="submit"
                      className="btn-save"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <Loader2 className="spin-animation" size={18} />
                      ) : (
                        <CheckCircle size={18} />
                      )}
                      <span>{isSubmitting ? "Saving..." : "Save User"}</span>
                    </button>
                  </footer>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
