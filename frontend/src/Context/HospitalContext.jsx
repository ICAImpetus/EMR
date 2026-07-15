import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { UserContextHook } from "./UserContext";
import { superAdminApi } from "../api/apiService";

export const HospitalContext = createContext();

export const GlobalHospitalContextProvider = ({ children }) => {
    const { currentUser } = UserContextHook();

    const role = currentUser?.role?.toLowerCase();

    const isSuperAdmin = role === "superadmin";
    const isDoctor = role === "doctor";
    const isExecutive = role === "executive";
    const isAdmin = ["superadmin", "admin"].includes(role);
    const isNonAdmin = [
        "doctor",
        "personalAssistant",
    ].includes(role);

    const [selectedHospital, setSelectedHospital] = useState(null);
    const [selectedBranch, setSelectedBranch] = useState(null);
    const [branchCount, setBranchCount] = useState(0);

    /**
     * Fetch Hospitals
     */
    const {
        data: hospitalsData,
        isFetching: hospitalsLoading,
        error: hospitalsError,
        refetch: refetchHospital,
    } = useQuery({
        queryKey: ["hospitals"],
        queryFn: async () => {
            const res = await superAdminApi.getHospitals();
            return res.data;
        },
        enabled: isAdmin,
    });

    /**
     * Show error
     */
    useEffect(() => {
        if (hospitalsError) {
            toast.error("Failed to fetch hospitals");
        }
    }, [hospitalsError]);

    /**
     * Set hospital for non-admin users
     */
    useEffect(() => {
        if (
            isNonAdmin &&
            currentUser?.hospitals?.length &&
            !selectedHospital
        ) {
            setSelectedHospital(
                currentUser.hospitals[0] || null
            );
        }
    }, [currentUser, isNonAdmin, selectedHospital]);

    /**
     * Set branch for doctor
     */
    useEffect(() => {
        if (isDoctor && currentUser?.refId?.branch && !selectedBranch) {
            setSelectedBranch(currentUser.refId.branch);
        }
    }, [currentUser, isDoctor, selectedBranch]);

    /**
     * Default hospital for Admin/SuperAdmin
     */
    useEffect(() => {
        if (
            isAdmin &&
            hospitalsData?.data?.length &&
            !selectedHospital
        ) {
            setSelectedHospital(hospitalsData.data[0]._id);
            setBranchCount(hospitalsData.data[0].branchCount || 0);
        }
    }, [hospitalsData, isAdmin, selectedHospital]);

    const hospitals = hospitalsData?.data || [];

    const loading = {
        hospitals: hospitalsLoading,
    };

    const errors = {
        hospitals: hospitalsError,
    };

    const contextValue = useMemo(
        () => ({
            isSuperAdmin,
            isAdmin,
            isNonAdmin,
            isDoctor,
            role,

            hospitals,

            selectedHospital,
            selectedBranch,
            branchCount,

            loading,
            errors,

            setSelectedHospital,
            setSelectedBranch,
            setBranchCount,

            refetchHospital,
        }),
        [
            isSuperAdmin,
            isAdmin,
            isNonAdmin,
            isDoctor,
            role,

            hospitals,

            selectedHospital,
            selectedBranch,
            branchCount,

            loading,
            errors,

            refetchHospital,
        ]
    );

    return (
        <HospitalContext.Provider value={contextValue}>
            {children}
        </HospitalContext.Provider>
    );
};

export const HospitalContextHook = () => useContext(HospitalContext);