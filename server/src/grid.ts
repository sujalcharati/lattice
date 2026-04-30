// Authoritative grid state. Lives in memory — single source of truth for
// all connected clients. Persistence (Mongo / Redis / snapshot file) is a
// separate concern layered on top; keep this module pure state + mutations.

import type { Tile, TileId, UserId } from '../../shared/protocol.js';
import { config } from './config.js';

export class Grid {
  private readonly tiles: Tile[];

  constructor() {
    const total = config.grid.rows * config.grid.cols;
    this.tiles = Array.from({ length: total }, (_, id) => ({
      id,
      ownerId: null,
      color: null,
      claimedAt: null,
    }));
  }

  snapshot(): Tile[] {
    // Return a shallow copy so callers can't mutate internal state.
    return this.tiles.map(t => ({ ...t }));
  }

  isValidId(id: TileId): boolean {
    return Number.isInteger(id) && id >= 0 && id < this.tiles.length;
  }

  // Apply a claim. Returns the updated tile so the caller can broadcast it.
  // Last-write-wins: any user can take any tile, even one already owned.
  // (This is a deliberate game rule — document trade-offs in README.)
  claim(tileId: TileId, ownerId: UserId, color: string): Tile {
    const tile = this.tiles[tileId];
    if (!tile) throw new Error(`invalid tileId ${tileId}`);
    tile.ownerId = ownerId;
    tile.color = color;
    tile.claimedAt = Date.now();
    return { ...tile };
  }

  // Used by the leaderboard. Single pass, no caching — fine at 2500 tiles.
  countByOwner(): Map<UserId, number> {
    const counts = new Map<UserId, number>();
    for (const t of this.tiles) {
      if (t.ownerId) counts.set(t.ownerId, (counts.get(t.ownerId) ?? 0) + 1);
    }
    return counts;
  }
}
