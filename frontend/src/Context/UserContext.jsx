import { toast } from "react-toastify";
import { CommonApi } from "../api/apiService";
import React, { createContext, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useApi } from "../api/useApi";
import API from "../api/axiosInstance";

const UserContext = createContext();

export const GlobalUserContextProvider = ({ children }) => {
    const navigate = useNavigate();
    const { request: login, loading: isProcessing, error: apiError } = useApi(CommonApi.login);


    // Get user from localStorage initially
    const [currentUser, setCurrentUser] = React.useState(() => {
        const data = localStorage.getItem("current_user");

        try {
            return data ? JSON.parse(data) : null;
        } catch (error) {
            localStorage.removeItem("current_user");
            return null;
        }
    });

    React.useEffect(() => {

        const fetchUser = async () => {
            try {

                const user = localStorage.getItem("current_user");
                console.log("user", user);
                const parseData = user ? JSON.parse(user) : null;
                console.log("parseData", parseData);

                // if (!parseData) return toast.error("Session Expired!")
                const res = await API.get("/common/getMe");

                const data = res.data;

                if (data?.success && data?.data) {
                    setCurrentUser(data.data);

                    localStorage.setItem(
                        "current_user",
                        JSON.stringify(data.data)
                    );

                    if (data?.token) {
                        localStorage.setItem("token", data.token);
                    }
                } else {
                    throw new Error("Session expired");
                }
            } catch (error) {
                console.log("Fetch User Error:", error);

                if (error.code === "ECONNABORTED") {
                    toast.error("Request timeout (10s). Try again.");
                } else {
                    toast.error("Session Expired! Please Login Again");
                }

                localStorage.clear();

                setCurrentUser(null);

                navigate("/login", { replace: true });
            }
        };

        fetchUser();
    }, []);

    const loginUser = async (email, password) => {
        try {
            const res = await login({ email, password });

            const { token, role, profile } = res || {};

            if (!token || !role) {
                toast.error("Invalid login response");
                navigate("/login", { replace: true });
            }

            localStorage.setItem("token", token);
            localStorage.setItem("role", role);
            localStorage.setItem("current_user", JSON.stringify(profile));
            setCurrentUser(profile)

            toast.success("Login Success");

            // role-based redirect
            const roleRedirectMap = {
                personalAssistant: "/pa",
                doctor: "/dr",
                superadmin: "/super-admin",
                admin: "/admin",
                medicalDirector: "/md",
            };

            navigate(roleRedirectMap[role] || "/login", { replace: true });

        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                err.message ||
                "Authentication failed"
            );
        }
    };

    // Logout function
    const logout = async () => {
        try {
            // await logoutApi();

            localStorage.removeItem("current_user");
            localStorage.removeItem("token");

            setCurrentUser(null);

            navigate("/login", { replace: true });

            toast.success("Logout Success");
        } catch (error) {
            console.log("Logout Error:", error);
        }
    };

    // Memoized context value
    const contextValue = React.useMemo(
        () => ({
            currentUser,
            setCurrentUser,
            loginUser,
            logout,
            isProcessing,
            apiError

        }),
        [currentUser]
    );


    return (
        <UserContext.Provider value={contextValue}>
            {children}
        </UserContext.Provider>
    );
}
// Custom Hook
export const UserContextHook = () => {
    return useContext(UserContext);
};