// Thin wrapper around the WebSocket: typed send/receive + reconnect with
// exponential backoff. Reconnect-on-drop is what makes the experience feel
// solid — laptops sleep, networks blip, the app must recover silently.

import type { ClientMessage, ServerMessage } from '../../../shared/protocol.js';

type Listener = (msg: ServerMessage) => void;

export interface LatticeSocket {
  send: (msg: ClientMessage) => void;
  onMessage: (fn: Listener) => () => void;
  onStatusChange: (fn: (status: ConnectionStatus) => void) => () => void;
  close: () => void;
}

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export function createSocket(url: string): LatticeSocket {
  const messageListeners = new Set<Listener>();
  const statusListeners = new Set<(s: ConnectionStatus) => void>();
  let ws: WebSocket | null = null;
  let attempt = 0;
  let killed = false;
  let status: ConnectionStatus = 'connecting';

  const setStatus = (s: ConnectionStatus): void => {
    status = s;
    statusListeners.forEach(fn => fn(s));
  };

  const connect = (): void => {
    if (killed) return;
    setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
    ws = new WebSocket(url);

    ws.addEventListener('open', () => {
      attempt = 0;
      setStatus('open');
    });

    ws.addEventListener('message', ev => {
      try {
        const msg = JSON.parse(ev.data) as ServerMessage;
        messageListeners.forEach(fn => fn(msg));
      } catch { /* ignore malformed frames */ }
    });

    ws.addEventListener('close', () => {
      if (killed) { setStatus('closed'); return; }
      const delay = Math.min(1000 * 2 ** attempt, 10_000);
      attempt += 1;
      setTimeout(connect, delay);
      setStatus('reconnecting');
    });

    ws.addEventListener('error', () => { /* close handler does the retry */ });
  };

  connect();

  return {
    send(msg) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    onMessage(fn) {
      messageListeners.add(fn);
      return () => messageListeners.delete(fn);
    },
    onStatusChange(fn) {
      statusListeners.add(fn);
      fn(status);
      return () => statusListeners.delete(fn);
    },
    close() {
      killed = true;
      ws?.close();
    },
  };
}

// Resolve the WS URL: env override in production, same-origin proxy in dev.
export function resolveWsUrl(): string {
  const env = (import.meta as { env?: { VITE_WS_URL?: string } }).env;
  if (env?.VITE_WS_URL) return env.VITE_WS_URL;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}
