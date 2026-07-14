import { useEffect } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { UserContextHook } from "../Context/UserContext";

const RedirectToDashboard = () => {
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem("token");
        const role = localStorage.getItem("role");

        // If no token → Login page
        if (!token) {
            navigate("/login", { replace: true });
            return;
        }

        // Navigate by role
        if (role === "superadmin") {
            navigate("/super-admin", { replace: true });
        }
        else if (role === "admin") {
            navigate("/admin", { replace: true });
        }
        else if (role === "medicalDirector") {
            navigate("/md", { replace: true });
        }
        else if (role === "doctor") {
            navigate("/dr", { replace: true });
        }
        else if (role === "personalAssistant") {
            navigate("/pa", { replace: true });
        }

        else {
            navigate("/login", { replace: true }); // unknown role
        }
    }, [navigate]);

    return null; // UI nahi chahiye
};

export default RedirectToDashboard;


export const PublicRoute = () => {
    const { currentUser } = UserContextHook();

    return currentUser ? <Navigate to="/" replace /> : <Outlet />;
};

export const ProtectedRoute = () => {
    const { currentUser } = UserContextHook();

    return currentUser ? <Outlet /> : <Navigate to="/login" replace />;
};


