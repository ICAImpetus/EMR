import { useEffect, useRef, useCallback } from 'react';

const WS_BASE_URL = import.meta.env.VITE_BACKEND_URL
  ? import.meta.env.VITE_BACKEND_URL.replace(/^http/, 'ws')
  : 'ws://localhost:5000';

const WS_URL = `${WS_BASE_URL}/ws`;

/**
 * useWebSocket — reusable hook for real-time communication.
 *
 * @param {function} onMessage - Called with the parsed JSON payload on each message
 * @param {boolean}  enabled   - Whether to open the connection (default: true)
 *
 * Usage:
 *   useWebSocket((msg) => {
 *     if (msg.type === 'CALL_NEXT_PATIENT') { ... }
 *   });
 */
export default function useWebSocket(onMessage, enabled = true) {
  const wsRef        = useRef(null);
  const retryRef     = useRef(0);
  const mountedRef   = useRef(true);
  const onMessageRef = useRef(onMessage);

  // Keep the callback ref fresh without re-triggering the effect
  useEffect(() => { onMessageRef.current = onMessage; }, [onMessage]);

  const connect = useCallback(() => {
    if (!mountedRef.current || !enabled) return;

    const token = localStorage.getItem('token');
    if (!token) {
      console.warn('[WS] No token found — skipping WebSocket connection');
      return;
    }

    const url = `${WS_URL}?token=${token}`;
    const ws  = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WS] Connected');
      retryRef.current = 0; // Reset backoff on successful connect
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type !== 'CONNECTED') {
          // Forward all non-handshake messages to the caller
          onMessageRef.current?.(data);
        }
      } catch (e) {
        console.warn('[WS] Failed to parse message:', event.data);
      }
    };

    ws.onclose = (event) => {
      if (!mountedRef.current) return;
      
      // Don't retry if manually closed or authenticated failed with specific codes
      if (event.code === 4001 || event.code === 4002) {
        console.warn(`[WS] Connection rejected: ${event.reason}`);
        return;
      }

      const delay = Math.min(1000 * 2 ** retryRef.current, 30000); // max 30 s
      retryRef.current += 1;
      console.log(`[WS] Closed (code ${event.code}). Reconnecting in ${delay}ms…`);
      setTimeout(connect, delay);
    };

    ws.onerror = (err) => {
      // WebSocket errors are often generic. We only log if not intentionally closing.
      if (ws.readyState !== WebSocket.CLOSING && ws.readyState !== WebSocket.CLOSED) {
        console.error('[WS] Error:', err);
      }
    };
  }, [enabled]);

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      connect();
    }

    return () => {
      mountedRef.current = false;
      const ws = wsRef.current;
      if (ws) {
        ws.onclose = null; // Prevent reconnect on unmount
        ws.onerror = null;
        if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
        wsRef.current = null;
      }
    };
  }, [connect, enabled]);
}
