// TeamFlow server: serves the frontend AND a small API for actions that need the
// secret service-role key (inviting people). The key never leaves this file's process.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, PORT = 4000 } = process.env;
const missing = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'].filter(k => !process.env[k] || /YOUR-|paste-/i.test(process.env[k]));
if (missing.length) {
  console.error(`\n✖ Missing or unfilled values in .env: ${missing.join(', ')}\n  Copy .env.example to .env and fill them in (see README.md, step 3).\n`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});

// The browser config is generated from .env, so you only ever edit one file.
// Only the public URL + anon key are sent (the anon key is protected by Row Level Security).
app.get('/config.js', (_, res) => {
  res.type('application/javascript').set('Cache-Control', 'no-store').send(
    `export const SUPABASE_URL = ${JSON.stringify(SUPABASE_URL)};\n` +
    `export const SUPABASE_ANON_KEY = ${JSON.stringify(SUPABASE_ANON_KEY)};\n` +
    `export const API_URL = window.location.origin;\n`);
});

const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Server error. Please try again.' }); });

async function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Please sign in again.' });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: 'Please sign in again.' });
  req.user = data.user;
  next();
}

// Health + database link check: open http://localhost:4000/api/health
app.get('/api/health', wrap(async (_, res) => {
  const { error } = await admin.from('projects').select('id', { head: true, count: 'exact' });
  if (error) return res.status(503).json({ ok: false, database: false, hint: /relation .* does not exist|schema cache/i.test(error.message) ? 'Tables are missing. Run: npm run db:setup (or paste database/schema.sql in the Supabase SQL Editor).' : /fetch failed/i.test(error.message) ? 'Cannot reach Supabase. Check SUPABASE_URL in .env.' : /invalid api key|jwt/i.test(error.message) ? 'The service-role key looks wrong. Re-copy it from Supabase > Project Settings > API.' : error.message });
  res.json({ ok: true, database: true });
}));

// Invite a person to a project by email.
app.post('/api/invite', auth, wrap(async (req, res) => {
  const { project_id, role = 'member' } = req.body || {};
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!['admin', 'member', 'viewer'].includes(role)) return res.status(400).json({ error: 'Invalid role.' });
  if (!project_id) return res.status(400).json({ error: 'Choose a project.' });

  const { data: me } = await admin.from('project_members').select('role').eq('project_id', project_id).eq('user_id', req.user.id).maybeSingle();
  if (!me || !['owner', 'admin'].includes(me.role)) return res.status(403).json({ error: 'Only project admins can invite members.' });
  const { data: project } = await admin.from('projects').select('name').eq('id', project_id).single();

  const { data: existing } = await admin.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (existing) {
    const { data: already } = await admin.from('project_members').select('user_id').eq('project_id', project_id).eq('user_id', existing.id).maybeSingle();
    if (already) return res.status(400).json({ error: 'That person is already on this project.' });
  }
  const { data: dup } = await admin.from('invitations').select('id').eq('project_id', project_id).eq('accepted', false).ilike('email', email).maybeSingle();
  if (dup) return res.status(400).json({ error: 'An invitation to that email is already pending.' });

  const { error } = await admin.from('invitations').insert({ project_id, email, role, invited_by: req.user.id, project_name: project?.name });
  if (error) return res.status(400).json({ error: error.message });

  let emailed = false;
  if (existing) {
    await admin.from('notifications').insert({ user_id: existing.id, type: 'invite', message: `You were invited to "${project?.name}" as ${role}`, link: '#/projects' });
  } else {
    const { error: mailErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${req.protocol}://${req.get('host')}` });
    emailed = !mailErr; // if email sending is not configured, the invite still waits for them after sign-up
  }
  res.json({ ok: true, emailed });
}));

app.use('/api', (_, res) => res.status(404).json({ error: 'Not found.' }));
app.use(express.static(path.join(here, '..', 'public'), { extensions: ['html'] }));

app.listen(PORT, () => console.log(`\n✔ TeamFlow is running → http://localhost:${PORT}\n  Database check      → http://localhost:${PORT}/api/health\n`));
