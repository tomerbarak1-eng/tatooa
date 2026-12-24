'use strict';
// TATOOA backend: JSON API only (no static files; those are served by ../frontend).
//   /api/auth/*, /api/leads  sign-in and quote requests (api.js, db.js -> Neon)
//   GET  /api/db-check, GET /healthz
// No dependencies: Node 18+ built-ins only.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const db = require('./db');
const api = require('./api');

function loadEnv(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv(path.join(__dirname, '.env'));

const ON_RAILWAY = !!process.env.RAILWAY_ENVIRONMENT_NAME;
const PORT = Number(process.env.PORT) || 8790;

// Which Host headers are accepted: localhost (blocks DNS-rebinding abuse of the API), the Railway private
// network, and anything listed in ALLOWED_HOSTS (comma separated, for example a public backend domain).
const EXTRA_HOSTS = new Set((process.env.ALLOWED_HOSTS || '').split(',').map(h => h.trim().toLowerCase()).filter(Boolean));
function hostAllowed(hostHeader) {
  const host = String(hostHeader || '').toLowerCase().replace(/:\d+$/, '');
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.railway.internal') || EXTRA_HOSTS.has(host);
}

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

// GET /api/db-check: proves the server can reach Neon and the app's tables are there. Read-only.
async function dbCheck(res) {
  if (!db.isConfigured()) return send(res, 503, { connected: false, error: 'DATABASE_URL is not set in .env' });
  try {
    const [row] = await db.query(
      `SELECT now() AS server_time,
              (SELECT count(*)::int FROM public.artists) AS artists,
              (SELECT count(*)::int FROM public.leads) AS leads`);
    send(res, 200, { connected: true, ...row });
  } catch (e) {
    console.error('db-check failed:', e.message);
    send(res, 502, { connected: false, error: 'Could not query the database. See the server log.' });
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/healthz') return send(res, 200, { ok: true }); // for Railway health checks
  if (!hostAllowed(req.headers.host)) return send(res, 403, { error: 'forbidden host' });

  // Sign-in and leads (api.js).
  if (url.pathname.startsWith('/api/auth/') || url.pathname === '/api/leads' || url.pathname.startsWith('/api/leads/')) {
    return api.handle(req, res, url, send);
  }

  if (url.pathname === '/api/db-check') {
    if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
    return dbCheck(res);
  }
  send(res, 404, { error: 'not found' });
});

// Railway reaches services over IPv6 on the private network, so listen on :: there; locally stay on 127.0.0.1.
server.listen(PORT, ON_RAILWAY ? '::' : '127.0.0.1', () => {
  console.log(`TATOOA backend is running on port ${PORT}`);
  console.log(db.isConfigured() ? 'Database configured (check /api/db-check).' : 'No DATABASE_URL found: the API runs, the database is not connected.');
});
