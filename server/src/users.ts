// Tracks known users and per-user cooldowns. A user record outlives a single
// socket connection — clients reconnect with `resumeUserId` and we hand them
// back the same identity (and any cooldown they had remaining).

import type { User, UserId } from '../../shared/protocol.js';
import { config } from './config.js';

interface UserRecord {
  user: User;
  lastClaimAt: number; // ms epoch; 0 = never
}

export class UserRegistry {
  private readonly users = new Map<UserId, UserRecord>();

  register(user: User): void {
    if (!this.users.has(user.id)) {
      this.users.set(user.id, { user, lastClaimAt: 0 });
    }
  }

  get(id: UserId): User | null {
    return this.users.get(id)?.user ?? null;
  }

  // Returns ms remaining on the cooldown. 0 means the user can claim now.
  cooldownRemaining(id: UserId): number {
    const rec = this.users.get(id);
    if (!rec) return 0;
    const elapsed = Date.now() - rec.lastClaimAt;
    return Math.max(0, config.grid.cooldownMs - elapsed);
  }

  markClaimed(id: UserId): void {
    const rec = this.users.get(id);
    if (rec) rec.lastClaimAt = Date.now();
  }
}
