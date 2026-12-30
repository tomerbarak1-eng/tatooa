'use strict';
// TATOOA frontend server: serves the static site and forwards /api/* to the backend service,
// so the browser sees one address and the sign-in cookie stays same-site.
// Local: run the backend on 8790 (default BACKEND_URL). Railway: set BACKEND_URL to the backend service address.
// No dependencies: Node 18+ built-ins only.
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const ON_RAILWAY = !!process.env.RAILWAY_ENVIRONMENT_NAME;
const PORT = Number(process.env.PORT) || 8787;
const BACKEND = new URL(process.env.BACKEND_URL || 'http://127.0.0.1:8790');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm'
};
// Only these files are served; server.js and package.json are never reachable.
const STATIC = new Set(['index.html', 'app.js', 'styles.css', 'a11y.js', 'art.js', 'library.js', 'account.js', 'agegate.js', 'introvideo.js', 'livecam.js', 'skintrack.js', 'i18n.js', 'i18n-en.js']);
const ASSET = /^assets\/(body|photos|lib\/body|video)\/[A-Za-z0-9._-]+\.(jpg|png|webp)$/;
const VIDEO = /^assets\/video\/[A-Za-z0-9._-]+\.mp4$/;
const SUBTITLES = /^assets\/video\/[A-Za-z0-9._-]+\.vtt$/;
// Hand tracking for the live camera (livecam.js). Only these four files, nothing else in the folder.
const TRACKER = /^assets\/vendor\/mediapipe\/(vision_bundle\.mjs|vision_wasm_internal\.(js|wasm)|hand_landmarker\.task)$/;
const LOCAL_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

function send(res, code, body, type = 'application/json; charset=utf-8', cache = 'no-store') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

// Video files need byte ranges (Safari and iOS refuse to play, and nobody can seek, without them).
function sendVideo(req, res, name) {
  const file = path.join(ROOT, name);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, { error: 'not found' });
    const head = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' };
    let start = 0, end = st.size - 1, code = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(Number(m[2]), end); }
      else start = Math.max(st.size - Number(m[2]), 0); // "bytes=-500": the last 500 bytes
      if (start > end || start >= st.size) { res.writeHead(416, { ...head, 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      code = 206;
      head['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
    }
    head['Content-Length'] = end - start + 1;
    res.writeHead(code, head);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  });
}

const HOP = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'host']);
function proxy(req, res) {
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k)) headers[k] = v;
  headers['x-forwarded-host'] = req.headers.host;
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || (ON_RAILWAY ? 'https' : 'http');
  const lib = BACKEND.protocol === 'https:' ? https : http;
  const up = lib.request({
    hostname: BACKEND.hostname, port: BACKEND.port || (BACKEND.protocol === 'https:' ? 443 : 80),
    path: req.url, method: req.method, headers, timeout: 20000
  }, r => {
    const out = {};
    for (const [k, v] of Object.entries(r.headers)) if (!HOP.has(k)) out[k] = v;
    res.writeHead(r.statusCode, out);
    r.pipe(res);
  });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', e => { console.error('backend unreachable:', e.message); if (!res.headersSent) send(res, 502, { error: 'השרת לא זמין כרגע.' }); else res.end(); });
  req.pipe(up);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/healthz') return send(res, 200, { ok: true });
  // Locally only answer requests addressed to localhost (blocks DNS-rebinding style abuse of the API keys).
  if (!ON_RAILWAY && !LOCAL_HOSTS.has(req.headers.host)) return send(res, 403, { error: 'forbidden host' });
  if (url.pathname.startsWith('/api/')) return proxy(req, res);

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (VIDEO.test(name)) return sendVideo(req, res, name);
  if (!STATIC.has(name) && !ASSET.test(name) && !SUBTITLES.test(name) && !TRACKER.test(name)) return send(res, 404, { error: 'not found' });
  fs.readFile(path.join(ROOT, name), (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    send(res, 200, buf, MIME[path.extname(name)] || 'application/octet-stream', name.startsWith('assets/') ? 'public, max-age=86400' : 'no-cache');
  });
});

server.listen(PORT, ON_RAILWAY ? '::' : '127.0.0.1', () => {
  console.log(`TATOOA frontend is running on port ${PORT}, /api goes to ${BACKEND.origin}`);
});
