// WebSocket server: routes ClientMessages, mutates state, fans out
// ServerMessages. Keep all wire-format handling in this module — domain
// modules (grid, users, leaderboard) stay framework-agnostic.

import { WebSocket, WebSocketServer } from 'ws';
import type { Server } from 'node:http';
import {
  type ClientMessage,
  type ServerMessage,
  type UserId,
  isClientMessage,
} from '../../shared/protocol.js';
import { config } from './config.js';
import { Grid } from './grid.js';
import { UserRegistry } from './users.js';
import { createUser } from './identity.js';
import { computeLeaderboard } from './leaderboard.js';

interface Connection {
  socket: WebSocket;
  userId: UserId | null; // set after HELLO
}

export function attachWebSocketServer(httpServer: Server): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const grid = new Grid();
  const users = new UserRegistry();
  const conns = new Set<Connection>();

  // ----- helpers -----

  const send = (socket: WebSocket, msg: ServerMessage): void => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
  };

  const broadcast = (msg: ServerMessage): void => {
    const payload = JSON.stringify(msg);
    for (const c of conns) {
      if (c.socket.readyState === WebSocket.OPEN) c.socket.send(payload);
    }
  };

  // Debounce leaderboard broadcasts so a flurry of claims doesn't spam.
  let lbTimer: NodeJS.Timeout | null = null;
  const scheduleLeaderboard = (): void => {
    if (lbTimer) return;
    lbTimer = setTimeout(() => {
      lbTimer = null;
      broadcast({ type: 'LEADERBOARD', entries: computeLeaderboard(grid, users) });
    }, config.leaderboard.broadcastDebounceMs);
  };

  const broadcastPresence = (): void => {
    broadcast({ type: 'PRESENCE', onlineCount: conns.size });
  };

  // ----- message routing -----

  const handleHello = (conn: Connection, resumeUserId?: UserId): void => {
    const existing = resumeUserId ? users.get(resumeUserId) : null;
    const user = existing ?? createUser();
    users.register(user);
    conn.userId = user.id;

    send(conn.socket, {
      type: 'WELCOME',
      you: user,
      grid: { rows: config.grid.rows, cols: config.grid.cols, cooldownMs: config.grid.cooldownMs },
      tiles: grid.snapshot(),
      onlineCount: conns.size,
      cooldownRemainingMs: users.cooldownRemaining(user.id),
    });
    send(conn.socket, { type: 'LEADERBOARD', entries: computeLeaderboard(grid, users) });
    broadcastPresence();
  };

  const handleClaim = (conn: Connection, tileId: number): void => {
    if (!conn.userId) {
      send(conn.socket, { type: 'ERROR', code: 'NOT_READY', message: 'send HELLO first' });
      return;
    }
    if (!grid.isValidId(tileId)) {
      send(conn.socket, { type: 'ERROR', code: 'INVALID_TILE', message: `bad tileId ${tileId}` });
      return;
    }
    const remaining = users.cooldownRemaining(conn.userId);
    if (remaining > 0) {
      send(conn.socket, { type: 'COOLDOWN', remainingMs: remaining });
      send(conn.socket, { type: 'ERROR', code: 'COOLDOWN_ACTIVE', message: 'still cooling down' });
      return;
    }
    const user = users.get(conn.userId)!;
    const tile = grid.claim(tileId, user.id, user.color);
    users.markClaimed(user.id);

    broadcast({ type: 'TILE_UPDATE', tile });
    send(conn.socket, { type: 'COOLDOWN', remainingMs: config.grid.cooldownMs });
    scheduleLeaderboard();
  };

  const handleMessage = (conn: Connection, raw: unknown): void => {
    if (!isClientMessage(raw)) return;
    const msg = raw as ClientMessage;
    switch (msg.type) {
      case 'HELLO':  return handleHello(conn, msg.resumeUserId);
      case 'CLAIM':  return handleClaim(conn, msg.tileId);
      case 'CURSOR': return; // TODO bonus: throttled cursor fan-out
      case 'PING':   return send(conn.socket, { type: 'PONG' });
    }
  };

  // ----- connection lifecycle -----

  wss.on('connection', socket => {
    const conn: Connection = { socket, userId: null };
    conns.add(conn);

    socket.on('message', data => {
      let parsed: unknown;
      try { parsed = JSON.parse(data.toString()); }
      catch { return; }
      try { handleMessage(conn, parsed); }
      catch (err) {
        console.error('handler error', err);
        send(socket, { type: 'ERROR', code: 'INTERNAL', message: 'server error' });
      }
    });

    socket.on('close', () => {
      conns.delete(conn);
      broadcastPresence();
    });

    socket.on('error', err => console.error('socket error', err));
  });
}
