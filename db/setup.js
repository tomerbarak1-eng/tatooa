'use strict';
// Creates the tables (db/schema.sql) and loads the demo artists (db/seed.sql) in the Neon database.
// Run: npm install, then npm run db:setup
// It needs DATABASE_URL, from .env or from the environment (the GitHub Actions workflow passes it).
const fs = require('node:fs');
const path = require('node:path');

try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch { /* no .env file: use the environment */ }

const db = require('../db');

async function main() {
  for (const file of ['schema.sql', 'seed.sql']) {
    await db.query(fs.readFileSync(path.join(__dirname, file), 'utf8'));
    console.log(`Ran db/${file}`);
  }
  const s = await db.status();
  const { rows } = await db.query('select (select count(*)::int from artists) as artists, (select count(*)::int from leads) as leads');
  console.log(`Database "${s.db}": ${s.tables} tables, ${rows[0].artists} artists, ${rows[0].leads} leads.`);
}

main()
  .catch(e => { console.error('Database setup failed:', e.message); process.exitCode = 1; })
  .finally(() => db.close());
