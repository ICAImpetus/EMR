import React, { useState } from 'react';
import "./Sidebar.css"
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faDashboard, faUserMd, faUserInjured, faUser, faBuilding, 
  faUsers, faClipboard, faHistory, faCog, faDatabase, faShieldAlt, faUserPlus, faFileAlt 
} from '@fortawesome/free-solid-svg-icons';
import { faBell } from '@fortawesome/free-regular-svg-icons';
import { LogOut, Menu, X } from 'lucide-react';
import Header from './Header';

const Sidebar = () => {
    const navigate = useNavigate();
    const role = localStorage.getItem("role"); 
    
    let profile = {};
    try {
        const storedProfile = localStorage.getItem("profile");
        if (storedProfile && storedProfile !== "undefined") {
            profile = JSON.parse(storedProfile);
        }
    } catch (e) {
        console.error("Profile parse error:", e);
    }
    
    const [headline, setHeadline] = useState("Dashboard");
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
    const closeSidebar = () => setIsSidebarOpen(false);

    const handleLogout = () => {
        if (window.confirm("Confirm logout?")) {
            localStorage.clear();
            navigate("/login");
        }
    };

    const navConfig = {
        superadmin: {
            base: "/super-admin",
            items: [
                { to: "/super-admin/dashboard", icon: faDashboard, label: "Dashboard" },
                { to: "/super-admin/super-admin-hospitals", icon: faBuilding, label: "Hospitals" },
                { to: "/super-admin/prescription-template", icon: faFileAlt, label: "Rx Template" },
                { to: "/super-admin/user-management", icon: faUsers, label: "User Management" },
                { to: "/super-admin/system-logs", icon: faDatabase, label: "System Logs" },
                // { to: "/super-admin/settings", icon: faCog, label: "Global Configs" },
            ]
        },
        admin: {
            base: "/admin",
            items: [
                { to: "/admin/dashboard", icon: faDashboard, label: "Dashboard" },
                { to: "/admin/hospitals", icon: faBuilding, label: "Hospitals" },
                { to: "/admin/prescription-template", icon: faFileAlt, label: "Rx Template" },
                { to: "/admin/user-management", icon: faUserMd, label: "User Management" },
                // { to: "/admin/staff", icon: faUsers, label: "Support Staff" },
                { to: "/admin/system-logs", icon: faHistory, label: "System Logs" },
                // { to: "/admin/setting", icon: faCog, label: "Profile Settings" },
            ]
        },
        medicalDirector: {
            base: "/md",
            items: [
                { to: "/md/dashboard", icon: faDashboard, label: "Dashboard" },
                { to: "/md/hospitals", icon: faBuilding, label: "Hospitals" },
                { to: "/md/user-management", icon: faUser, label: "User Management" },
                // { to: "/md/history", icon: faHistory, label: "Data History" },
                { to: "/md/system-logs", icon: faDatabase, label: "System Logs" },
                // { to: "/md/setting", icon: faCog, label: "Preferences" },
            ]
        },
        doctor: {
            base: "/dr",
            items: [
                { to: "/dr/dashboard", icon: faDashboard, label: "Medical Dashboard" },
                { to: "/dr/consultation_Queue", icon: faUserMd, label: "Patient Queue" },
                { to: "/dr/patientRecord", icon: faUserInjured, label: "Health Records" },
                { to: "/dr/setting", icon: faUser, label: "Doctor Profile" },
            ]
        },
        personalAssistant: {
            base: "/pa",
            items: [
                { to: "/pa", icon: faDashboard, label: "Front Desk" },
                { to: "/pa/new_patientregister", icon: faUserPlus, label: "Register Patient" },
                { to: "/pa/pa_initial_assessment", icon: faClipboard, label: "Assessment Desk" },
                { to: "/pa/patienthistory", icon: faHistory, label: "Patient Logs" },
                { to: "/pa/pa_setting", icon: faCog, label: "Desk Settings" },
            ]
        }
    };

    const currentNav = navConfig[role] || { base: "/login", items: [] };

    return (
        <div className="unified-app-shell">
             {/* Mobile Overlay */}
             <div className={`mobile-overlay ${isSidebarOpen ? 'active' : ''}`} onClick={closeSidebar}></div>
            
            <aside className={`global-sidebar ${isSidebarOpen ? 'mobile-open' : ''}`}>
                <header className="sidebar-brand" onClick={() => { navigate(currentNav.base, { replace: true }); closeSidebar(); }}>
                    <div className="brand-icon">EMR</div>
                    <div className="brand-name">Dr.Parcha</div>
                </header>

                <nav className="sidebar-nav">
                    {currentNav.items.map((item, id) => (
                        <NavLink 
                            key={id} 
                            to={item.to} 
                            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                            onClick={() => { setHeadline(item.label); closeSidebar(); }}
                        >
                            <FontAwesomeIcon icon={item.icon} className="link-icon" />
                            <span className="link-text">{item.label}</span>
                        </NavLink>
                    ))}
                    
                    <div className="logout-btn-container">
                        <button className="logout-full-btn" onClick={handleLogout}>
                            <LogOut size={18} />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </nav>

                <footer className="sidebar-user-footer">
                    <div className="user-avatar-circle">{profile.name?.charAt(0) || "U"}</div>
                    <div className="user-details">
                        <h4>{profile.name || "Administrator"}</h4>
                        <span>{role}</span>
                    </div>
                </footer>
            </aside>

            <main className="main-viewport">
                <Header headline={headline} toggleSidebar={toggleSidebar} />

                <section className="viewport-content">
                    <Outlet />
                </section>
            </main>
        </div>
    );
};

export default Sidebar;
