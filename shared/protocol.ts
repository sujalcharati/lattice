// Lattice — WebSocket protocol contract.
//
// Single source of truth for messages exchanged between client and server.
// Both sides import from this file so a wire-format change is a compile error,
// not a runtime mystery.
//
// Conventions:
// - All messages are JSON, discriminated by a `type` field.
// - Server is authoritative. Clients propose; server decides.
// - Timestamps are ms since epoch (Date.now()).

// ---------- Domain types ----------

export type TileId = number; // index into the flat grid: row * cols + col
export type UserId = string;

export interface User {
  id: UserId;
  name: string;   // e.g. "BlueWolf-42"
  color: string;  // hex like "#ff3da5"
}

export interface Tile {
  id: TileId;
  ownerId: UserId | null;
  color: string | null;   // mirrors owner's color at time of claim
  claimedAt: number | null;
}

export interface GridConfig {
  rows: number;
  cols: number;
  cooldownMs: number;
}

export interface LeaderboardEntry {
  userId: UserId;
  name: string;
  color: string;
  tileCount: number;
}

export type ErrorCode =
  | 'COOLDOWN_ACTIVE'
  | 'INVALID_TILE'
  | 'RATE_LIMITED'
  | 'NOT_READY'
  | 'INTERNAL';

// ---------- Client -> Server ----------

export type ClientMessage =
  // First message after socket open. If `resumeUserId` is provided and still
  // valid on the server, the client keeps its identity across reconnects.
  | { type: 'HELLO'; resumeUserId?: UserId }
  // Attempt to claim a tile. Server enforces cooldown and validity.
  | { type: 'CLAIM'; tileId: TileId }
  // Optional bonus: broadcast cursor position (throttled client-side).
  | { type: 'CURSOR'; tileId: TileId | null }
  // Keepalive.
  | { type: 'PING' };

// ---------- Server -> Client ----------

export type ServerMessage =
  // Reply to HELLO. Carries identity + full snapshot so the client can render
  // immediately without further round-trips.
  | {
      type: 'WELCOME';
      you: User;
      grid: GridConfig;
      tiles: Tile[];
      onlineCount: number;
      cooldownRemainingMs: number;
    }
  // Single-tile update broadcast to every connected client.
  | { type: 'TILE_UPDATE'; tile: Tile }
  // Online user count (and optional roster). Sent on join/leave.
  | { type: 'PRESENCE'; onlineCount: number }
  // Optional bonus: live cursor positions of other users.
  | { type: 'CURSORS'; cursors: Array<{ userId: UserId; tileId: TileId | null }> }
  // Personal: how long until this client can claim again.
  | { type: 'COOLDOWN'; remainingMs: number }
  // Top-N leaderboard, recomputed and broadcast after meaningful changes.
  | { type: 'LEADERBOARD'; entries: LeaderboardEntry[] }
  // Server-side rejection of a client message.
  | { type: 'ERROR'; code: ErrorCode; message: string }
  // Keepalive reply.
  | { type: 'PONG' };

// ---------- Type guards ----------

export function isClientMessage(x: unknown): x is ClientMessage {
  return typeof x === 'object' && x !== null && typeof (x as { type?: unknown }).type === 'string';
}

export function isServerMessage(x: unknown): x is ServerMessage {
  return typeof x === 'object' && x !== null && typeof (x as { type?: unknown }).type === 'string';
}
