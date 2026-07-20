
import React, { useState, useEffect } from 'react';
import {
    Search,
    Filter,
    ChevronLeft,
    ChevronRight,
    History,
    UserPlus,
    UserMinus,
    Edit,
    ShieldCheck,
    Calendar,
    AlertCircle
} from 'lucide-react';
import { hospitalApi } from '../../api/apiService';
import './SystemLogs.css';

const SystemLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
    const [filters, setFilters] = useState({
        action: '',
        targetRole: '',
        searchTerm: ''
    });

    const fetchLogs = async (page = 1) => {
        setLoading(true);
        try {
            const params = {
                page,
                limit: 20,
                action: filters.action || undefined,
                targetRole: filters.targetRole || undefined,
                searchTerm: filters.searchTerm || undefined
            };
            const res = await hospitalApi.getSystemLogs(params);
            if (res.status === 200) {
                setLogs(res.data.data);
                setPagination(res.data.pagination);
            }
        } catch (error) {
            console.error("Error fetching logs:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            fetchLogs(1);
        }, 500); // Debounce search
        return () => clearTimeout(timeoutId);
    }, [filters]);

    const getActionIcon = (action) => {
        switch (action) {
            case 'USER_CREATED': return <UserPlus size={14} />;
            case 'USER_UPDATED': return <Edit size={14} />;
            case 'USER_DELETED': return <UserMinus size={14} />;
            default: return <History size={14} />;
        }
    };

    const getActionClass = (action) => {
        if (action.includes('CREATED')) return 'create';
        if (action.includes('UPDATED')) return 'update';
        if (action.includes('DELETED')) return 'delete';
        return 'auth';
    };

    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="system-logs-container">
            <div className="logs-header">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                        <History size={24} />
                    </div>
                    <h1>System Audit Logs</h1>
                </div>
                <p>Track all administrative actions and user management activities across the platform.</p>
            </div>

            <div className="logs-controls">
                <div className="search-wrapper">
                    <Search size={18} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Search by name, action or details..."
                        value={filters.searchTerm}
                        onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
                    />
                </div>

                <div className="filter-group">
                    <select
                        className="filter-select"
                        value={filters.action}
                        onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                    >
                        <option value="">All Actions</option>
                        <option value="USER_CREATED">Creation</option>
                        <option value="USER_UPDATED">Updates</option>
                        <option value="USER_DELETED">Deletions</option>
                    </select>

                    <select
                        className="filter-select"
                        value={filters.targetRole}
                        onChange={(e) => setFilters({ ...filters, targetRole: e.target.value })}
                    >
                        <option value="">All Roles</option>
                        <option value="admin">Admin</option>
                        <option value="medicalDirector">Medical Director</option>
                        <option value="doctor">Doctor</option>
                        <option value="personalAssistant">PA</option>
                    </select>
                </div>
            </div>

            <div className="logs-table-wrapper">
                {loading && logs.length === 0 ? (
                    <div className="loading-state p-20 text-center">
                        <div className="spinner-medium mb-4"></div>
                        <p>Loading audit history...</p>
                    </div>
                ) : logs.length > 0 ? (
                    <table className="logs-table">
                        <thead>
                            <tr>
                                <th>Timestamp</th>
                                <th>Performer</th>
                                <th>Action</th>
                                <th>Target User</th>
                                <th>Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map((log) => (
                                <tr key={log._id}>
                                    <td className="timestamp">
                                        <div className="flex items-center gap-2">
                                            <Calendar size={12} />
                                            {formatDate(log.timestamp)}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="performer-cell">
                                            <div className="avatar-initial">
                                                {log.performedByName?.charAt(0) || 'S'}
                                            </div>
                                            <div>
                                                <div className="font-semibold">{log.performedByName}</div>
                                                <div className="text-xs text-slate-500 capitalize">{log.performedBy?.role || 'Admin'}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={`action-badge ${getActionClass(log.action)}`}>
                                            {getActionIcon(log.action)}
                                            {log.action.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td>
                                        {log.targetUserName ? (
                                            <div>
                                                <div className="font-medium">{log.targetUserName}</div>
                                                <span className="role-tag">{log.targetRole}</span>
                                            </div>
                                        ) : (
                                            <span className="text-slate-400">---</span>
                                        )}
                                    </td>
                                    <td className="max-w-xs overflow-hidden text-ellipsis whitespace-nowrap" title={log.details}>
                                        {log.details || 'No additional details'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="empty-logs">
                        <AlertCircle size={48} />
                        <h3>No activity logs found</h3>
                        <p>Try adjusting your search filters or check back later.</p>
                    </div>
                )}

                <div className="pagination">
                    <div className="page-info">
                        Showing {(pagination.page - 1) * 20 + 1} - {Math.min(pagination.page * 20, pagination.total)} of {pagination.total} entries
                    </div>
                    <div className="page-controls">
                        <button
                            className="page-btn"
                            disabled={pagination.page === 1}
                            onClick={() => fetchLogs(pagination.page - 1)}
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <button
                            className="page-btn active"
                        >
                            {pagination.page}
                        </button>
                        <button
                            className="page-btn"
                            disabled={pagination.page === pagination.pages}
                            onClick={() => fetchLogs(pagination.page + 1)}
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SystemLogs;
