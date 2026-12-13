'use strict';
// Connection to the Neon Postgres database (project "tatooa", region Frankfurt).
// DATABASE_URL comes from .env (Neon Console > Connect). It contains the password: never commit it.
// The site does not use this yet: leads are still saved in localStorage (app.js, Store).
// These functions are ready for when the leads move to the server.
let pool = null;

function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Copy it from Neon (Connect) into .env.');
  if (!pool) {
    const { Pool } = require('pg'); // installed by npm install
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return pool;
}

function query(text, params) { return getPool().query(text, params); }

async function status() {
  const { rows } = await query(
    "select current_database() as db, (select count(*)::int from information_schema.tables where table_schema = 'public') as tables"
  );
  return rows[0];
}

// Rows use snake_case columns; the app uses the lead shape from app.js.
const toArtist = r => ({
  id: r.id, name: r.name, studio: r.studio, city: r.city, styles: r.styles, rating: Number(r.rating),
  reviews: r.reviews, factor: Number(r.factor), min: r.min_price, coverUp: r.cover_up, portfolio: r.portfolio
});

const toLead = r => ({
  id: r.id, createdAt: r.created_at.toISOString(), artistId: r.artist_id, status: r.status,
  client: { name: r.client_name, phone: r.client_phone, city: r.client_city || '', dates: r.client_dates || '', notes: r.client_notes || '' },
  details: r.details, estimate: r.estimate, quote: r.quote, ...(r.counter ? { counter: r.counter } : {}),
  sim: r.sim, stencil: r.stencil, healthSent: r.health_sent, aftercareSent: r.aftercare_sent
});

async function listArtists() {
  const { rows } = await query('select * from artists order by id');
  return rows.map(toArtist);
}

async function listLeads(artistId) {
  const { rows } = artistId
    ? await query('select * from leads where artist_id = $1 order by created_at desc', [artistId])
    : await query('select * from leads order by created_at desc');
  return rows.map(toLead);
}

async function addLead(l) {
  const c = l.client || {};
  const { rows } = await query(
    `insert into leads (id, created_at, artist_id, status, client_name, client_phone, client_city, client_dates, client_notes,
       details, estimate, quote, sim, stencil, health_sent, aftercare_sent)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) returning *`,
    [l.id, l.createdAt || new Date().toISOString(), l.artistId, l.status || 'new', c.name, c.phone, c.city, c.dates, c.notes,
      l.details || {}, l.estimate || null, l.quote ?? null, l.sim || null, l.stencil || null, !!l.healthSent, !!l.aftercareSent]
  );
  return toLead(rows[0]);
}

// Same patches app.js sends to Store.update: status, counter, healthSent, aftercareSent.
const PATCHABLE = { status: 'status', counter: 'counter', healthSent: 'health_sent', aftercareSent: 'aftercare_sent' };

async function updateLead(id, patch) {
  const keys = Object.keys(patch).filter(k => PATCHABLE[k]);
  if (!keys.length) return null;
  const sets = keys.map((k, i) => `${PATCHABLE[k]} = $${i + 2}`).join(', ');
  const { rows } = await query(`update leads set ${sets} where id = $1 returning *`, [id, ...keys.map(k => patch[k])]);
  return rows[0] ? toLead(rows[0]) : null;
}

async function close() {
  if (pool) { const p = pool; pool = null; await p.end(); }
}

module.exports = { query, status, listArtists, listLeads, addLead, updateLead, close };
