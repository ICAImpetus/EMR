import React, { useState } from 'react';
import "./Header.css";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBell } from '@fortawesome/free-regular-svg-icons';
import { faBell as faBellSolid } from '@fortawesome/free-solid-svg-icons';
import useWebSocket from '../../hooks/useWebSocket';

const Header = ({ headline, toggleSidebar }) => {
    const role = localStorage.getItem("role");
    const [hasNotification, setHasNotification] = useState(false);
    const [latestNotification, setLatestNotification] = useState(null);
    const [showNotifPopup, setShowNotifPopup] = useState(false);

    // --- WebSocket Logic (PA Only) ---
    const handleWsMessage = (payload) => {
        if (payload.type === 'CALL_NEXT_PATIENT') {
            setHasNotification(true);
            setLatestNotification(payload);
            const audio = new Audio("https://actions.google.com/sounds/v1/alarms/beep_short.ogg");
            audio.play().catch(() => {});
        }
    };

    useWebSocket(handleWsMessage, role === 'personalAssistant');

    return (
        <header className="viewport-header">
            <div className="viewport-header-left">
                <button className="side-toggle-btn" onClick={toggleSidebar}>
                    <span></span>
                    <span></span>
                    <span></span>
                </button>
                <h1 className="viewport-headline">{headline}</h1>
            </div>
            
            <div className="viewport-header-right">
                <div 
                    className={`header-action-icon ${hasNotification ? 'has-new' : ''}`} 
                    onClick={() => {
                        if (hasNotification) {
                            setShowNotifPopup(true);
                        }
                    }}
                >
                    <FontAwesomeIcon icon={hasNotification ? faBellSolid : faBell} />
                    {hasNotification && <div className="notification-dot"></div>}
                </div>

                {/* Notification Popup Modal */}
                {showNotifPopup && (
                    <div className="notification-detail-overlay">
                        <div className="notification-detail-card">
                            <div className="notif-card-header">
                                <FontAwesomeIcon icon={faBellSolid} className="notif-icon-large" />
                                <h3>New Notification</h3>
                            </div>
                            <div className="notif-card-body">
                                <p>{latestNotification?.message || "Doctor is calling for the next patient."}</p>
                                <small>{latestNotification?.timestamp ? new Date(latestNotification.timestamp).toLocaleTimeString() : ""}</small>
                            </div>
                            <div className="notif-card-footer">
                                <button className="notif-close-btn" onClick={() => {
                                    setShowNotifPopup(false);
                                    setHasNotification(false);
                                }}>
                                    Got it
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
};

export default Header;
