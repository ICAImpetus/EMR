import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'
import { Route, Routes, BrowserRouter } from 'react-router-dom'

// Sidebar Shell
import Sidebar from './components/Sidebar/Sidebar.jsx'

// PA_Pages
import Pa_Dashboard from "./components/Personal_Assistant/Dashbord/Dashbord.jsx"
import NewPatient from './components/Personal_Assistant/NewPatientRegister/NewPatientRegister.jsx'
import Initialassessment from './components/Personal_Assistant/Initial_Assessment/Initial_Assessment.jsx'
import PA_setting from './components/Personal_Assistant/PA_settings/PA_settings.jsx'
import PatientHistory from './components/Personal_Assistant/Patient_History/Patient_History.jsx'
import Users from './components/user_management/Users.jsx'


// Doctor_Pages
import Dr_Dashboard from './components/Doctor/Dr_Dashboard/Dashboard.jsx'
import Consultation_Queue from './components/Doctor/Dr_Consultation_Queue/Consultation_Queue.jsx'
import PatientRecords from './components/Doctor/Dr_Patient_Record/Patient_Record.jsx'
import PrescriptionManagement from './components/Doctor/Dr_Priscription/Priscription.jsx'
import Settings from './components/Doctor/Dr_Settings/Settings.jsx'


//Medical_Director
import MDDashboard from './components/Medical_Director/Dashboard/Dashboard.jsx'

// Admin
import AdminDashboard from './components/Admin/Dashboard/Dashboard.jsx'

// Super Admin
import SuperAdminDashboard from './components/SuperAdmin/Dashboard/Dashboard.jsx'
import Hospitals from './components/Hospital/Hospitals.jsx'
import Branches from './components/Hospital/Branches.jsx'
import BranchDetail from './components/Hospital/Dept&Doc/BranchDetail.jsx'
import TemplateManager from './components/Hospital/PrescriptionTemplate/TemplateManager.jsx'


// Login components
import Loginpage from './components/Loginpage/LoginPage.jsx'
import RedirectToDashboard from './components/Handler.jsx'
import SystemLogs from './components/SystemLogs/SystemLogs.jsx'


function App() {
  const [count, setCount] = useState(0)

  return (
    <Routes>

      {/* Auth-Entry-Routes */}
      <Route path='/' element={<RedirectToDashboard></RedirectToDashboard>}></Route>
      <Route path='/login' element={<Loginpage />}></Route>

      {/* Unified-App-Shell (Shared Sidebar) */}

      {/* PA-Routes */}
      <Route path='/pa' element={<Sidebar />}>
        <Route index element={<Pa_Dashboard />} />
        <Route path='new_patientregister' element={<NewPatient />} />
        <Route path='pa_initial_assessment' element={<Initialassessment />} />
        <Route path='pa_setting' element={<PA_setting />} />
        <Route path='patienthistory' element={<PatientHistory />} />
      </Route>

      {/* Dr-Routes */}
      <Route path='/dr' element={<Sidebar />}>
        <Route index element={<Dr_Dashboard />} />
        <Route path='dashboard' element={<Dr_Dashboard />} />
        <Route path='consultation_Queue' element={<Consultation_Queue />} />
        <Route path='patientRecord' element={<PatientRecords />} />
        <Route path='prescription' element={<PrescriptionManagement />} />
        <Route path='setting' element={<Settings />} />
      </Route>

      {/* MD-Routes */}
      <Route path='/md' element={<Sidebar />}>
        <Route index element={<MDDashboard />} />
        <Route path='dashboard' element={<MDDashboard />} />
        <Route path='hospitals' element={<Hospitals />} />
        <Route path='hospital-branches/:hospitalId' element={<Branches />} />
        <Route path='branch-detail/:branchId' element={<BranchDetail />} />
        <Route path='prescription-template' element={<TemplateManager />} />
        <Route path='user-management' element={<Users />} />
        <Route path='system-logs' element={<SystemLogs />} />
      </Route>

      {/* Admin-Routes */}
      <Route path='/admin' element={<Sidebar />}>
        <Route index element={<AdminDashboard />} />
        <Route path='dashboard' element={<AdminDashboard />} />
        <Route path='hospitals' element={<Hospitals />} />
        <Route path='hospital-branches/:hospitalId' element={<Branches />} />
        <Route path='branch-detail/:branchId' element={<BranchDetail />} />
        <Route path='prescription-template' element={<TemplateManager />} />
        <Route path='user-management' element={<Users />} />
        <Route path='system-logs' element={<SystemLogs />} />
      </Route>

      {/* Super-Admin-Routes */}
      <Route path='/super-admin' element={<Sidebar />}>
        <Route index element={<SuperAdminDashboard />} />
        <Route path='dashboard' element={<SuperAdminDashboard />} />
        <Route path='super-admin-hospitals' element={<Hospitals />} />                                                                                                            
        <Route path='hospital-branches/:hospitalId' element={<Branches />} />
        <Route path='branch-detail/:branchId' element={<BranchDetail />} />
        <Route path='prescription-template' element={<TemplateManager />} />
        <Route path='user-management' element={<Users />} />
        <Route path='system-logs' element={<SystemLogs />} />
      </Route>

    </Routes>

  )
}

export default App

