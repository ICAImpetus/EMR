import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Building2, GitBranch, Stethoscope, Users, UserPlus, ShieldCheck,
    TrendingUp, Activity, Filter, Calendar, ChevronRight, LayoutDashboard
} from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend
} from 'recharts';
import { adminApi } from '../../../api/apiService';
import { useApi } from '../../../api/useApi';

const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2'];

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [hospitals, setHospitals] = useState([]);
    const [selectedHospital, setSelectedHospital] = useState('');
    const [stats, setStats] = useState([]);
    const [hospitalData, setHospitalData] = useState(null);
    const [loading, setLoading] = useState(true);

    const { request: fetchHospitalsList } = useApi(adminApi.getHospitals);
    const { request: fetchHospitalStats } = useApi(adminApi.getHospitalDashboardStats);

    useEffect(() => {
        const initData = async () => {
            try {
                const res = await fetchHospitalsList();
                if (res?.data && res.data.length > 0) {
                    setHospitals(res.data);
                    const defaultHospId = res.data[0]._id;
                    setSelectedHospital(defaultHospId);
                    await loadStats(defaultHospId);
                }
            } catch (err) {
                console.error("Init dashboard error:", err);
            } finally {
                setLoading(false);
            }
        };
        initData();
    }, []);

    const loadStats = async (hId) => {
        if (!hId) return;
        setLoading(true);
        try {
            const res = await fetchHospitalStats(hId);
            if (res?.data) {
                const m = res.data;
                setStats([
                    { id: 'branch', label: 'Branches', value: m.counts.branchCount, icon: GitBranch, gradient: 'linear-gradient(135deg, #0891b2, #06b6d4)' },
                    { id: 'doc', label: 'Licensed Clinicians', value: m.counts.doctorCount, icon: Stethoscope, gradient: 'linear-gradient(135deg, #2563eb, #3b82f6)' },
                    { id: 'dept', label: 'Department Heads', value: m.counts.departmentCount, icon: Building2, gradient: 'linear-gradient(135deg, #ea580c, #f97316)' },
                    { id: 'pat', label: 'Registered Patients', value: m.counts.patientCount, icon: ShieldCheck, gradient: 'linear-gradient(135deg, #dc2626, #ef4444)' },
                ]);
                setHospitalData(m);
            }
        } catch (err) {
            console.error("Load stats error:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleHospitalChange = (e) => {
        const val = e.target.value;
        setSelectedHospital(val);
        loadStats(val);
    };

    if (loading && stats.length === 0) return <DashboardSkeleton />;

    return (
        <div className="sa-dashboard">
            {/* Header */}
            <div className="sa-dash-header">
                <div className="sa-header-left">
                    <h1 className="sa-dash-title">Operations Overview</h1>
                    <p className="sa-dash-subtitle">
                        {selectedHospital ? `Managing healthcare excellence at ${hospitals.find(h => h._id === selectedHospital)?.name}` : "Please select a facility."}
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
                            {!selectedHospital && <option value="">Select Facility</option>}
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
            <div className="sa-stats-grid">
                {stats.map((stat, index) => (
                    <div
                        key={stat.id}
                        className="sa-stat-card"
                        style={{ animationDelay: `${index * 0.05}s` }}
                        onClick={() => {
                            if (stat.id === 'branch') navigate('/admin/hospitals');
                            if (['doc', 'dept'].includes(stat.id)) navigate('/admin/user-management');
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
                ))}
            </div>

            {/* Visual Analytics */}
            {selectedHospital && hospitalData && (
                <div className="sa-analytics-row">
                    <div className="sa-chart-card animate-slide-up">
                        <div className="sa-card-header">
                            <h3>Patient Distribution by Branch</h3>
                            <GitBranch size={18} />
                        </div>
                        <div className="sa-chart-container">
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={hospitalData.branchwisePatients}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                                    <Tooltip 
                                        cursor={{fill: '#f8fafc'}}
                                        contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'}}
                                    />
                                    <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} barSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="sa-chart-card animate-slide-up" style={{ animationDelay: '0.1s' }}>
                        <div className="sa-card-header">
                            <h3>Doctor Workload</h3>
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
                                        contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'}}
                                    />
                                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{fontSize: '12px'}}/>
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* Activities */}
            <div className="sa-activity-grid">
                <div className="sa-activity-card">
                    <div className="sa-activity-header">
                        <Activity size={20} />
                        <h3>Recent Updates</h3>
                    </div>
                    {hospitalData ? (
                        <div className="sa-event-list">
                            {hospitalData.recentLogs.length > 0 ? hospitalData.recentLogs.map((log, idx) => (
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
                                <div className="sa-empty-logs">No activity recorded for this facility.</div>
                            )}
                        </div>
                    ) : (
                        <div className="sa-empty-logs">Loading facility activities...</div>
                    )}
                </div>

                <div className="sa-activity-card">
                    <div className="sa-activity-header">
                        <TrendingUp size={20} />
                        <h3>Operational Status</h3>
                    </div>
                    <div className="sa-insights-grid">
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#16a34a' }}>Stable</span>
                            <span className="sa-insight-label">System</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#2563eb' }}>Daily</span>
                            <span className="sa-insight-label">Backups</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#7c3aed' }}>24/7</span>
                            <span className="sa-insight-label">Monitoring</span>
                        </div>
                        <div className="sa-insight-item">
                            <span className="sa-insight-number" style={{ color: '#ea580c' }}>Encrypted</span>
                            <span className="sa-insight-label">Data</span>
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
                    animation: sa-fadeIn 0.6s ease-out;
                }
                @keyframes sa-fadeIn { from { opacity: 0; } to { opacity: 1; } }

                .sa-dash-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 20px;
                }
                .sa-dash-title {
                    font-size: 30px;
                    font-weight: 800;
                    color: #0f172a;
                    margin: 0;
                    letter-spacing: -0.7px;
                }
                .sa-dash-subtitle {
                    color: #64748b;
                    font-size: 16px;
                    margin-top: 6px;
                    font-weight: 500;
                }
                .sa-header-actions {
                    display: flex;
                    gap: 12px;
                    align-items: center;
                }
                .sa-filter-group {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    background: white;
                    padding: 8px 16px;
                    border-radius: 12px;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
                    color: #64748b;
                }
                .sa-hospital-select {
                    border: none;
                    outline: none;
                    font-size: 14px;
                    font-weight: 600;
                    color: #1e293b;
                    background: transparent;
                    cursor: pointer;
                    padding-right: 10px;
                }
                .sa-dash-date {
                    background: #f0fdf4;
                    color: #16a34a;
                    padding: 10px 18px;
                    border-radius: 12px;
                    font-size: 14px;
                    font-weight: 700;
                    border: 1px solid #bbf7d0;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }

                .sa-stats-grid {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 24px;
                }
                @media (max-width: 1200px) {
                    .sa-stats-grid { grid-template-columns: repeat(2, 1fr); }
                }
                @media (max-width: 600px) {
                    .sa-stats-grid { grid-template-columns: 1fr; }
                }

                .sa-stat-card {
                    background: white;
                    border-radius: 20px;
                    padding: 24px;
                    border: 1px solid #f1f5f9;
                    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.02);
                    transition: all 0.3s;
                    cursor: pointer;
                }
                .sa-stat-card:hover {
                    transform: translateY(-5px);
                    box-shadow: 0 15px 30px -5px rgba(0, 0, 0, 0.1);
                    border-color: #e2e8f0;
                }
                .sa-stat-card-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    margin-bottom: 20px;
                }
                .sa-stat-label {
                    font-size: 13px;
                    font-weight: 700;
                    color: #94a3b8;
                    text-transform: uppercase;
                    letter-spacing: 0.8px;
                }
                .sa-stat-value {
                    font-size: 32px;
                    font-weight: 800;
                    color: #0f172a;
                    margin: 4px 0 0;
                }
                .sa-stat-icon {
                    width: 50px;
                    height: 50px;
                    border-radius: 15px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                }
                .sa-stat-bar-track {
                    height: 5px;
                    background: #f1f5f9;
                    border-radius: 10px;
                    overflow: hidden;
                }
                .sa-stat-bar-fill {
                    height: 100%;
                    border-radius: 10px;
                    transition: width 1s ease;
                }

                .sa-analytics-row {
                    display: grid;
                    grid-template-columns: 3fr 2fr;
                    gap: 24px;
                }
                @media (max-width: 1024px) {
                    .sa-analytics-row { grid-template-columns: 1fr; }
                }
                .sa-chart-card {
                    background: white;
                    border-radius: 20px;
                    padding: 24px;
                    border: 1px solid #f1f5f9;
                }
                .sa-card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 24px;
                }
                .sa-card-header h3 {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 700;
                    color: #1e293b;
                }

                .sa-activity-grid {
                    display: grid;
                    grid-template-columns: 1.5fr 1fr;
                    gap: 24px;
                }
                @media (max-width: 1024px) {
                    .sa-activity-grid { grid-template-columns: 1fr; }
                }
                .sa-activity-card {
                    background: white;
                    border-radius: 20px;
                    padding: 28px;
                    border: 1px solid #f1f5f9;
                }
                .sa-activity-header {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 24px;
                }
                .sa-activity-header h3 {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 700;
                    color: #1e293b;
                }

                .sa-event-item {
                    display: flex;
                    align-items: flex-start;
                    gap: 16px;
                    padding: 16px;
                    border-radius: 16px;
                    background: #f8fafc;
                    margin-bottom: 12px;
                }
                .sa-event-dot {
                    width: 10px;
                    height: 10px;
                    border-radius: 50%;
                    margin-top: 6px;
                    flex-shrink: 0;
                }
                .sa-event-content {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex: 1;
                }
                .sa-event-text {
                    font-size: 15px;
                    font-weight: 600;
                    color: #334155;
                }
                .sa-event-performer {
                    font-size: 12px;
                    color: #94a3b8;
                    display: block;
                }
                .sa-event-time {
                    font-size: 13px;
                    color: #64748b;
                    font-weight: 600;
                }

                .sa-insights-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 16px;
                }
                .sa-insight-item {
                    background: #f8fafc;
                    padding: 20px;
                    border-radius: 16px;
                    text-align: center;
                }
                .sa-insight-number {
                    display: block;
                    font-size: 20px;
                    font-weight: 800;
                    margin-bottom: 4px;
                }
                .sa-insight-label {
                    font-size: 12px;
                    font-weight: 700;
                    color: #94a3b8;
                    text-transform: uppercase;
                }

                .animate-slide-up {
                    animation: sa-slideUp 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
                }
                @keyframes sa-slideUp {
                    from { transform: translateY(30px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
                .sa-empty-logs {
                    text-align: center;
                    padding: 40px;
                    color: #94a3b8;
                }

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
};

const DashboardSkeleton = () => (
    <div className="sa-dashboard">
        <div style={{ height: '60px', width: '350px', borderRadius: '15px' }} className="skeleton"></div>
        <div className="sa-stats-grid">
            {[1, 2, 3, 4].map(i => (
                <div key={i} style={{ height: '140px', borderRadius: '20px' }} className="skeleton"></div>
            ))}
        </div>
        <div style={{ height: '350px', borderRadius: '20px' }} className="skeleton"></div>
    </div>
);

export default AdminDashboard;
