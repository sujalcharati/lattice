// Server runtime knobs. Keep numbers here, not sprinkled across modules.

export const config = {
  port: Number(process.env.PORT ?? 8080),
  grid: {
    rows: 50,
    cols: 50,           // 50 * 50 = 2500 tiles
    cooldownMs: 5_000,  // per-user wait between claims
  },
  leaderboard: {
    size: 10,
    broadcastDebounceMs: 250,
  },
  presence: {
    cursorBroadcastHz: 15, // throttle cursor fan-out
  },
} as const;
