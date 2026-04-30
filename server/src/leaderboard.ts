// Top-N owners by tile count. Recomputed from grid state on demand —
// at 2500 tiles this is trivial, no need for incremental tracking.

import type { LeaderboardEntry } from '../../shared/protocol.js';
import { config } from './config.js';
import type { Grid } from './grid.js';
import type { UserRegistry } from './users.js';

export function computeLeaderboard(grid: Grid, users: UserRegistry): LeaderboardEntry[] {
  const counts = grid.countByOwner();
  const entries: LeaderboardEntry[] = [];
  for (const [userId, tileCount] of counts) {
    const u = users.get(userId);
    if (!u) continue;
    entries.push({ userId, name: u.name, color: u.color, tileCount });
  }
  entries.sort((a, b) => b.tileCount - a.tileCount);
  return entries.slice(0, config.leaderboard.size);
}
