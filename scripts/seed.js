// Optional: creates 3 demo users, 1 project and sample tasks so you can test teamwork features.
// Usage: npm run db:seed        Login afterwards with  demo.owner@teamflow.test / Password123!
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const PASS = 'Password123!';
const people = [['demo.owner@teamflow.test', 'Olivia Owner'], ['demo.member@teamflow.test', 'Mark Member'], ['demo.viewer@teamflow.test', 'Vera Viewer']];
const ids = {};
for (const [email, full_name] of people) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASS, email_confirm: true, user_metadata: { full_name } });
  if (error && !/already/i.test(error.message)) { console.error('✖', email, error.message); process.exit(1); }
  ids[email] = data?.user?.id || (await admin.from('profiles').select('id').eq('email', email).single()).data.id;
}
const [o, m, v] = people.map(p => ids[p[0]]);
const { data: ex } = await admin.from('projects').select('id').eq('name', 'Website Redesign').eq('owner_id', o).maybeSingle();
if (ex) { console.log('✔ Demo data already exists.'); process.exit(0); }
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const { data: p, error } = await admin.from('projects').insert({ name: 'Website Redesign', description: 'Refresh the marketing site.', owner_id: o, due_date: day(30) }).select().single();
if (error) { console.error('✖', error.message); process.exit(1); }
await admin.from('project_members').insert([{ project_id: p.id, user_id: m, role: 'member' }, { project_id: p.id, user_id: v, role: 'viewer' }]);
const t = (title, status, priority, assignee_id, due, labels) => ({ project_id: p.id, title, status, priority, assignee_id, due_date: day(due), labels, created_by: o, position: Date.now() + due });
const { error: te } = await admin.from('tasks').insert([
  t('Design homepage hero', 'in_progress', 'high', m, 2, ['design']), t('Write launch copy', 'todo', 'medium', o, 5, ['content']),
  t('Review analytics setup', 'in_review', 'low', m, 7, ['analytics']), t('Set up hosting', 'done', 'medium', o, -3, ['devops']),
  t('Fix broken footer links', 'todo', 'high', m, -1, ['bug'])]);
if (te) { console.error('✖', te.message); process.exit(1); }
console.log(`✔ Demo data created. Sign in with demo.owner@teamflow.test / ${PASS}  (also demo.member@ and demo.viewer@)`);
