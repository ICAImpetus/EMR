import logger from "./winston.js";

// Fields to strip from audit log payloads
const SENSITIVE_KEYS = ['password', 'newPassword', 'oldPassword', 'token', 'SECRET_KEY'];

function sanitizePayload(data) {
    if (!data || typeof data !== 'object') return data;
    const clean = {};
    for (const [key, val] of Object.entries(data)) {
        if (SENSITIVE_KEYS.includes(key)) {
            clean[key] = '[REDACTED]';
        } else if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
            clean[key] = sanitizePayload(val);
        } else {
            clean[key] = val;
        }
    }
    return clean;
}

export const auditLog = ({
    action,
    module,
    userId,
    oldData,
    newData,
    ip,
    requestId
}) => {
    logger.info({
        type: "AUDIT",
        action,
        module,
        userId,
        requestId,
        ip,
        oldData: sanitizePayload(oldData),
        newData: sanitizePayload(newData)
    });
};
