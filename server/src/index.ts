// Entry point: HTTP server + WebSocket server on /ws.
// In production, also serves the built React client from ../public so the
// whole app deploys as a single service.

import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { attachWebSocketServer } from './ws.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Compiled file lives at server/dist/server/src/index.js, so up three levels
// lands in server/, where the build step drops a `public/` directory.
const PUBLIC_DIR = resolve(__dirname, '../../../public');

const app = express();

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// Only serve static assets if a build is present. In dev the Vite server
// handles the frontend on :5173 and proxies /ws here, so this branch is skipped.
if (existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
  // SPA fallback — any non-asset GET returns index.html so client-side
  // routing works. /ws is upgraded before this hits, so it's not affected.
  app.get('*', (_req, res) => {
    res.sendFile('index.html', { root: PUBLIC_DIR });
  });
}

const httpServer = createServer(app);
attachWebSocketServer(httpServer);

httpServer.listen(config.port, () => {
  console.log(`lattice listening on :${config.port}`);
  console.log(`  ws:     /ws`);
  console.log(`  static: ${existsSync(PUBLIC_DIR) ? PUBLIC_DIR : '(none — dev mode)'}`);
});
