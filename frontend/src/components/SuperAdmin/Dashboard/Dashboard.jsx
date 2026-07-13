import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Hospital, Users, UserCog, UserPlus, ShieldCheck,
    Building2, GitBranch, Stethoscope, TrendingUp, Activity,
    Calendar, ChevronRight, LayoutDashboard, Search, Filter
} from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend
} from 'recharts';
import { superAdminApi } from '../../../api/apiService';
import { useApi } from '../../../api/useApi';
import { HospitalContextHook } from '../../../Context/HospitalContext';

const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2'];
const defaultStats = [
    {
        id: "branch",
        label: "Branches",
        value: 0,
        icon: GitBranch,
        gradient: "linear-gradient(135deg, #0891b2, #06b6d4)",
    },
    {
        id: "doc",
        label: "Doctors",
        value: 0,
        icon: Stethoscope,
        gradient: "linear-gradient(135deg, #2563eb, #3b82f6)",
    },
    {
        id: "dept",
        label: "Departments",
        value: 0,
        icon: Building2,
        gradient: "linear-gradient(135deg, #ea580c, #f97316)",
    },
    {
        id: "pat",
        label: "Patients",
        value: 0,
        icon: ShieldCheck,
        gradient: "linear-gradient(135deg, #dc2626, #ef4444)",
    },
];
const SuperAdminDashboard = () => {
    const navigate = useNavigate();
    // const [hospitals, setHospitals] = useState([]);
    // const [selectedHospital, setSelectedHospital] = useState('');
    const [stats, setStats] = useState(defaultStats);
    const [hospitalData, setHospitalData] = useState(null);
    const [loading, setLoading] = useState(true);

    // const { request: fetchHospitalsList } = useApi(superAdminApi.getHospitals);
    const { request: fetchHospitalStats } = useApi(superAdminApi.getHospitalDashboardStats);
    const { hospitals, selectedHospital, setSelectedHospital } = HospitalContextHook()

    // useEffect(() => {
    //     const initData = async () => {
    //         try {
    //             const res = await fetchHospitalsList();
    //             if (res?.data && res.data.length > 0) {
    //                 setHospitals(res.data);
    //                 const defaultHospId = res.data[0]._id;
    //                 setSelectedHospital(defaultHospId);
    //                 await loadStats(defaultHospId);
    //             }
    //         } catch (err) {
    //             console.error("Init dashboard error:", err);
    //         } finally {
    //             setLoading(false);
    //         }
    //     };
    //     initData();
    // }, []);


    const loadStats = async (hId) => {
        if (!hId) return;
        setLoading(true);
        try {
            const res = await fetchHospitalStats(hId);
            if (res?.data) {
                const m = res.data;
                if (m?.counts) {
                    setStats([
                        {
                            ...defaultStats[0],
                            value: m.counts.branchCount || 0,
                        },
                        {
                            ...defaultStats[1],
                            value: m.counts.doctorCount || 0,
                        },
                        {
                            ...defaultStats[2],
                            value: m.counts.departmentCount || 0,
                        },
                        {
                            ...defaultStats[3],
                            value: m.counts.patientCount || 0,
                        },
                    ]);
                } else {
                    setStats(defaultStats);
                }
                setHospitalData(m);
            }
        } catch (err) {
            console.error("Load stats error:", err);
            setStats(defaultStats);
        } finally {
            setLoading(false);
        }
    };

    const handleHospitalChange = (e) => {
        const val = e.target.value;
        setSelectedHospital(val);
        loadStats(val);
    };

    useEffect(() => {
        if (selectedHospital) {
            loadStats(selectedHospital)
        }
    }, [selectedHospital])

    if (loading && stats.length === 0) return <DashboardSkeleton />;

    return (
        <div className="sa-dashboard">
            {/* Header */}
            <div className="sa-dash-header">
                <div className="sa-header-left">
                    <h1 className="sa-dash-title">Super Admin Dashboard</h1>
                    <p className="sa-dash-subtitle">
                        {selectedHospital ? `Viewing analytics for ${hospitals.find(h => h._id === selectedHospital)?.name}` : "Please select a hospital to view analytics."}
                    </p>
                </div>

                <div className="sa-header-actions">
                    <div className="sa-filter-group">
                        <Filter size={16} />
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
                    <div className="sa-dash-date">
                        <Calendar size={14} />
                        <span>{new Date().toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div className={`sa-stats-grid ${selectedHospital ? 'single-hosp' : ''}`}>
                {stats.length > 0 ? stats.map((stat, index) => (
                    <div
                        key={stat.id}
                        className="sa-stat-card"
                        style={{ animationDelay: `${index * 0.05}s` }}
                        onClick={() => {
                            if (stat.id === 'hosp' || stat.id === 'branch') navigate('/super-admin/super-admin-hospitals');
                            if (['adm', 'doc', 'pa'].includes(stat.id)) navigate('/super-admin/user-management');
                        }}
                    >
                        <div className="sa-stat-card-top">
                            <div className="sa-stat-text">
                                <span className="sa-stat-label">{stat.label}</span>
                                <h2 className="sa-stat-value">{stat.value?.toLocaleString() || '0'}</h2>
                            </div>
                            <div className="sa-stat-icon" style={{ background: stat.gradient }}>
                                <stat.icon size={22} strokeWidth={2.2} />
                            </div>
                        </div>
                        <div className="sa-stat-footer">
                            <div className="sa-stat-bar-track">
                                <div
                                    className="sa-stat-bar-fill"
                                    style={{ background: stat.gradient, width: `${Math.min(((stat.value || 0) / Math.max(...stats.map(s => s.value || 1))) * 100, 100)}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>
                )) : (
                    <div className="sa-empty-state">Unable to load metrics. Reconnecting...</div>
                )}
            </div>

            {/* Visual Analytics Section (Only for Single Hospital) */}
            {selectedHospital && hospitalData && (
                <div className="sa-analytics-row">
                    <div className="sa-chart-card animate-slide-up">
                        <div className="sa-card-header">
                            <h3>Branch-wise Patients</h3>
                            <GitBranch size={18} />
                        </div>
                        <div className="sa-chart-container">
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={hospitalData.branchwisePatients}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                    <Tooltip
                                        cursor={{ fill: '#f8fafc' }}
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                    />
                                    <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} barSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="sa-chart-card animate-slide-up" style={{ animationDelay: '0.1s' }}>
                        <div className="sa-card-header">
                            <h3>Doctor Performance</h3>
                            <Stethoscope size={18} />
                        </div>
                        <div className="sa-chart-container">
                            <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                    <Pie
                                        data={hospitalData.doctorPerformance}
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {hospitalData.doctorPerformance.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                    />
                                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Secondary Activity Section */}
            <div className="sa-activity-grid">
                <div className="sa-activity-card">
                    <div className="sa-activity-header">
                        <Activity size={20} />
                        <h3>{selectedHospital ? 'Recent Activities' : 'System Status'}</h3>
                    </div>
                    {selectedHospital && hospitalData ? (
                        <div className="sa-event-list">
                            {hospitalData.recentLogs.length > 0 ? hospitalData.recentLogs.slice(0, 5).map((log, idx) => (
                                <div className="sa-event-item" key={log._id || idx}>
                                    <div className="sa-event-dot" style={{ background: log.action.includes('DELETED') ? '#ef4444' : '#22c55e' }}></div>
                                    <div className="sa-event-content">
                                        <div className="sa-event-main">
                                            <span className="sa-event-text">{log.details || log.action}</span>
                                            <span className="sa-event-performer">By {log.performedByName || log.performedBy?.name || 'System'}</span>
                                        </div>
                                        <span className="sa-event-time">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                </div>
                            )) : (
                                <div className="sa-empty-logs">No recent activities found for this hospital.</div>
                            )}
                        </div>
                    ) : (
                        <div className="sa-event-list">
                            <div className="sa-event-item">
                                <div className="sa-event-dot" style={{ background: '#22c55e' }}></div>
                                <div className="sa-event-content">
                                    <div className="sa-event-main"><span className="sa-event-text">All systems operational</span></div>
                                    <span className="sa-event-time">Live</span>
                                </div>
                            </div>
                            <div className="sa-event-item">
                                <div className="sa-event-dot" style={{ background: '#eab308' }}></div>
                                <div className="sa-event-content">
                                    <div className="sa-event-main"><span className="sa-event-text">Daily backup in progress — 85%</span></div>
                                    <span className="sa-event-time">45 min ago</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="sa-activity-card">
                    <div className="sa-activity-header">
                        <TrendingUp size={20} />
                        <h3>Quick Insights</h3>
                    </div>
                    <div className="sa-insights-grid">
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#16a34a' }}>98.5%</span>
                            <span className="sa-insight-label">Uptime</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#2563eb' }}>24/7</span>
                            <span className="sa-insight-label">Monitoring</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#7c3aed' }}>Active</span>
                            <span className="sa-insight-label">All Nodes</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#ea580c' }}>Secure</span>
                            <span className="sa-insight-label">SSL/TLS</span>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                .sa-dashboard {
                    display: flex;
                    flex-direction: column;
                    gap: 32px;
                    padding-bottom: 40px;
                    animation: sa-fadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1);
                    font-family: 'Inter', -apple-system, sans-serif;
                }
                @keyframes sa-fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

                /* Header */
                .sa-dash-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 20px;
                    padding: 10px 0;
                }
                .sa-dash-title {
                    font-size: 34px;
                    font-weight: 800;
                    background: linear-gradient(135deg, #0f172a 0%, #334155 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    margin: 0;
                    letter-spacing: -1px;
                }
                .sa-dash-subtitle {
                    color: #64748b;
                    font-size: 16px;
                    margin-top: 8px;
                    font-weight: 500;
                }
                .sa-header-actions {
                    display: flex;
                    gap: 16px;
                    align-items: center;
                }
                .sa-filter-group {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    background: rgba(255, 255, 255, 0.7);
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                    padding: 10px 20px;
                    border-radius: 16px;
                    border: 1px solid rgba(255, 255, 255, 0.5);
                    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05), inset 0 0 0 1px rgba(255, 255, 255, 0.8);
                    color: #475569;
                    transition: all 0.3s ease;
                }
                .sa-filter-group:hover {
                    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 1);
                    transform: translateY(-2px);
                }
                .sa-hospital-select {
                    border: none;
                    outline: none;
                    font-size: 15px;
                    font-weight: 600;
                    color: #1e293b;
                    background: transparent;
                    cursor: pointer;
                }
                .sa-dash-date {
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                    color: white;
                    padding: 12px 20px;
                    border-radius: 16px;
                    font-size: 14px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    box-shadow: 0 4px 15px rgba(16, 185, 129, 0.3);
                }

                /* Stats Grid */
                .sa-stats-grid {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 24px;
                }
                .sa-stats-grid.single-hosp {
                    grid-template-columns: repeat(4, 1fr);
                }
                @media (max-width: 1200px) {
                    .sa-stats-grid { grid-template-columns: repeat(3, 1fr); }
                }
                @media (max-width: 900px) {
                    .sa-stats-grid { grid-template-columns: repeat(2, 1fr); }
                }

                /* Premium Stat Card */
                .sa-stat-card {
                    background: rgba(255, 255, 255, 0.7);
                    backdrop-filter: blur(20px);
                    -webkit-backdrop-filter: blur(20px);
                    border-radius: 24px;
                    padding: 28px;
                    border: 1px solid rgba(255, 255, 255, 0.8);
                    box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.5);
                    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;
                    z-index: 1;
                }
                .sa-stat-card::before {
                    content: '';
                    position: absolute;
                    top: 0; left: 0; right: 0; bottom: 0;
                    border-radius: 24px;
                    background: linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%);
                    z-index: -1;
                    opacity: 0;
                    transition: opacity 0.2s ease;
                }
                .sa-stat-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.1), inset 0 0 0 1px rgba(255, 255, 255, 1);
                }
                .sa-stat-card:hover::before {
                    opacity: 1;
                }
                .sa-stat-card-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    margin-bottom: 24px;
                }
                .sa-stat-label {
                    font-size: 13px;
                    font-weight: 700;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 1.2px;
                }
                .sa-stat-value {
                    font-size: 42px;
                    font-weight: 800;
                    color: #0f172a;
                    margin: 8px 0 0;
                    letter-spacing: -1.5px;
                    text-shadow: 0 2px 10px rgba(0,0,0,0.05);
                }
                .sa-stat-icon {
                    width: 60px;
                    height: 60px;
                    border-radius: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    box-shadow: 0 10px 20px -5px rgba(0,0,0,0.2);
                    background-size: 200% auto;
                    transition: 0.5s;
                }
                .sa-stat-card:hover .sa-stat-icon {
                    background-position: right center;
                    transform: rotate(5deg) scale(1.05);
                }
                .sa-stat-bar-track {
                    height: 6px;
                    background: #e2e8f0;
                    border-radius: 10px;
                    overflow: hidden;
                    box-shadow: inset 0 1px 2px rgba(0,0,0,0.1);
                }
                .sa-stat-bar-fill {
                    height: 100%;
                    border-radius: 10px;
                    transition: width 1s cubic-bezier(0.16, 1, 0.3, 1);
                }

                /* Analytics Row with Glassmorphism */
                .sa-analytics-row {
                    display: grid;
                    grid-template-columns: 3fr 2fr;
                    gap: 24px;
                }
                @media (max-width: 1024px) {
                    .sa-analytics-row { grid-template-columns: 1fr; }
                }
                .sa-chart-card {
                    background: rgba(255, 255, 255, 0.6);
                    backdrop-filter: blur(25px);
                    -webkit-backdrop-filter: blur(25px);
                    border-radius: 28px;
                    padding: 30px;
                    border: 1px solid rgba(255, 255, 255, 0.9);
                    box-shadow: 0 15px 35px -10px rgba(0,0,0,0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.6);
                    transition: transform 0.3s ease;
                }
                .sa-chart-card:hover {
                    box-shadow: 0 20px 45px -10px rgba(0,0,0,0.12), inset 0 0 0 1px rgba(255, 255, 255, 0.8);
                }
                .sa-card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 30px;
                }
                .sa-card-header h3 {
                    margin: 0;
                    font-size: 20px;
                    font-weight: 800;
                    color: #1e293b;
                    letter-spacing: -0.5px;
                }
                .sa-chart-container {
                    padding-top: 10px;
                    position: relative;
                }

                /* Activities */
                .sa-activity-grid {
                    display: grid;
                    grid-template-columns: 1.5fr 1fr;
                    gap: 24px;
                }
                @media (max-width: 1024px) {
                    .sa-activity-grid { grid-template-columns: 1fr; }
                }
                .sa-activity-card {
                    background: rgba(255, 255, 255, 0.7);
                    backdrop-filter: blur(20px);
                    border-radius: 28px;
                    padding: 32px;
                    border: 1px solid rgba(255, 255, 255, 0.8);
                    box-shadow: 0 10px 30px -10px rgba(0,0,0,0.05);
                }
                .sa-activity-header {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    margin-bottom: 28px;
                }
                .sa-activity-header h3 {
                    margin: 0;
                    font-size: 20px;
                    font-weight: 800;
                    color: #1e293b;
                }

                .sa-event-item {
                    display: flex;
                    align-items: flex-start;
                    gap: 18px;
                    padding: 18px 20px;
                    border-radius: 20px;
                    background: rgba(248, 250, 252, 0.6);
                    border: 1px solid rgba(255,255,255,0.7);
                    margin-bottom: 14px;
                    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
                }
                .sa-event-item:hover {
                    background: #ffffff;
                    transform: translateX(4px);
                    box-shadow: 0 4px 10px rgba(0,0,0,0.02);
                }
                .sa-event-dot {
                    width: 12px;
                    height: 12px;
                    border-radius: 50%;
                    margin-top: 5px;
                    flex-shrink: 0;
                    box-shadow: 0 0 15px currentColor;
                }
                .sa-event-text {
                    font-size: 15px;
                    font-weight: 700;
                    color: #1e293b;
                }
                .sa-event-performer {
                    font-size: 13px;
                    color: #64748b;
                    font-weight: 600;
                    margin-top: 4px;
                }
                .sa-event-time {
                    font-size: 13px;
                    color: #475569;
                    font-weight: 700;
                    background: rgba(226, 232, 240, 0.5);
                    padding: 6px 12px;
                    border-radius: 12px;
                }

                /* Advanced Insights Config */
                .sa-insights-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 20px;
                    height: calc(100% - 60px);
                }
                .sa-insight-item {
                    background: linear-gradient(145deg, rgba(255,255,255,0.9) 0%, rgba(248,250,252,0.4) 100%);
                    padding: 24px;
                    border-radius: 24px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    border: 1px solid rgba(255, 255, 255, 0.8);
                    box-shadow: 0 8px 16px -8px rgba(0,0,0,0.05);
                    transition: transform 0.3s ease;
                }
                .sa-insight-item:hover {
                    transform: translateY(-4px);
                }
                .sa-insight-number {
                    font-size: 26px;
                    font-weight: 900;
                    text-shadow: 0 2px 10px rgba(0,0,0,0.1);
                }
                .sa-insight-label {
                    font-size: 12px;
                    font-weight: 700;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 1.5px;
                }

                /* Utility */
                .animate-slide-up {
                    animation: sa-slideUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
                }
                @keyframes sa-slideUp {
                    from { transform: translateY(40px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
            `}</style>
        </div>
    );
};

const DashboardSkeleton = () => (
    <div className="sa-dashboard">
        <div style={{ height: '60px', width: '350px', background: '#f1f5f9', borderRadius: '15px' }} className="skeleton"></div>
        <div className="sa-stats-grid">
            {[1, 2, 3, 4].map(i => (
                <div key={i} style={{ height: '140px', background: '#f1f5f9', borderRadius: '20px' }} className="skeleton"></div>
            ))}
        </div>
        <div style={{ height: '350px', background: '#f1f5f9', borderRadius: '20px' }} className="skeleton"></div>
        <style>{`
            .skeleton {
                animation: shimmer 1.5s infinite linear;
                background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
                background-size: 200% 100%;
            }
            @keyframes shimmer {
                from { background-position: 200% 0; }
                to { background-position: -200% 0; }
            }
        `}</style>
    </div>
);

export default SuperAdminDashboard;
