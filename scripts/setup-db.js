// Creates all tables, security rules, triggers and storage in your Supabase database.
// Usage: npm run db:setup   (needs DATABASE_URL in .env)
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url || /\[YOUR-PASSWORD\]/.test(url)) {
  console.error('\n✖ DATABASE_URL is empty in .env.\n  Either fill it in (Supabase > Connect > Session pooler string),\n  or paste database/schema.sql into the Supabase SQL Editor and click Run.\n');
  process.exit(1);
}
const sql = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'database', 'schema.sql'), 'utf8');
const client = new pg.Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
try {
  await client.connect();
  await client.query(sql);
  console.log('\n✔ Database is ready: tables, Row Level Security, triggers, real-time and avatar storage created.\n  Next: npm start\n');
} catch (e) {
  console.error('\n✖ Database setup failed:', e.message, '\n  Tip: use the "Session pooler" connection string, and check the password has no unescaped special characters.\n');
  process.exitCode = 1;
} finally { await client.end().catch(() => {}); }
