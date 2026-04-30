// Single hook that owns all client state derived from the WS stream.
// Exposes a small API to the UI: tiles, you, presence, leaderboard, claim().
//
// Optimistic update strategy: when the user clicks, we paint the tile their
// color immediately and send CLAIM. The server-broadcast TILE_UPDATE will
// later confirm (or another user's update will overwrite). If the server
// rejects (e.g. cooldown), we don't roll back — the next TILE_UPDATE for
// that tile, or the unchanged snapshot on reconnect, is the source of truth.

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  GridConfig,
  LeaderboardEntry,
  ServerMessage,
  Tile,
  TileId,
  User,
} from '../../../shared/protocol.js';
import { loadResumeUserId, saveUserId } from '../lib/identity.js';
import { createSocket, resolveWsUrl, type ConnectionStatus, type LatticeSocket } from '../lib/socket.js';

export interface LatticeState {
  status: ConnectionStatus;
  you: User | null;
  config: GridConfig | null;
  tiles: Tile[];
  onlineCount: number;
  leaderboard: LeaderboardEntry[];
  cooldownUntil: number; // ms epoch; 0 = ready
  canClaim: boolean;     // reactive: flips true exactly when cooldown ends
  claim: (tileId: TileId) => void;
}

export function useLattice(): LatticeState {
  const socketRef = useRef<LatticeSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [you, setYou] = useState<User | null>(null);
  const [config, setConfig] = useState<GridConfig | null>(null);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [canClaim, setCanClaim] = useState(true);

  // Schedule a re-render at the exact moment the cooldown ends. Without this,
  // nothing tells the parent component the cooldown is over — the StatusBar's
  // local interval ticks itself, but Grid stays disabled forever.
  useEffect(() => {
    const ms = cooldownUntil - Date.now();
    if (ms <= 0) { setCanClaim(true); return; }
    setCanClaim(false);
    const id = setTimeout(() => setCanClaim(true), ms);
    return () => clearTimeout(id);
  }, [cooldownUntil]);

  useEffect(() => {
    const sock = createSocket(resolveWsUrl());
    socketRef.current = sock;

    const offStatus = sock.onStatusChange(s => {
      setStatus(s);
      if (s === 'open') {
        sock.send({ type: 'HELLO', resumeUserId: loadResumeUserId() ?? undefined });
      }
    });

    const offMessage = sock.onMessage((msg: ServerMessage) => {
      switch (msg.type) {
        case 'WELCOME':
          setYou(msg.you);
          saveUserId(msg.you.id);
          setConfig(msg.grid);
          setTiles(msg.tiles);
          setOnlineCount(msg.onlineCount);
          setCooldownUntil(Date.now() + msg.cooldownRemainingMs);
          break;
        case 'TILE_UPDATE':
          setTiles(prev => {
            const next = prev.slice();
            next[msg.tile.id] = msg.tile;
            return next;
          });
          break;
        case 'PRESENCE':
          setOnlineCount(msg.onlineCount);
          break;
        case 'LEADERBOARD':
          setLeaderboard(msg.entries);
          break;
        case 'COOLDOWN':
          setCooldownUntil(Date.now() + msg.remainingMs);
          break;
        case 'ERROR':
          // Surface to a toast layer in the future. Console for now.
          console.warn('server error:', msg.code, msg.message);
          break;
      }
    });

    return () => {
      offStatus();
      offMessage();
      sock.close();
    };
  }, []);

  const claim = useMemo(() => (tileId: TileId) => {
    if (!canClaim) return;                      // local fast-path
    if (!you) return;
    setTiles(prev => {                          // optimistic paint
      const next = prev.slice();
      const existing = next[tileId];
      if (existing) {
        next[tileId] = { ...existing, ownerId: you.id, color: you.color, claimedAt: Date.now() };
      }
      return next;
    });
    socketRef.current?.send({ type: 'CLAIM', tileId });
  }, [you, canClaim]);

  return { status, you, config, tiles, onlineCount, leaderboard, cooldownUntil, canClaim, claim };
}
