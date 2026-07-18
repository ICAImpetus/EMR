import API, { COMMONAPI, PYTHONAPI } from "./axiosInstance";

export const CommonApi = {
  login: (data) => COMMONAPI.post("/login", data)
}

export const personalAssistantApi = {
  registerPatient: (data, params) => API.post("/common/patient/register-patient", data, { params }),
  updatePatient: (data) => API.post("/common/patient/update-patient", data),
  uploadPatientDocuments: (patientId, formData, params) => API.post("/common/patient/update-patient", formData, {
    params,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  }),
  fetchIllness: () => API.get("/common/patient/illness"),
  getUsers: (params) => API.get("/users", { params }),
  getProfile: (hospitalId) => API.get("/assitant/auth/profile", {
    params: {
      hospitalId
    }
  }),
  loadPatient: (params) => API.get("/assitant/no-assessment-patient", { params }),
  assessmentsPatient: (params) => API.get("/assitant/get-assessment-patient", { params }),
  getAllPatient: (params = {}) =>
    API.get("/assitant/all-patient-record", {
      params: {
        startDate: params?.date?.startDate,
        endDate: params?.date?.endDate,
        ...params
      }
    }),

  saveInitialAssessments: (data, params) => API.post(`/assitant/intital-assement`, data, { params }),

};

export const doctorApi = {
  loadPatient: (params) => API.get("/doctor/today-Patient", { params }),
  getAllPatient: (params = {}) => API.get("/doctor/all-patient-record", {
    params: {
      startDate: params?.date?.startDate,
      endDate: params?.date?.endDate,
      ...params
    }
  }),
  getPatientHistory: (params) => API.get("/doctor/patient-history", { params }),
  getAllIllnessAndPharmacydata: async () => API.get('/doctor/all-illness-pharma'),
  savePrescribtion: async (data) => API.post('/doctor/save-prescribtion', data),
  callNextPatient: () => API.post("/doctor/call-next-patient"),

  getIllnessBySymtomps: async (prompt) => PYTHONAPI.post('/ask', prompt),
  summarizePatient: async (patientId) => API.post('/doctor/summarize-ai', { patientId }), // Kept for backend save, but we'll also add a direct one if needed.
  // NEW: Direct RAG calls
  summarizePatientDirect: async (formData, config = {}) => PYTHONAPI.post('/summarise', formData, {
    ...config,
    headers: {
      ...config.headers,
      'Accept': 'application/json'
    }
  }),
  savePatientSummary: async (patientId, summary) => API.post('/doctor/save-summary', { patientId, summary }), // We'll need this backend route
}

export const adminApi = {
  getHospitals: (params) => API.get("/admin/hospital/all-hospitals", { params }),
  getHospitalDashboardStats: (hospitalId) => API.get(`/admin/hospital-dashboard-stats?hospitalId=${hospitalId}`),
};

export const superAdminApi = {
  getStats: () => API.get("/super-admin/admin/superadmin-stats"),
  getHospitalDashboardStats: (hospitalId) => API.get(`/super-admin/admin/hospital-dashboard-stats?hospitalId=${hospitalId}`),
  getHospitals: (params) => API.get("/common/hospital/all-hospitals", { params }),
  getBranches: (hospitalId, params) => API.get(`/common/hospital/all-branches?hospitalId=${hospitalId}`, { params }),
  addHospital: (formData) => API.post("/common/hospital/addHospital", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  }),
  addBranch: (hospitalId, branchData) => API.post(`/common/hospital/add-branch?hospitalId=${hospitalId}`, branchData),
  addDoctor: (hospitalId, branchId, doctorData) => API.post("/doctor/create-doctor", doctorData, {
    params: {
      hospitalId,
      branchId
    }
  }),
  getDoctorsByBranch: (branchId, hospitalId) => API.get(`/doctor/get-all-doctors-by-branch?branchId=${branchId}${hospitalId ? `&hospitalId=${hospitalId}` : ''}`),
  getAssistantByBranch: (branchId, hospitalId) => API.get(`/doctor/get-all-assitant-by-branch?branchId=${branchId}${hospitalId ? `&hospitalId=${hospitalId}` : ''}`),
  addDepartment: (deptData, hospitalId) => API.post(`/common/hospital/new-department${hospitalId ? `?hospitalId=${hospitalId}` : ''}`, deptData),
  getDepartmentsByBranch: (branchId, hospitalId, params) => API.get(`/common/hospital/all-departments?branchId=${branchId}${hospitalId ? `&hospitalId=${hospitalId}` : ''}`, { params }),
  assignDoctorToDepartment: (doctorId, departmentId, hospitalId) => API.put(`/common/hospital/assign-doctor-department${hospitalId ? `?hospitalId=${hospitalId}` : ''}`, { doctorId, departmentId }),
  getAllUsers: (params) => API.get("/super-admin/users/all-users", { params }),
  addAdminUser: (data) => API.post("/super-admin/admin/add-admin", data),
  updateHospital: (hospitalId, hospitalData) => API.put(`/super-admin/hospital/update-hospital?hospitalId=${hospitalId}`, hospitalData),
  deleteHospital: (hospitalId) => API.delete(`/common/hospital/delete-hospital?id=${hospitalId}`),
  updateBranch: (branchId, branchData) => API.put(`/common/hospital/update-branch?branchId=${branchId}`, branchData),
  deleteBranch: (branchId) => API.delete(`/common/hospital/delete-branch?branchId=${branchId}`),
  updateUser: (userId, userData) => API.put(`/super-admin/admin/update-admin?id=${userId}`, userData),
  deleteUser: (userId) => API.delete(`/super-admin/admin/delete-admin?adminId=${userId}`),
  deleteGenericUser: (userId) => API.delete(`/super-admin/admin/delete-user?id=${userId}`),
  createPA: (hospitalId, branchId, paData) => API.post("/doctor/create-pa", paData, {
    params: {
      hospitalId,
      branchId
    }
  }),
  createMedicalDirector: (mdData) => API.post("/super-admin/admin/add-admin", mdData),
  getSystemLogs: (params) => API.get("/super-admin/admin/system-logs", { params }),
}

// ===== Prescription Template API =====
export const prescriptionTemplateApi = {
  getTemplate: (hospitalId) => API.get(`/prescription-template/get-template?hospitalId=${hospitalId}`),
  saveTemplate: (hospitalId, data) => API.post(`/prescription-template/save-template?hospitalId=${hospitalId}`, data),
  uploadAssets: (hospitalId, formData) => API.post(`/prescription-template/upload-assets?hospitalId=${hospitalId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  previewTemplate: (data) => API.post('/prescription-template/preview-template', data),
  getDefaultTemplates: () => API.get('/prescription-template/get-default-templates'),
  renderPrescription: (prescriptionId, hospitalId) => API.get(`/prescription-template/render-prescription?prescriptionId=${prescriptionId}&hospitalId=${hospitalId}`),
};
