'use strict';
// Local dev server for the TATOOA prototype.
// 1. Serves the static files (index.html, app.js, styles.css, voice.js).
// 2. POST /api/session asks OpenAI for a short-lived client secret for the Realtime API,
//    so the real OPENAI_API_KEY (read from .env) never reaches the browser.
// 3. GET /api/db checks the connection to the Neon database (DATABASE_URL in .env).
// 4. /api/leads (GET list, POST new lead, PATCH /api/leads/<id>) stores the leads in that database.
//    Without DATABASE_URL these answer 503, and app.js keeps the leads in localStorage instead.
// Parts 1 and 2 use Node 18+ built-ins only. Parts 3 and 4 need npm install (the pg package).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;

function loadEnv(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv(path.join(ROOT, '.env'));

const PORT = Number(process.env.PORT) || 8787;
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

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8'
};
// Only these files are served; .env, .git, server.js etc. are never reachable.
const STATIC = new Set(['index.html', 'app.js', 'styles.css', 'voice.js', 'voice-local.js', 'a11y.js']);
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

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

// Answers whether the Neon database is reachable, without showing the connection string.
async function dbStatus(res) {
  if (!process.env.DATABASE_URL) return send(res, 503, { connected: false, error: 'DATABASE_URL is missing. Copy it from Neon (Connect) into .env.' });
  try {
    const s = await require('./db').status();
    send(res, 200, { connected: true, database: s.db, tables: s.tables });
  } catch (e) {
    const missing = e.code === 'MODULE_NOT_FOUND';
    console.error('Database check failed:', e.message);
    send(res, missing ? 500 : 502, { connected: false, error: missing ? 'Run npm install first (the pg package is missing).' : 'Could not reach the database.' });
  }
}

// Reads a JSON request body, up to 5 MB (a lead carries two images as data URLs).
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > 5 * 1024 * 1024) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(Object.assign(new Error('invalid JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

// Leads are shown to other people (the artist inbox), so check what comes in.
const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const optText = (v, max) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
const isImage = v => v === undefined || v === null || (typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v));
const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function leadProblem(l) {
  if (!isPlainObject(l)) return 'lead must be an object';
  if (!/^L[a-z0-9]{1,20}$/.test(l.id || '')) return 'bad id';
  if (!/^a[0-9]{1,3}$/.test(l.artistId || '')) return 'bad artistId';
  const c = l.client;
  if (!isPlainObject(c) || !isText(c.name, 100) || !isText(c.phone, 30)) return 'client name and phone are required';
  if (!optText(c.city, 100) || !optText(c.dates, 200) || !optText(c.notes, 2000)) return 'client field too long';
  if (!isPlainObject(l.details) || (l.estimate != null && !isPlainObject(l.estimate))) return 'bad details or estimate';
  if (l.quote != null && !Number.isInteger(l.quote)) return 'bad quote';
  if (!isImage(l.sim) || !isImage(l.stencil)) return 'images must be PNG or JPEG data URLs';
  return null;
}

function patchProblem(p) {
  if (!isPlainObject(p)) return 'patch must be an object';
  const allowed = ['status', 'counter', 'healthSent', 'aftercareSent'];
  if (!Object.keys(p).length || Object.keys(p).some(k => !allowed.includes(k))) return `only ${allowed.join(', ')} can change`;
  if ('counter' in p && !(isPlainObject(p.counter) && typeof p.counter.price === 'number' && p.counter.price >= 0 && optText(p.counter.date, 200))) return 'bad counter';
  if (('healthSent' in p && typeof p.healthSent !== 'boolean') || ('aftercareSent' in p && typeof p.aftercareSent !== 'boolean')) return 'flags must be true or false';
  return null;
}

async function leadsApi(req, res, url) {
  // The custom header forces a CORS preflight for cross-site pages, which this server never answers.
  if (req.headers['x-tatooa'] !== '1') return send(res, 403, { error: 'X-Tatooa: 1 header required' });
  if (!process.env.DATABASE_URL) return send(res, 503, { error: 'No database: DATABASE_URL is missing in .env.' });
  const id = decodeURIComponent(url.pathname.slice('/api/leads/'.length));
  try {
    const db = require('./db');
    if (url.pathname === '/api/leads' && req.method === 'GET') {
      return send(res, 200, { leads: await db.listLeads(url.searchParams.get('artist') || undefined) });
    }
    if (url.pathname === '/api/leads' && req.method === 'POST') {
      const lead = await readJson(req);
      const problem = leadProblem(lead);
      if (problem) return send(res, 400, { error: problem });
      return send(res, 201, { lead: await db.addLead(lead) });
    }
    if (url.pathname.startsWith('/api/leads/') && req.method === 'PATCH') {
      const patch = await readJson(req);
      const problem = patchProblem(patch);
      if (problem) return send(res, 400, { error: problem });
      const lead = await db.updateLead(id, patch);
      return lead ? send(res, 200, { lead }) : send(res, 404, { error: 'lead not found' });
    }
    return send(res, 405, { error: 'method not allowed' });
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message });
    if (e.code === 'MODULE_NOT_FOUND') return send(res, 503, { error: 'Run npm install first (the pg package is missing).' });
    if (e.code === '23505') return send(res, 409, { error: 'a lead with this id already exists' });
    if (/^23/.test(e.code || '')) return send(res, 400, { error: 'the database rejected this lead (unknown artist or status)' });
    console.error('Database error:', e.message);
    return send(res, 502, { error: 'Could not reach the database.' });
  }
}

const server = http.createServer((req, res) => {
  // Only answer requests addressed to localhost (blocks DNS-rebinding style abuse of the key).
  if (!HOSTS.has(req.headers.host)) return send(res, 403, { error: 'forbidden host' });
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/session') {
    // The custom header forces a CORS preflight for cross-site pages, which this server never answers.
    if (req.method !== 'POST' || req.headers['x-tatooa'] !== '1') return send(res, 405, { error: 'POST with X-Tatooa: 1 only' });
    return createSession(res);
  }

  if (url.pathname === '/api/db' && req.method === 'GET') return dbStatus(res);
  if (url.pathname === '/api/leads' || url.pathname.startsWith('/api/leads/')) return leadsApi(req, res, url);

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!STATIC.has(name)) return send(res, 404, { error: 'not found' });
  fs.readFile(path.join(ROOT, name), (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    send(res, 200, buf, MIME[path.extname(name)] || 'application/octet-stream');
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`TATOOA is running at http://localhost:${PORT}`);
  console.log(process.env.OPENAI_API_KEY ? `Voice agent ready (model ${MODEL}).` : 'No OPENAI_API_KEY found: the app works, the voice agent will not connect.');
  console.log(process.env.DATABASE_URL ? `Database configured: check it at http://localhost:${PORT}/api/db` : 'No DATABASE_URL found: the app works without the database.');
});
