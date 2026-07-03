import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { parse } from 'url';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Map of userId (string) → WebSocket connection
 * Allows targeted push notifications to any online user
 */
const connectedClients = new Map();

/**
 * Attach a WebSocket server to the existing HTTP server.
 * Clients must connect with: ws://host/ws?token=<JWT>
 * On connect, the JWT is verified and the socket is registered under userId.
 */
export function initWebSocket(server) {
    const wss = new WebSocketServer({ server, path: '/ws' });

    wss.on('connection', (ws, req) => {
        // --- Authenticate via token in query string ---
        const { query } = parse(req.url, true);
        const token = query.token;

        if (!token) {
            ws.close(4001, 'No token provided');
            return;
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.SECRET_KEY);
        } catch (err) {
            ws.close(4002, 'Invalid token');
            return;
        }

        const userId = decoded.id.toString(); // Ensure consistency as string

        // Register client
        connectedClients.set(userId, ws);
        console.log(`[WS] REGISTERED USER: "${userId}" (Type: ${typeof userId}) Name: ${decoded.name || "N/A"}`);
        console.log(`[WS] CURRENTLY CONNECTED:`, Array.from(connectedClients.keys()));

        // Send confirmation
        ws.send(JSON.stringify({ type: 'CONNECTED', message: 'WebSocket connection established' }));

        // Heartbeat — keep connection alive
        ws.isAlive = true;
        ws.on('pong', () => { ws.isAlive = true; });

        ws.on('close', () => {
            connectedClients.delete(userId);
            console.log(`[WS] User disconnected: ${userId}`);
        });

        ws.on('error', (err) => {
            console.error(`[WS] Error for user ${userId}:`, err.message);
            connectedClients.delete(userId);
        });
    });

    // Heartbeat interval — ping every 30s, close dead connections
    const heartbeat = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) {
                ws.terminate();
                return;
            }
            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);

    wss.on('close', () => clearInterval(heartbeat));

    console.log('[WS] WebSocket server initialized at path /ws');
    return wss;
}

/**
 * Send a JSON payload to a specific user by userId.
 * Silently skips if the user is not currently connected.
 *
 * @param {string} userId - The target user's MongoDB _id (string)
 * @param {object} payload - Serializable JSON payload
 * @returns {boolean} true if sent, false if user not connected
 */
export function notifyUser(userId, payload) {
    const targetId = userId.toString();
    console.log(`[WS] Attempting to notify: "${targetId}" (Type: ${typeof targetId})`);
    console.log(`[WS] Available clients:`, Array.from(connectedClients.keys()));

    const ws = connectedClients.get(targetId);
    if (ws && ws.readyState === 1 /* OPEN */) {
        ws.send(JSON.stringify(payload));
        console.log(`[WS] SUCCESS: Notification sent to ${targetId}`);
        return true;
    }

    // Detailed Failure Tracing
    const exists = connectedClients.has(targetId);
    const state = ws ? ws.readyState : 'N/A';
    console.log(`[WS] FAILURE: Notification failed for user ${targetId}.`);
    console.log(`[WS] - User in map: ${exists}`);
    console.log(`[WS] - ReadyState: ${state}`);
    console.log(`[WS] - Current Online Keys:`, Array.from(connectedClients.keys()));

    return false;
}

export { connectedClients };
