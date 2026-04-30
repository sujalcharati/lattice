# Lattice

Real-time shared grid. Click a tile, claim it, watch other players fill in the board live.

## Quick start

```bash
# in one terminal
cd server && npm install && npm run dev

# in another terminal
cd client && npm install && npm run dev
```

Open <http://localhost:5173>. Open it in a second window or another browser to see real-time updates between sessions.

## Stack

| Layer        | Choice                              | Why                                                                                      |
| ------------ | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| Frontend     | React 18 + Vite + TypeScript        | Fast dev loop, strict types end-to-end.                                                  |
| Styling      | Tailwind v4                         | Keeps markup close to the visual intent; no scattered CSS files for a UI this small.     |
| Backend      | Node + Express + `ws`               | Raw `ws` (not Socket.IO) shows the actual protocol; Express is only there for `/health`. |
| State        | In-memory on the server             | 2500 tiles fit trivially in RAM; persistence is a layer you'd add (Redis + Mongo).       |
| Type sharing | `shared/protocol.ts`                | One source of truth for wire formats; a breaking change is a compile error on both ends. |

## Architecture

```
                         broadcast
   ┌──────────┐         ┌─────────────────┐         ┌──────────┐
   │ Client A │ ◄───────┤  Node + ws       ├──────► │ Client B │
   └────┬─────┘         │                 │         └─────┬────┘
        │ CLAIM         │  Grid (state)    │         CLAIM │
        └──────────────►│  Users (cooldown)│ ◄─────────────┘
                        │  Leaderboard     │
                        └─────────────────┘
```

The server is the single source of truth. Every client mutation goes through a `CLAIM` message; the server validates, updates state, then broadcasts the resulting `TILE_UPDATE` to every connected socket.

## Protocol

The full contract lives in [`shared/protocol.ts`](shared/protocol.ts). Highlights:

- **`HELLO` / `WELCOME`** — first round-trip after socket open. The client sends a `resumeUserId` from `localStorage`; the server hands back the same identity if known, otherwise issues a fresh one. The reply carries a complete grid snapshot so first paint requires no further round-trips.
- **`CLAIM` → `TILE_UPDATE`** — client proposes a claim, server validates and broadcasts. The originating client also gets a `COOLDOWN` message telling it when it can claim again.
- **`PRESENCE`** — broadcast on connect/disconnect.
- **`LEADERBOARD`** — debounced broadcast (250ms) after meaningful state changes.
- **`ERROR`** — typed rejection (e.g. `COOLDOWN_ACTIVE`, `INVALID_TILE`).

## Concurrency model

Two users clicking the same tile simultaneously: messages arrive at the server one after another. Each is processed sequentially on the JS event loop, so there's no actual race. **Last-write-wins** — whoever's `CLAIM` lands second owns the tile. This is a deliberate game rule, not an implementation accident; tiles can be stolen.

The 5-second per-user cooldown (enforced server-side, in [`server/src/users.ts`](server/src/users.ts)) limits how aggressively any single user can churn the board.

The client paints optimistically on click for instant feedback, then reconciles on the server's `TILE_UPDATE`. If the server rejects (cooldown), no rollback is needed — the next authoritative update for that tile, or a snapshot on reconnect, restores the truth.

## Deploy

Single Render service. The build step compiles the React client and copies the bundle into `server/public`; the Node server then serves both static assets and the WebSocket on the same origin, so no CORS, no cross-origin WS, no `VITE_WS_URL` env var.

**One-click via Blueprint:**

1. Push this repo to GitHub.
2. Go to <https://render.com> → New → Blueprint → connect repo.
3. Render reads [`render.yaml`](render.yaml) and provisions the service.

**Or configure manually in the Render dashboard:**

- Type: Web Service
- Root Directory: `server`
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path: `/health`

The free plan cold-starts after ~15 minutes of idle (one-time ~30s wake-up). Fine for a demo.

## What's done

- Full WS lifecycle: connect → HELLO → WELCOME with snapshot → CLAIM/TILE_UPDATE loop → reconnect with identity resume.
- Server-authoritative grid, cooldown, leaderboard.
- Client: presence indicator, status dot, cooldown countdown, leaderboard, optimistic claim.
- Reconnect with exponential backoff.

## What's next (if I had more time)

- **Persistence**: snapshot grid + user roster to disk on shutdown / periodically; load on boot. Mongo if multi-process, JSON file otherwise.
- **Cursor presence**: `CURSOR` / `CURSORS` messages are stubbed in the protocol but not wired up yet — would broadcast at ~15Hz.
- **Reconnect deltas**: today, reconnect always re-fetches the full snapshot. With sequence numbers on `TILE_UPDATE` we could replay only the diff.
- **Canvas renderer**: DOM cells are fine at 50×50; a 200×200 grid would want `<canvas>` + pan/zoom.
- **Toasts** for `ERROR` messages (currently only logged).
