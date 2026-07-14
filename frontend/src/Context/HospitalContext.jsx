import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { UserContextHook } from "./UserContext";
import { useQuery } from "@tanstack/react-query";
import { CommonApi, superAdminApi } from "../api/apiService";

export const HospitalContext = createContext();

const filterOptions = [
    { key: "Today", value: "today" },
    { key: "Yesterday", value: "yesterday" },
    { key: "Last 7 Days", value: "last7" },
    { key: "Last 30 Days", value: "last30" },
    { key: "Last 3 Month", value: "last3M" }
];

export const GlobalHospitalContextProvider = ({ children }) => {


    const today = new Date();

    const startOfToday = new Date(today);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(today);
    endOfToday.setHours(23, 59, 59, 999);

    const { currentUser } = UserContextHook();
    const role = currentUser?.role?.toLowerCase();

    console.log("role", role);

    const isSuperAdmin = role === "superadmin";
    const isSuperManager = role === "supermanager";
    const isExecutive = role === "executive";
    const isDoctor = role === "doctor"
    const isAdmin = ["superadmin", "admin"].includes(role);
    const isNonAdmin = ["teamleader", "supermanager", "executive", "doctor"].includes(role);



    const [selectedHospital, setSelectedHospital] = useState(
        isNonAdmin
            ? currentUser?.hospitals?.[0]?.hospitalId?._id || null
            : null
    );

    const [selectedBranch, setSelectedBranch] = useState(isDoctor ? currentUser?.refId?.branch || null : null);
    const [branchCount, setBranchCount] = useState(0);

    const {
        data: hospitalsData,
        isFetching: hospitalsLoading,
        error: hospitalsError,
        refetch: refetchHospital
    } = useQuery({
        queryKey: ["hospitals"],
        queryFn: async () => {
            const res = await superAdminApi.getHospitals();
            return res.data;
        },
        enabled: !isExecutive && !isDoctor,
        onError: () => toast.error("Failed to fetch hospitals")
    });

    useEffect(() => {
        if (hospitalsData?.data?.length && !selectedHospital) {
            // console.log("hospitalsData", hospitalsData);

            setSelectedHospital(hospitalsData.data[0]?._id);
            // console.log("hospitalsData.data[0]?._id", hospitalsData.data[0]?._id);
            // console.log("selectes", selectedHospital);

            setBranchCount(hospitalsData.data[0]?.branchCount);
        }
    }, [hospitalsData]);


    const hospitals = hospitalsData?.data || [];
    // const branches = branchesData?.data || [];
    // const admins = adminsData?.data || [];

    // const analytics =
    //     dashboardData?.analytics || {};

    // const branchFollowups =
    //     dashboardData?.branchFollowups || {};

    // const codeAlerts =
    //     dashboardData?.codeAlerts || [];



    const loading = {
        hospitals: hospitalsLoading,
        // branches: branchesLoading,
        // dashboard: dashboardLoading,
        // users: usersLoading,
        // admins: adminsLoading,
        // auditLogs: auditLogsLoading,
        // appointmentLoading,
        // pastAppointmentLoading,


        // isAnyLoading:
        //     hospitalsLoading ||
        //     branchesLoading ||
        //     dashboardLoading
    };

    const errors = {
        hospitals: hospitalsError,
        // branches: branchesError,
        // dashboard: dashboardError,
        // users: usersError,
        // admins: adminsError,
        // auditLogs: auditLogsError,
        // appointmentError,
        // pastAppointmentError
    };

    const contextValue = useMemo(() => ({
        isSuperAdmin,
        isAdmin,
        hospitals,
        // branches,
        // userData: users,
        // admins,
        // allLogs,
        // branchCount,

        // analytics,
        // metrics,
        // forms,
        // codeAlerts,
        // branchFollowups,
        // codeAlertsData,

        // dateFilter,

        // appointments,
        // pastappointments,

        selectedHospital,
        selectedBranch,

        // pagination,
        // filter,
        // dateRange,

        // filterOptions,


        // setDateFilter,
        // setSelectedHospital,
        // setAppointments,
        // setSelectedBranch,
        // setPagination,
        // setFilter,
        // setForms,
        // setDateRangeFilter,
        // setDateRange,

        // isSuperAdmin,
        // isAdmin,
        // isNonAdmin,
        // role,

        // loading,
        // errors,

        // refetchDashboard,
        refetchHospital,
        // refetchAdmins,
        // refetchUsers,
        // refetchAppointments,
        // dateRangeFilter,
        // handleFilterChange

    }), [
        isSuperAdmin,
        isAdmin,
        hospitals,
        // branches,
        // users,
        // admins,
        // allLogs,
        // branchCount,
        // analytics,
        // metrics,
        // forms,
        // codeAlerts,
        // branchFollowups,
        // codeAlertsData,
        // selectedHospital,
        // selectedBranch,
        // pagination,
        // appointmentData,
        // pastAppointmentData,
        // filter,
        // dateRangeFilter,
        // isSuperAdmin,
        // isAdmin,
        // isNonAdmin,
        // role,
        // loading,
        // errors,
        // dateRange,
        // handleFilterChange
    ]);

    return (
        <HospitalContext.Provider value={contextValue}>
            {children}
        </HospitalContext.Provider>
    );



}

export const HospitalContextHook = () => {
    return useContext(HospitalContext);
};