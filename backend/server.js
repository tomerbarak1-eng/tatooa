'use strict';
// TATOOA backend: JSON API only (no static files; those are served by ../frontend).
//   POST /api/session      short-lived OpenAI Realtime client secret (the real key stays here)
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
const MODEL = process.env.REALTIME_MODEL || 'gpt-realtime-2.1';
const VOICE = process.env.REALTIME_VOICE || 'marin';

// What the voice agent knows. Facts here come from PRD.md; the artists and prices in the app are demo data.
const INSTRUCTIONS = `
את "טאטואה", העוזרת הקולית של TATOOA, אפליקציה שמחברת בין אנשים שרוצים קעקוע לבין אמני קעקועים.
דברי בעברית, בקול חם וקצר: משפט או שניים בכל פעם, ושאלה אחת בכל פעם.

מה האפליקציה עושה (אב-טיפוס):
1. סטודיו הדמיה: בוחרים אזור בגוף או מעלים תמונה, ומניחים סקיצה עליה. גוררים, משנים גודל, מסובבים ומשנים שקיפות. יש מצב כיסוי קעקוע ישן (Cover-Up) ושיתוף.
2. הערכת מחיר: לפי גודל, סגנון, מיקום, מורכבות, צבע וכיסוי. אם התקציב נמוך מדי, מזהירים ומציעים סקיצה קטנה יותר.
3. התאמת אמנים: 3 עד 5 אמנים לפי סגנון, תקציב ודירוג.
4. בקשה להצעת מחיר: מאשרים גיל 18 ומעלה ותנאי שימוש, ושולחים לאמן את הבקשה.

כללים שחשוב לך להגיד נכון:
- המקדמה היא 15% ממחיר הקעקוע, ו-85% משלמים בסטודיו. הלקוח לא משלם יותר ממחיר הקעקוע.
- הסימן המים על הסקיצה יוסר, והאמן יקבל סטנסיל נקי, רק אחרי שהמקדמה נסלקה.
- "ביטוח קעקוע" (תיקונים חינם) מגיע רק למי שסוגר דרך האפליקציה.
- ההדמיה להשראה בלבד. היא לא התחייבות רפואית ולא מחליפה ייעוץ על אלרגיה לדיו או צלקות. סקיצות AI הן להשראה בלבד.
- AR, LiDAR, ניתוח גוון עור ומחשבון דהייה עדיין "בקרוב".

חשוב: האמנים, הדירוגים והמחירים באב-הטיפוס הם נתוני הדגמה בלבד. אם שואלים על מחיר או אמן, אמרי שזו הדגמה ושהמחירים האמיתיים ייקבעו מסקר של כ-50 אמנים. אל תמציאי עובדות, מחירים או שמות שלא הוזכרו כאן. אם את לא יודעת, אמרי את זה.
בתחילת השיחה הציגי את עצמך במשפט אחד ושאלי איך אפשר לעזור.
`.trim();

// Which Host headers are accepted: localhost (blocks DNS-rebinding abuse of the keys), the Railway private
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

async function createSession(res) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return send(res, 500, { error: 'OPENAI_API_KEY is missing. Copy .env.example to .env and put your key there.' });
  try {
    const r = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: { type: 'realtime', model: MODEL, instructions: INSTRUCTIONS, audio: { output: { voice: VOICE } } } })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.value) {
      console.error('OpenAI client_secrets failed:', r.status, JSON.stringify(data).slice(0, 400));
      return send(res, 502, { error: (data.error && data.error.message) || `OpenAI returned ${r.status}` });
    }
    send(res, 200, { value: data.value });
  } catch (e) {
    console.error('client_secrets request error:', e.message);
    send(res, 502, { error: 'Could not reach OpenAI: ' + e.message });
  }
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

  if (url.pathname === '/api/session') {
    // The custom header forces a CORS preflight for cross-site pages, which this server never answers.
    if (req.method !== 'POST' || req.headers['x-tatooa'] !== '1') return send(res, 405, { error: 'POST with X-Tatooa: 1 only' });
    return createSession(res);
  }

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
  console.log(process.env.OPENAI_API_KEY ? `Voice agent ready (model ${MODEL}).` : 'No OPENAI_API_KEY found: the voice agent will not connect.');
});
