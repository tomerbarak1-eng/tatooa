'use strict';
// Minimal Neon Postgres client over HTTPS (Neon's SQL-over-HTTP endpoint).
// No dependencies: Node 18+ built-ins only, like server.js.
// DATABASE_URL comes from .env and is never sent to the browser or logged.

function config() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const m = url.match(/^postgres(?:ql)?:\/\/[^@]+@([^/?]+)\//);
  return m ? { url, host: m[1] } : null;
}

function isConfigured() { return config() !== null; }

// Runs one parameterized statement ($1, $2, ...) and returns its rows.
// Always pass user input through `params`, never by string concatenation.
async function query(text, params = []) {
  const c = config();
  if (!c) throw new Error('DATABASE_URL is missing or invalid. Copy .env.example to .env and set it.');
  const r = await fetch(`https://${c.host}/sql`, {
    method: 'POST',
    headers: { 'Neon-Connection-String': c.url, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: text, params }),
    signal: AbortSignal.timeout(15000)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || `Neon returned HTTP ${r.status}`);
  return data.rows;
}

module.exports = { query, isConfigured };
