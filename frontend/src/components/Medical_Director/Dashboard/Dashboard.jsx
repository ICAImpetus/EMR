import React from 'react';
import { ClipboardCheck, UserPlus, FileText, UserCheck, Stethoscope } from 'lucide-react';

const MDDashboard = () => {
    const metrics = [
        { label: 'Clinical Audits', value: '18', icon: ClipboardCheck, color: '#e67e22' },
        { label: 'OPD Intake Today', value: '34', icon: UserPlus, color: '#3498db' },
        { label: 'Validated Reports', value: '110', icon: FileText, color: '#27ae60' },
        { label: 'Completed Consults', value: '85', icon: UserCheck, color: '#9b59b6' },
        { label: 'Active Surgeons', value: '12', icon: Stethoscope, color: '#ef4444' }
    ];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            <header>
                <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#2a6e8f', margin: 0 }}>Clinical Performance Overview</h2>
                <p style={{ color: '#6b7280', fontSize: '15px', marginTop: '4px' }}>Oversight on medical operations and quality compliance.</p>
            </header>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px' }}>
                {metrics.map((m, idx) => (
                    <div key={idx} style={{ 
                        background: 'white', 
                        padding: '28px', 
                        borderRadius: '16px', 
                        border: '1px solid #f3f4f6', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '20px' 
                    }}>
                        <div style={{ 
                            width: '56px', 
                            height: '56px', 
                            borderRadius: '12px', 
                            backgroundColor: `${m.color}15`, 
                            color: m.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <m.icon size={26} strokeWidth={2.5} />
                        </div>
                        <div>
                            <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{m.label}</span>
                            <h3 style={{ fontSize: '28px', fontWeight: '800', color: '#111827', margin: 0 }}>{m.value}</h3>
                        </div>
                    </div>
                ))}
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px' }}>
                <div style={{ background: 'white', padding: '24px', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#111827', marginBottom: '20px' }}>Clinical Monitoring</h3>
                    <div style={{ padding: '60px', textAlign: 'center', backgroundColor: '#e8f4fc', borderRadius: '12px', border: '1px dashed #2a6e8f' }}>
                        <p style={{ color: '#2a6e8f', fontWeight: '500' }}>Medical Director oversight views are currently being aggregated.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MDDashboard;
