'use strict';
// Sign-in and leads API. Both live in the same Neon database:
//   /api/auth/*  forwards to Neon Auth, which stores users in neon_auth."user" and keeps the passwords hashed.
//   /api/leads   reads and writes public.leads (db/app_schema.sql) through db.js.
// Nothing here logs or returns a password, a session token or the connection string.
const db = require('./db');

// Not a secret: the public address of this project's Neon Auth service.
const DEFAULT_AUTH_URL = 'https://ep-billowing-tree-bhy5cols.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const authUrl = () => (process.env.NEON_AUTH_URL || DEFAULT_AUTH_URL).replace(/\/+$/, '');
const COOKIE = 'tatooa_session';
const WEEK = 7 * 24 * 60 * 60;

/* ---------- small helpers ---------- */
function fail(status, message) { return Object.assign(new Error(message), { status }); }

function readJson(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > max) { reject(fail(413, 'הבקשה גדולה מדי.')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(fail(400, 'invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const optText = (v, max) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
const isNumber = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/* ---------- Neon Auth ---------- */
// The browser only ever holds our own HttpOnly cookie, which wraps the Neon Auth session cookie.
function sessionPair(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  try {
    const pair = decodeURIComponent(m[1]);
    return /^[\w.-]+=[^;\s]+$/.test(pair) ? pair : null;
  } catch { return null; }
}

// Behind the frontend proxy the browser's own address arrives in X-Forwarded-Host / X-Forwarded-Proto.
const publicHost = req => req.headers['x-forwarded-host'] || req.headers.host;
const isHttps = req => req.headers['x-forwarded-proto'] === 'https';

function setSession(req, res, pair) {
  const secure = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', pair
    ? `${COOKIE}=${encodeURIComponent(pair)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${WEEK}${secure}`
    : `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);
}

async function neonAuth(req, path, { method = 'GET', body, pair } = {}) {
  const headers = { Origin: `${isHttps(req) ? 'https' : 'http'}://${publicHost(req)}` };
  if (body) headers['Content-Type'] = 'application/json';
  if (pair) headers.Cookie = pair;
  let r;
  try {
    r = await fetch(authUrl() + path, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  } catch (e) {
    console.error('Neon Auth unreachable:', e.message);
    throw fail(502, 'שירות ההזדהות לא זמין כרגע.');
  }
  const data = await r.json().catch(() => null);
  const token = (r.headers.getSetCookie ? r.headers.getSetCookie() : [])
    .map(c => c.split(';')[0]).find(c => /session_token=.+/.test(c));
  return { ok: r.ok, status: r.status, data, pair: token || null };
}

const publicUser = u => ({ id: u.id, name: u.name, email: u.email, admin: u.role === 'admin' });

async function currentUser(req) {
  const pair = sessionPair(req);
  if (!pair) return null;
  const r = await neonAuth(req, '/get-session', { pair });
  return r.ok && r.data && r.data.user ? publicUser(r.data.user) : null;
}

const AUTH_ERRORS = {
  USER_ALREADY_EXISTS: 'כבר קיים חשבון עם האימייל הזה.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'כבר קיים חשבון עם האימייל הזה.',
  INVALID_EMAIL_OR_PASSWORD: 'האימייל או הסיסמה שגויים.',
  INVALID_EMAIL: 'כתובת האימייל לא תקינה.',
  PASSWORD_TOO_SHORT: 'הסיסמה קצרה מדי (לפחות 8 תווים).',
  PASSWORD_TOO_LONG: 'הסיסמה ארוכה מדי.'
};

async function signIn(req, res, send, isSignup) {
  const b = await readJson(req, 4096);
  if (!isPlainObject(b) || !isText(b.email, 200) || !isText(b.password, 200) || (isSignup && !isText(b.name, 100))) {
    throw fail(400, isSignup ? 'יש למלא שם, אימייל וסיסמה.' : 'יש למלא אימייל וסיסמה.');
  }
  const body = { email: b.email.trim(), password: b.password };
  if (isSignup) body.name = b.name.trim();
  const r = await neonAuth(req, isSignup ? '/sign-up/email' : '/sign-in/email', { method: 'POST', body });
  if (!r.ok || !r.data || !r.data.user) {
    const code = r.data && r.data.code;
    console.error('Neon Auth refused:', r.status, code || '');
    if (r.status === 429) throw fail(429, 'יותר מדי ניסיונות. נסו שוב בעוד דקה.');
    throw fail(r.status >= 400 && r.status < 500 ? r.status : 502, AUTH_ERRORS[code] || 'ההתחברות נכשלה.');
  }
  if (!r.pair) throw fail(502, 'שירות ההזדהות לא החזיר חיבור.');
  setSession(req, res, r.pair);
  send(res, isSignup ? 201 : 200, { user: publicUser(r.data.user) });
}

async function authApi(req, res, url, send) {
  const action = url.pathname.slice('/api/auth/'.length);
  if (action === 'me' && req.method === 'GET') {
    let user = null;
    try { user = await currentUser(req); } catch (e) { console.error(e.message); }
    return send(res, 200, { user, database: db.isConfigured() });
  }
  if (action === 'signup' && req.method === 'POST') return signIn(req, res, send, true);
  if (action === 'login' && req.method === 'POST') return signIn(req, res, send, false);
  if (action === 'logout' && req.method === 'POST') {
    const pair = sessionPair(req);
    if (pair) await neonAuth(req, '/sign-out', { method: 'POST', body: {}, pair }).catch(() => { });
    setSession(req, res, null);
    return send(res, 200, { user: null });
  }
  return send(res, 404, { error: 'not found' });
}

/* ---------- leads ---------- */
const isImage = v => v === undefined || v === null || (typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v));
const isSlug = v => typeof v === 'string' && /^[a-z]{1,20}$/.test(v);

// Leads are rendered in the browser later, so check every field that comes in.
function leadProblem(l) {
  if (!isPlainObject(l)) return 'bad lead';
  if (!/^L[a-z0-9]{1,20}$/.test(l.id || '')) return 'bad id';
  if (!/^a[0-9]{1,3}$/.test(l.artistId || '')) return 'bad artist';
  const c = l.client, d = l.details, e = l.estimate;
  if (!isPlainObject(c) || !isText(c.name, 100) || !isText(c.phone, 30)) return 'יש למלא שם וטלפון.';
  if (!optText(c.city, 100) || !optText(c.dates, 200) || !optText(c.notes, 2000)) return 'שדה ארוך מדי.';
  if (!isPlainObject(d) || !isSlug(d.style) || !isSlug(d.placement) || !isNumber(d.w) || !isNumber(d.h)) return 'bad details';
  if (!isPlainObject(e) || !isNumber(e.low) || !isNumber(e.high)) return 'bad estimate';
  if (!Number.isInteger(l.quote) || l.quote < 0) return 'bad quote';
  if (!isImage(l.sim) || !isImage(l.stencil)) return 'bad image';
  return null;
}

const PATCHABLE = { status: 'status', counter: 'counter', healthSent: 'health_sent', aftercareSent: 'aftercare_sent' };
const STATUSES = ['new', 'countered', 'approved', 'booked', 'declined'];

function patchProblem(p) {
  if (!isPlainObject(p)) return 'bad patch';
  const keys = Object.keys(p);
  if (!keys.length || keys.some(k => !PATCHABLE[k])) return 'bad patch';
  if ('status' in p && !STATUSES.includes(p.status)) return 'bad status';
  if ('counter' in p && !(isPlainObject(p.counter) && isNumber(p.counter.price) && optText(p.counter.date, 200))) return 'bad counter';
  if (('healthSent' in p && typeof p.healthSent !== 'boolean') || ('aftercareSent' in p && typeof p.aftercareSent !== 'boolean')) return 'bad flag';
  return null;
}

const json = v => typeof v === 'string' ? JSON.parse(v) : v;
const toLead = r => ({
  id: r.id, createdAt: new Date(r.created_at).toISOString(), artistId: r.artist_id, status: r.status,
  client: { name: r.client_name, phone: r.client_phone, city: r.client_city || '', dates: r.client_dates || '', notes: r.client_notes || '' },
  details: json(r.details), estimate: json(r.estimate), quote: Number(r.quote), ...(r.counter ? { counter: json(r.counter) } : {}),
  sim: r.sim, stencil: r.stencil, healthSent: r.health_sent === true, aftercareSent: r.aftercare_sent === true
});

// A user sees and changes only their own leads. A Neon Auth "admin" sees all of them.
const SQL = {
  list: 'select * from public.leads where client_user_id = $1::uuid or $2::boolean order by created_at desc limit 50',
  insert: `insert into public.leads (id, client_user_id, artist_id, client_name, client_phone, client_city, client_dates,
      client_notes, details, estimate, quote, sim, stencil)
    values ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::int, $12, $13) returning *`
};

async function leadsApi(req, res, url, send) {
  const user = await currentUser(req);
  if (!user) throw fail(401, 'יש להתחבר כדי להמשיך.');
  if (!db.isConfigured()) throw fail(503, 'מסד הנתונים לא מחובר: חסר DATABASE_URL בקובץ .env.');

  if (url.pathname === '/api/leads' && req.method === 'GET') {
    const rows = await db.query(SQL.list, [user.id, user.admin]);
    return send(res, 200, { leads: rows.map(toLead) });
  }
  if (url.pathname === '/api/leads' && req.method === 'POST') {
    const l = await readJson(req, 5 * 1024 * 1024);
    const problem = leadProblem(l);
    if (problem) throw fail(400, problem);
    const c = l.client;
    const [row] = await db.query(SQL.insert, [l.id, user.id, l.artistId, c.name, c.phone, c.city || null, c.dates || null,
      c.notes || null, JSON.stringify(l.details), JSON.stringify(l.estimate), l.quote, l.sim || null, l.stencil || null]);
    return send(res, 201, { lead: toLead(row) });
  }
  const m = url.pathname.match(/^\/api\/leads\/(L[a-z0-9]{1,20})$/);
  if (m && req.method === 'PATCH') {
    const patch = await readJson(req, 4096);
    const problem = patchProblem(patch);
    if (problem) throw fail(400, problem);
    const keys = Object.keys(patch);
    const sets = keys.map((k, i) => `${PATCHABLE[k]} = $${i + 4}${k === 'counter' ? '::jsonb' : ''}`).join(', ');
    const values = keys.map(k => k === 'counter' ? JSON.stringify(patch[k]) : patch[k]);
    const [row] = await db.query(
      `update public.leads set ${sets} where id = $1 and (client_user_id = $2::uuid or $3::boolean) returning *`,
      [m[1], user.id, user.admin, ...values]);
    if (!row) throw fail(404, 'הפנייה לא נמצאה.');
    return send(res, 200, { lead: toLead(row) });
  }
  return send(res, 405, { error: 'method not allowed' });
}

/* ---------- entry point, called by server.js ---------- */
async function handle(req, res, url, send) {
  // The custom header forces a CORS preflight for cross-site pages, which this server never answers.
  if (req.headers['x-tatooa'] !== '1') return send(res, 403, { error: 'X-Tatooa: 1 header required' });
  try {
    if (url.pathname.startsWith('/api/auth/')) return await authApi(req, res, url, send);
    return await leadsApi(req, res, url, send);
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message });
    console.error('API error:', e.message);
    const duplicate = /duplicate key/.test(e.message);
    return send(res, duplicate ? 409 : 502, { error: duplicate ? 'הפנייה כבר נשמרה.' : 'שגיאה מול מסד הנתונים. ראו את חלון השרת.' });
  }
}

module.exports = { handle };
