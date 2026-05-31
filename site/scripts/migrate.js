const fs = require('fs');
const path = require('path');
require('dotenv').config();

const { getPool } = require('../src/db');

async function ensureMigrationsTable(pool) {
  await pool.query(`
    create table if not exists migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    );
  `);
}

async function main() {
  const pool = getPool();
  await ensureMigrationsTable(pool);

  const migrationsDir = path.join(__dirname, '..', 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const id = file;
    const exists = await pool.query('select 1 from migrations where id=$1', [id]);
    if (exists.rowCount) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log('Applying migration', id);
    await pool.query('begin');
    try {
      await pool.query(sql);
      await pool.query('insert into migrations (id) values ($1)', [id]);
      await pool.query('commit');
    } catch (e) {
      await pool.query('rollback');
      throw e;
    }
  }

  console.log('Migrations up to date.');
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

