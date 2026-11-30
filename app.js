import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, API_URL } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ---------- icons (inline SVG, no extra libraries) ---------- */
const ICONS = {
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.6"/><path d="M17 14.2c2.6.2 4.5 2 4.5 4.8"/>',
  chart: '<path d="M5 21v-8M12 21V4M19 21V9"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  alert: '<path d="M12 4v10"/><path d="M12 19.5v.01"/>',
  moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4h6v3H9zM9 12l1.5 1.5L13 11M9 17h6"/>'
};
const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const ST = { todo: 'To Do', in_progress: 'In Progress', in_review: 'In Review', done: 'Done' };
const PR = ['low', 'medium', 'high'];
const ROLES = ['admin', 'member', 'viewer'];
const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const today = () => iso(new Date());
const fmt = d => d ? new Date(d + (d.length === 10 ? 'T00:00' : '')).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'No date';
const when = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${~~(s / 60)}m ago` : s < 86400 ? `${~~(s / 3600)}h ago` : new Date(t).toLocaleString(); };
const dueLbl = t => !t.due_date ? 'No date' : t.due_date === today() ? 'Today' : fmt(t.due_date);
const isOver = t => t.due_date && t.due_date < today() && t.status !== 'done';

const S = { user: null, me: null, projects: [], members: [], tasks: [], profiles: {}, notifs: [], acts: [], invites: [], cal: { mode: 'month', date: new Date() }, cm: [], editing: null, openTask: null };

/* ---------- helpers ---------- */
function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('#toasts').append(d); setTimeout(() => d.remove(), 3800); }
async function run(fn, ok) { try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast(e.message || 'Something went wrong. Try again.', true); } }
const ck = r => { if (r.error) throw r.error; return r.data; };
const P = id => S.profiles[id];
const name = id => P(id)?.full_name || P(id)?.email || 'Unknown';
const proj = id => S.projects.find(p => p.id === id);
const roleOf = pid => S.members.find(m => m.project_id === pid && m.user_id === S.user.id)?.role;
const canEdit = pid => ['owner', 'admin', 'member'].includes(roleOf(pid));
const isAdmin = pid => ['owner', 'admin'].includes(roleOf(pid));
const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const av = (id, c = '') => { const p = P(id); return p?.avatar_url ? `<img class="av ${c}" src="${esc(p.avatar_url)}" alt="${esc(p.full_name)}" title="${esc(p.full_name)}">` : `<span class="av ${c}" title="${esc(name(id))}">${esc(initials(name(id)))}</span>`; };
const pri = p => `<span class="pill p-${p}">${p[0].toUpperCase() + p.slice(1)}</span>`;
const opts = (list, sel, lab = x => x) => list.map(x => `<option value="${esc(Array.isArray(x) ? x[0] : x)}" ${(Array.isArray(x) ? x[0] : x) === sel ? 'selected' : ''}>${esc(Array.isArray(x) ? x[1] : lab(x))}</option>`).join('');
const empty = (msg, act, label) => `<div class="empty"><div class="eico">${ic('clip', 44)}</div><p>${msg}</p>${act ? `<button class="btn" data-act="${act}">${label}</button>` : ''}</div>`;
const myTasks = () => S.tasks.filter(t => t.assignee_id === S.user.id);
const query = () => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''));

function modal(title, body, wide) {
  closeModal();
  const o = document.createElement('div'); o.className = 'ov'; o.id = 'modal';
  o.innerHTML = `<div class="md ${wide ? 'w' : ''}" role="dialog" aria-modal="true"><header><h2>${esc(title)}</h2><button class="x" data-act="closeModal" aria-label="Close">×</button></header>${body}</div>`;
  o.addEventListener('mousedown', e => { if (e.target === o) closeModal(); });
  document.body.append(o); o.querySelector('input,select,textarea')?.focus();
}
function closeModal() { $('#modal')?.remove(); S.openTask = null; }
function confirmBox(msg, onYes) {
  modal('Please confirm', `<p>${esc(msg)}</p><div class="acts"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn danger" id="yes">Delete</button></div>`);
  $('#yes').onclick = async () => { await run(onYes); closeModal(); };
}
function pop(anchor, html) {
  $('.pop')?.remove();
  const r = anchor.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'pop'; d.innerHTML = html;
  d.style.top = r.bottom + 6 + 'px'; d.style.left = Math.max(8, Math.min(r.left, innerWidth - 220)) + 'px';
  document.body.append(d);
  if (r.bottom + 6 + d.offsetHeight > innerHeight) d.style.top = Math.max(8, r.top - d.offsetHeight - 6) + 'px';
}

/* ---------- data ---------- */

async function load() {
  const results = await Promise.all([
    sb.from('projects').select('*').order('created_at', { ascending: false }),
    sb.from('project_members').select('*'),
    sb.from('tasks').select('*').order('position'),
    sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
    sb.from('activity').select('*').order('created_at', { ascending: false }).limit(30),
    sb.from('invitations').select('*').eq('accepted', false)
  ]);

  const names = [
    'projects',
    'project_members',
    'tasks',
    'notifications',
    'activity',
    'invitations'
  ];

  // Display the exact Supabase response for each table.
  results.forEach((result, index) => {
    console.log(`TEAMFLOW ${names[index]} RESPONSE:`, result);
  });

  // Show the exact table and error details.
  for (let index = 0; index < results.length; index++) {
    const error = results[index].error;

    if (error) {
      throw new Error(
        `${names[index]}: ${error.message} | Code: ${error.code || 'N/A'} | Details: ${error.details || 'N/A'} | Hint: ${error.hint || 'N/A'}`
      );
    }
  }

  const [p, m, t, n, a, i] = results;

  S.projects = p.data;
  S.members = m.data;
  S.tasks = t.data;
  S.notifs = n.data;
  S.acts = a.data;
  S.invites = i.data;

  const ids = [...new Set([
    ...S.members.map(x => x.user_id),
    S.user.id
  ])];

  const profileResult = await sb
    .from('profiles')
    .select('*')
    .in('id', ids);

  if (profileResult.error) {
    throw new Error(
      `profiles: ${profileResult.error.message} | Code: ${profileResult.error.code || 'N/A'} | Details: ${profileResult.error.details || 'N/A'}`
    );
  }

  S.profiles = Object.fromEntries(
    profileResult.data.map(x => [x.id, x])
  );

  S.me = S.profiles[S.user.id];
  if (S.me) S.me.theme = document.documentElement.dataset.theme || 'dark';

  if (!S.me) {
    throw new Error('Your user profile was not found in the profiles table.');
  }
}

let rt;
function subscribe() {
  const ch = sb.channel('tf');
  ['tasks', 'comments', 'notifications', 'project_members', 'activity', 'projects'].forEach(table =>
    ch.on('postgres_changes', { event: '*', schema: 'public', table }, p => {
      if (table === 'notifications' && p.eventType === 'INSERT' && p.new.user_id === S.user.id) toast(p.new.message);
      clearTimeout(rt); rt = setTimeout(async () => {
        await run(load); if (S.openTask) await loadComments(S.openTask); if (!$('#modal')) renderMain(); badges();
      }, 250);
    }));
  ch.subscribe();
}

/* ---------- auth ---------- */
function authView(mode = 'in') {
  $('#app').innerHTML = `<div class="auth"><div class="card"><div class="logo"><i>F</i><span>TeamFlow</span></div>
  <h2>${mode === 'in' ? 'Sign in' : 'Create your account'}</h2>
  <form data-form="${mode === 'in' ? 'login' : 'signup'}">${mode === 'up' ? '<label>Full name</label><input name="name" required>' : ''}
  <label>Email</label><input name="email" type="email" required><label>Password</label><input name="password" type="password" minlength="6" required>
  <div class="acts" style="justify-content:stretch"><button class="btn" style="flex:1;justify-content:center">${mode === 'in' ? 'Sign in' : 'Sign up'}</button></div></form>
  <p class="row between"><button class="link" data-act="authMode" data-m="${mode === 'in' ? 'up' : 'in'}">${mode === 'in' ? 'Create an account' : 'I already have an account'}</button>
  ${mode === 'in' ? '<button class="link" data-act="forgot">Forgot password?</button>' : ''}</p></div></div>`;
}

/* ---------- shell ---------- */
const NAV = [['dashboard', 'Overview', 'home'], ['tasks', 'My Tasks', 'check'], ['projects', 'Projects', 'grid'], ['calendar', 'Calendar', 'calendar'], ['team', 'Team', 'users'], ['reports', 'Reports', 'chart'], ['notifications', 'Notifications', 'bell'], ['settings', 'Settings', 'gear']];
function shell() {
  $('#app').innerHTML = `<div class="shell"><aside class="side"><a class="logo" href="#/dashboard"><i>F</i><span>TeamFlow</span></a>
  <button class="ws" data-act="wsMenu"><i class="wsi">${ic('users', 22)}</i><span class="wst"><b id="wsn"></b><small id="wsc"></small></span>${ic('chevron', 18)}</button>
  <nav class="nav">${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}"><span class="ni">${ic(i, 20)}</span>${l}<span class="badge" id="b-${k}" hidden></span></a>`).join('')}</nav>
  <div class="me" id="me"></div></aside>
  <div><header class="top"><div class="search">${ic('search', 20)}<input id="q" placeholder="Search projects, tasks, people…  (Ctrl+K)" autocomplete="off" aria-label="Search"><div class="results" id="res" hidden></div></div><span class="sp"></span>
  <button class="btn" data-act="createMenu">${ic('plus', 18)} Create new</button>
  <button class="ico" data-act="theme" aria-label="Toggle theme" id="themeBtn"></button>
  <a class="ico" href="#/notifications" aria-label="Notifications">${ic('bell', 20)}<span class="badge" id="b-bell" hidden></span></a>
  <button data-act="avatarMenu" aria-label="Account menu" id="topav"></button></header><main id="main"></main></div></div>`;
  badges();
}
function badges() {
  const unread = S.notifs.filter(n => !n.read).length, mine = myTasks().filter(t => t.status !== 'done').length;
  const set = (id, n) => { const e = $(id); if (e) { e.hidden = !n; e.textContent = n; } };
  set('#b-notifications', unread); set('#b-bell', unread); set('#b-tasks', mine);
  const w = $('#wsn'); if (w) { w.textContent = S.me.workspace_name; $('#wsc').textContent = `${new Set(S.members.map(m => m.user_id)).size} members`; }
  $('#me').innerHTML = `${av(S.user.id)}<div><b>${esc(S.me.full_name)}</b><small><i class="dot"></i>Online</small></div><button data-act="avatarMenu" aria-label="Account menu" title="Account menu">${ic('chevron', 18)}</button>`;
  $('#topav').innerHTML = av(S.user.id); $('#themeBtn').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'moon' : 'sun', 20);
}

/* ---------- router ---------- */
const route = () => { const [path] = location.hash.slice(2).split('?'); const [v, id] = path.split('/'); return { v: v || 'dashboard', id }; };
function renderMain() {
  if (!S.user) return;
  const { v, id } = route();
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (v === 'project' ? 'projects' : v)));
  const views = { dashboard, tasks: tasksView, projects: projectsView, project: projectView, calendar, team, reports, notifications: notifView, settings };
  $('#main').innerHTML = (views[v] || dashboard)(id);
  if (v === 'project' && query().task && !S.openTask) taskModal(query().task);
}
window.addEventListener('hashchange', () => { closeModal(); $('.pop')?.remove(); renderMain(); scrollTo(0, 0); });

/* ---------- views ---------- */
const taskRow = t => `<button class="trow" data-act="openTask" data-id="${t.id}"><span class="chk ${t.status === 'done' ? 'on' : ''}"></span><span class="t">${esc(t.title)}</span>${pri(t.priority)}<small class="${isOver(t) ? 'overdue' : ''}">${ic('calendar', 13)} ${dueLbl(t)}</small>${t.assignee_id ? av(t.assignee_id, 's') : ''}</button>`;
const projCard = p => { const ts = S.tasks.filter(t => t.project_id === p.id), d = ts.filter(t => t.status === 'done').length, pc = ts.length ? Math.round(d / ts.length * 100) : 0;
  const cls = { active: 'p-ok', on_hold: 'p-medium', completed: 'p-high' }[p.status] || 'p-low';
  return `<a class="card pcard" href="#/project/${p.id}"><i class="pi">${ic('bolt', 26)}</i><div class="pb"><div class="row between"><b>${esc(p.name)}</b><span class="pill ${cls}">${p.status.replace('_', ' ')}</span></div><p class="sub">${esc(p.description || 'No description')}</p><div class="bar"><span style="width:${pc}%"></span></div><small>${d}/${ts.length} tasks · ${pc}%</small></div><span class="go">${ic('arrow', 18)}</span></a>`; };

function dashboard() {
  const ts = S.tasks, n = s => ts.filter(t => t.status === s).length, total = ts.length || 1;
  const done = Math.round(n('done') / total * 100), prog = Math.round((n('in_progress') + n('in_review')) / total * 100);
  const mine = myTasks().filter(t => t.status !== 'done').slice(0, 5);
  const up = ts.filter(t => t.due_date && t.status !== 'done').sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 4);
  const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return [d.toLocaleDateString(undefined, { weekday: 'short' }), ts.filter(t => t.status === 'done' && iso(t.updated_at) === iso(d)).length]; });
  const mx = Math.max(1, ...days.map(d => d[1]));
  const first = S.projects[0];
  return `<div class="row between"><div><h1>Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, <span class="grad">${esc(S.me.full_name.split(' ')[0])}</span> 👋</h1><p class="sub">Here's what's happening across your workspace.</p></div></div>
  <div class="grid g4">
   <button class="card stat" data-go="#/projects?status=active"><i>${ic('folder', 34)}</i><span>Active Projects<b>${S.projects.filter(p => p.status === 'active').length}</b></span></button>
   <button class="card stat" data-go="#/tasks?status=done"><i>${ic('check', 34)}</i><span>Tasks Completed<b>${n('done')}</b></span></button>
   <button class="card stat" data-go="#/tasks?status=in_progress"><i>${ic('clock', 34)}</i><span>In Progress<b>${n('in_progress')}</b></span></button>
   <button class="card stat" data-go="#/tasks?due=overdue"><i>${ic('alert', 34)}</i><span>Overdue<b class="overdue">${ts.filter(isOver).length}</b></span></button></div>
  <div class="grid g2" style="margin-top:16px">
   <div class="card"><div class="row between"><h2 class="ch"><i class="hi">${ic('chart', 18)}</i>Project Progress</h2><a class="link" href="#/reports">View All →</a></div><div class="row" style="margin-top:14px"><div class="donut" style="background:conic-gradient(var(--c1) 0 ${done}%,var(--c2) ${done}% ${done + prog}%,var(--track) 0)"><div><span>${done}%<small>Overall</small></span></div></div>
    <div class="legend"><p><i class="d1"></i>Completed<b>${done}%</b></p><p><i class="d2"></i>In Progress<b>${prog}%</b></p><p><i class="d3"></i>Not Started<b>${Math.max(0, 100 - done - prog)}%</b></p></div></div>
    <div class="bars">${days.map(([l, c]) => `<div><span style="height:${c / mx * 70}px" title="${c} completed"></span>${l}</div>`).join('')}</div></div>
   <div class="card"><div class="row between"><h2 class="ch"><i class="hi">${ic('check', 18)}</i>My Tasks</h2><a class="link" href="#/tasks">View All →</a></div>${mine.length ? mine.map(taskRow).join('') : empty('Nothing assigned to you.', 'newTask', 'Create a task')}</div>
   <div class="grid"><div class="card"><div class="row between"><h2 class="ch"><i class="hi">${ic('users', 18)}</i>Team Activity</h2><a class="link" href="#/projects">View All →</a></div>
    ${S.acts.slice(0, 5).map(a => `<a class="trow" href="${a.task_id ? `#/project/${a.project_id}?task=${a.task_id}` : `#/project/${a.project_id}`}">${av(a.user_id, 's')}<span class="t"><b>${esc(name(a.user_id))}</b> ${esc(a.action)}</span><small>${when(a.created_at)} <i class="dot"></i></small></a>`).join('') || '<p class="sub">No activity yet.</p>'}</div>
    <div class="card"><div class="row between"><h2 class="ch"><i class="hi">${ic('calendar', 18)}</i>Upcoming Deadlines</h2><a class="link" href="#/calendar">View All →</a></div>${up.map(taskRow).join('') || '<p class="sub">No upcoming deadlines.</p>'}</div></div><div class="card projwrap"><div class="row between"><h2 class="ch"><i class="hi">${ic('grid', 18)}</i>Projects</h2><a class="link" href="#/projects">View All →</a></div><div class="plist">${S.projects.length ? S.projects.slice(0, 6).map(projCard).join('') : empty('Create your first project to get started.', 'newProject', 'New project')}</div></div></div>
  ${first ? `<div class="card" style="margin-top:16px"><div class="row between"><h2>Kanban Board – <a href="#/project/${first.id}">${esc(first.name)}</a></h2></div><div style="margin-top:12px">${board(first.id, {})}</div></div>` : ''}`;
}

function tasksView() {
  const q = query(), f = S.tf || (S.tf = {});
  let list = myTasks();
  if (q.status) list = list.filter(t => t.status === q.status);
  if (q.due === 'overdue') list = list.filter(isOver);
  if (f.s) list = list.filter(t => t.title.toLowerCase().includes(f.s.toLowerCase()));
  if (f.status) list = list.filter(t => t.status === f.status);
  if (f.pri) list = list.filter(t => t.priority === f.pri);
  return `<div class="row between"><div><h1>My Tasks</h1><p class="sub">${q.status ? ST[q.status] : q.due ? 'Overdue' : 'Assigned to you'}${q.status || q.due ? ' · <a class="link" href="#/tasks">clear filter</a>' : ''}</p></div><button class="btn" data-act="newTask">+ Add task</button></div>
  <div class="row" style="margin-bottom:14px"><input data-f="tf.s" placeholder="Search tasks…" value="${esc(f.s || '')}"><select data-f="tf.status"><option value="">All statuses</option>${opts(Object.entries(ST), f.status)}</select><select data-f="tf.pri"><option value="">All priorities</option>${opts(PR, f.pri)}</select></div>
  <div class="card">${list.length ? list.map(taskRow).join('') : empty('No tasks match.', 'newTask', 'Create a task')}</div>`;
}

function projectsView() {
  const f = S.pf || (S.pf = {}), q = query(); const st = f.status ?? q.status ?? '';
  let l = S.projects.filter(p => (!f.s || p.name.toLowerCase().includes(f.s.toLowerCase())) && (!st || p.status === st) && (!f.owner || p.owner_id === f.owner) && (!f.date || (p.due_date && p.due_date <= f.date)));
  const owners = [...new Set(S.projects.map(p => p.owner_id))].map(id => [id, name(id)]);
  const inv = S.invites.filter(i => i.email.toLowerCase() === S.user.email.toLowerCase());
  return `<div class="row between"><div><h1>Projects</h1><p class="sub">Everything you have access to.</p></div><button class="btn" data-act="newProject">+ New Project</button></div>
  ${inv.map(i => `<div class="card row between" style="margin-bottom:12px"><span>Invitation to join <b>${esc(i.project_name || 'a project')}</b> as ${i.role}</span><span><button class="btn sm" data-act="accept" data-id="${i.id}">Accept</button></span></div>`).join('')}
  <div class="row" style="margin-bottom:14px"><input data-f="pf.s" placeholder="Search by name…" value="${esc(f.s || '')}"><select data-f="pf.status"><option value="">All statuses</option>${opts([['active', 'Active'], ['on_hold', 'On hold'], ['completed', 'Completed']], st)}</select>
  <select data-f="pf.owner"><option value="">Any owner</option>${opts(owners, f.owner)}</select><label style="margin:0">Due by</label><input type="date" data-f="pf.date" value="${f.date || ''}"></div>
  ${l.length ? `<div class="grid g3">${l.map(projCard).join('')}</div>` : `<div class="card">${empty('No projects found.', 'newProject', 'New project')}</div>`}`;
}

function board(pid, f) {
  let ts = S.tasks.filter(t => t.project_id === pid);
  if (f.s) ts = ts.filter(t => t.title.toLowerCase().includes(f.s.toLowerCase()));
  if (f.a) ts = ts.filter(t => t.assignee_id === f.a);
  if (f.p) ts = ts.filter(t => t.priority === f.p);
  const ed = canEdit(pid);
  return `<div class="board">${Object.entries(ST).map(([s, l]) => `<div class="col" data-s="${s}" data-p="${pid}"><header><span>${l} <small>${ts.filter(t => t.status === s).length}</small></span>${ed ? `<button data-act="newTask" data-pid="${pid}" data-status="${s}" aria-label="Add task to ${l}">+</button>` : ''}</header>
  ${ts.filter(t => t.status === s).map(t => `<div class="tc" ${ed ? 'draggable="true"' : ''} data-act="openTask" data-id="${t.id}" tabindex="0"><b>${esc(t.title)}</b><div class="row" style="gap:6px">${pri(t.priority)}${(t.labels || []).map(x => `<span class="lbl">${esc(x)}</span>`).join('')}</div><div class="row between" style="margin-top:8px"><small class="${isOver(t) ? 'overdue' : ''}">${ic('calendar', 13)} ${dueLbl(t)}</small>${t.assignee_id ? av(t.assignee_id, 's') : ''}</div></div>`).join('')}</div>`).join('')}</div>`;
}

function projectView(id) {
  const p = proj(id); if (!p) return `<div class="card">${empty('This project does not exist or you do not have access.', '', '')}<p class="empty"><a class="btn" href="#/projects">Back to projects</a></p></div>`;
  const f = S.bf || (S.bf = {}), tab = S.ptab || 'board', mem = S.members.filter(m => m.project_id === id), adm = isAdmin(id);
  const body = tab === 'board' ? `<div class="row" style="margin-bottom:14px"><input data-f="bf.s" placeholder="Search tasks…" value="${esc(f.s || '')}"><select data-f="bf.a"><option value="">All members</option>${opts(mem.map(m => [m.user_id, name(m.user_id)]), f.a)}</select><select data-f="bf.p"><option value="">All priorities</option>${opts(PR, f.p)}</select></div>${board(id, f)}`
    : `<div class="card"><div class="row between"><h2>Members</h2>${adm ? `<button class="btn sm" data-act="invite" data-pid="${id}">+ Add members</button>` : ''}</div><table><tr><th>Member</th><th>Role</th><th>Tasks</th><th></th></tr>${mem.map(m => `<tr><td class="row">${av(m.user_id, 's')} ${esc(name(m.user_id))}</td><td>${adm && m.role !== 'owner' ? `<select data-role="${id}|${m.user_id}">${opts(ROLES, m.role)}</select>` : m.role}</td><td>${S.tasks.filter(t => t.project_id === id && t.assignee_id === m.user_id).length}</td><td>${(adm && m.role !== 'owner') || (m.user_id === S.user.id && m.role !== 'owner') ? `<button class="btn ghost sm" data-act="rmMember" data-pid="${id}" data-uid="${m.user_id}">${m.user_id === S.user.id ? 'Leave' : 'Remove'}</button>` : ''}</td></tr>`).join('')}</table>
      ${adm ? `<h2 style="margin-top:18px">Pending invitations</h2>${S.invites.filter(i => i.project_id === id).map(i => `<div class="row between trow">${esc(i.email)} · ${i.role}<button class="btn ghost sm" data-act="delInvite" data-id="${i.id}">Cancel</button></div>`).join('') || '<p class="sub">None.</p>'}` : ''}</div>`;
  return `<div class="row between"><div><h1>${esc(p.name)}</h1><p class="sub">${esc(p.description || 'No description')} · ${p.status.replace('_', ' ')} · due ${fmt(p.due_date)}</p></div>
  <div class="row">${canEdit(id) ? `<button class="btn" data-act="newTask" data-pid="${id}">+ Add task</button>` : ''}${adm ? `<button class="btn ghost" data-act="editProject" data-id="${id}">Edit</button>` : ''}${roleOf(id) === 'owner' ? `<button class="btn danger" data-act="delProject" data-id="${id}">Delete</button>` : ''}</div></div>
  <div class="tabs"><button class="${tab === 'board' ? 'on' : ''}" data-tab="board">Board</button><button class="${tab === 'members' ? 'on' : ''}" data-tab="members">Members</button></div>${body}`;
}

function calendar() {
  const { mode, date } = S.cal, y = date.getFullYear(), m = date.getMonth(), td = today();
  const ev = d => S.tasks.filter(t => t.due_date === d).map(t => `<button class="ev ${t.priority}" data-act="openTask" data-id="${t.id}">${esc(t.title)}</button>`).join('');
  const cell = (d, o) => `<div class="${o ? 'o' : ''} ${iso(d) === td ? 'td' : ''}" data-act="dayClick" data-d="${iso(d)}"><b>${d.getDate()}</b>${ev(iso(d))}</div>`;
  let grid, title;
  if (mode === 'month') {
    const start = new Date(y, m, 1 - new Date(y, m, 1).getDay()); title = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    grid = `<div class="cal">${'SMTWTFS'.split('').map(x => `<div class="h">${x}</div>`).join('')}${[...Array(42)].map((_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return cell(d, d.getMonth() !== m); }).join('')}</div>`;
  } else if (mode === 'week') {
    const s = new Date(date); s.setDate(date.getDate() - date.getDay()); title = `Week of ${fmt(iso(s))}`;
    grid = `<div class="cal">${[...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return `<div class="h">${d.toLocaleDateString(undefined, { weekday: 'short' })}</div>`; }).join('')}${[...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return cell(d, false); }).join('')}</div>`;
  } else { title = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }); const l = S.tasks.filter(t => t.due_date === iso(date)); grid = `<div class="card">${l.map(taskRow).join('') || empty('No deadlines this day.', 'newTask', 'Add a task')}</div>`; }
  return `<div class="row between"><h1>Calendar</h1><div class="row"><button class="btn ghost" data-cal="prev">‹</button><button class="btn ghost" data-cal="today">Today</button><button class="btn ghost" data-cal="next">›</button><b style="min-width:170px;text-align:center">${title}</b>
  ${['month', 'week', 'day'].map(x => `<button class="btn ${mode === x ? '' : 'ghost'} sm" data-cal="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div></div><p class="sub">Click a date to add a task. Colors show priority.</p>${grid}`;
}

function team() {
  const ids = [...new Set(S.members.map(m => m.user_id))];
  return `<div class="row between"><div><h1>Team</h1><p class="sub">People across your projects.</p></div><button class="btn" data-act="invite">+ Invite member</button></div>
  ${S.invites.filter(i => i.email.toLowerCase() === S.user.email.toLowerCase()).map(i => `<div class="card row between" style="margin-bottom:12px"><span>Invitation to <b>${esc(i.project_name || 'a project')}</b> (${i.role})</span><button class="btn sm" data-act="accept" data-id="${i.id}">Accept</button></div>`).join('')}
  <div class="card"><table><tr><th>Member</th><th>Projects & roles</th><th>Open tasks</th><th></th></tr>${ids.map(u => `<tr><td class="row">${av(u, 's')} <span>${esc(name(u))}<br><small>${esc(P(u)?.email || '')}</small></span></td><td>${S.members.filter(m => m.user_id === u).map(m => `${esc(proj(m.project_id)?.name || '')} <span class="pill p-medium">${m.role}</span>`).join('<br>')}</td><td>${S.tasks.filter(t => t.assignee_id === u && t.status !== 'done').length}</td><td><button class="btn ghost sm" data-act="profile" data-id="${u}">View profile</button></td></tr>`).join('')}</table></div>`;
}

function reports() {
  const f = S.rf || (S.rf = {}), l = rptTasks(), n = s => l.filter(t => t.status === s).length;
  const ov = l.filter(isOver), pct = l.length ? Math.round(n('done') / l.length * 100) : 0;
  const ids = [...new Set(l.map(t => t.assignee_id).filter(Boolean))];
  return `<div class="row between"><div><h1>Reports</h1><p class="sub">Live numbers from your workspace.</p></div><button class="btn" data-act="csv">Export CSV</button></div>
  <div class="row" style="margin-bottom:14px"><label style="margin:0">From</label><input type="date" data-f="rf.from" value="${f.from || ''}"><label style="margin:0">To</label><input type="date" data-f="rf.to" value="${f.to || ''}">
  <select data-f="rf.p"><option value="">All projects</option>${opts(S.projects.map(p => [p.id, p.name]), f.p)}</select><select data-f="rf.s"><option value="">All statuses</option>${opts(Object.entries(ST), f.s)}</select></div>
  <div class="grid g4"><div class="card stat"><span>Tasks<b>${l.length}</b></span></div><div class="card stat"><span>Completion<b>${pct}%</b></span></div><div class="card stat"><span>Completed<b>${n('done')}</b></span></div><div class="card stat"><span>Overdue<b class="overdue">${ov.length}</b></span></div></div>
  <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:16px"><div class="card"><h2>By status</h2>${Object.entries(ST).map(([s, x]) => `<p>${x} · ${n(s)}</p><div class="bar"><span style="width:${l.length ? n(s) / l.length * 100 : 0}%"></span></div>`).join('')}</div>
  <div class="card"><h2>Team productivity</h2>${ids.map(u => { const a = l.filter(t => t.assignee_id === u), d = a.filter(t => t.status === 'done').length; return `<p>${esc(name(u))} · ${d}/${a.length} done</p><div class="bar"><span style="width:${a.length ? d / a.length * 100 : 0}%"></span></div>`; }).join('') || '<p class="sub">No assigned tasks in range.</p>'}</div></div>
  <div class="card" style="margin-top:16px"><h2>Overdue tasks</h2>${ov.map(taskRow).join('') || '<p class="sub">Nothing overdue.</p>'}</div>`;
}
function rptTasks() { const f = S.rf || {}; return S.tasks.filter(t => (!f.p || t.project_id === f.p) && (!f.s || t.status === f.s) && (!f.from || iso(t.created_at) >= f.from) && (!f.to || iso(t.created_at) <= f.to)); }

function notifView() {
  return `<div class="row between"><div><h1>Notifications</h1><p class="sub">${S.notifs.filter(n => !n.read).length} unread</p></div><button class="btn ghost" data-act="readAll">Mark all as read</button></div>
  <div class="card">${S.notifs.map(n => `<div class="row between trow ${n.read ? '' : 'unread'}"><button class="t" style="text-align:left" data-act="openNotif" data-id="${n.id}">${esc(n.message)}<br><small>${when(n.created_at)}</small></button>
  ${n.read ? '' : `<button class="btn ghost sm" data-act="readOne" data-id="${n.id}">Mark as read</button>`}<button class="btn ghost sm" data-act="delNotif" data-id="${n.id}">Delete</button></div>`).join('') || empty('You are all caught up.', '', '')}</div>`;
}

function settings() {
  const tab = S.stab || 'profile', m = S.me, pf = m.notif_prefs || {};
  const body = { profile: `<form data-form="profile"><div class="row">${av(S.user.id, 'l')}<div><input type="file" id="avf" accept="image/*"><br><small>PNG or JPG, up to 2 MB</small></div></div>
    <label>Full name</label><input name="full_name" value="${esc(m.full_name)}" required><label>Job title</label><input name="job_title" value="${esc(m.job_title || '')}"><label>Bio</label><textarea name="bio" rows="3">${esc(m.bio || '')}</textarea><div class="acts"><button class="btn">Save profile</button></div></form>`,
    preferences: `<form data-form="prefs"><label>Theme</label><select name="theme">${opts([['light', 'Light'], ['dark', 'Dark']], m.theme)}</select>
    <label><input type="checkbox" name="assigned" ${pf.assigned !== false ? 'checked' : ''} style="width:auto"> Notify me when a task is assigned to me</label><label><input type="checkbox" name="comments" ${pf.comments !== false ? 'checked' : ''} style="width:auto"> Notify me about comments on my tasks</label><div class="acts"><button class="btn">Save preferences</button></div></form>`,
    account: `<form data-form="pw"><label>Email</label><input value="${esc(S.user.email)}" disabled><label>New password</label><input name="password" type="password" minlength="6" required><label>Confirm password</label><input name="confirm" type="password" minlength="6" required><div class="acts"><button class="btn">Change password</button></div></form>`,
    workspace: `<form data-form="ws"><label>Workspace name</label><input name="workspace_name" value="${esc(m.workspace_name)}" required><div class="acts"><button class="btn">Save workspace</button></div></form>` }[tab];
  return `<h1>Settings</h1><div class="tabs">${['profile', 'preferences', 'account', 'workspace'].map(t => `<button class="${tab === t ? 'on' : ''}" data-stab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div><div class="card" style="max-width:640px">${body}</div>`;
}

/* ---------- modals ---------- */
function projectModal(id) {
  const p = id ? proj(id) : {};
  modal(id ? 'Edit project' : 'New project', `<form data-form="project" data-id="${id || ''}"><label>Name</label><input name="name" value="${esc(p.name || '')}" required maxlength="80"><label>Description</label><textarea name="description" rows="3">${esc(p.description || '')}</textarea>
  <div class="two"><div><label>Status</label><select name="status">${opts([['active', 'Active'], ['on_hold', 'On hold'], ['completed', 'Completed']], p.status || 'active')}</select></div><div><label>Due date</label><input type="date" name="due_date" value="${p.due_date || ''}"></div></div>
  <div class="acts"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save project</button></div></form>`);
}
function memberOpts(pid, sel) { return `<option value="">Unassigned</option>` + opts(S.members.filter(m => m.project_id === pid).map(m => [m.user_id, name(m.user_id)]), sel); }
async function taskModal(id, d = {}) {
  const t = id ? S.tasks.find(x => x.id === id) : null;
  if (id && !t) return toast('Task not found.', true);
  const pid = t?.project_id || d.pid || S.projects.find(p => canEdit(p.id))?.id;
  if (!pid) return toast('Create a project first.', true);
  const ed = canEdit(pid), dis = ed ? '' : 'disabled', x = t || { status: d.status || 'todo', priority: 'medium', due_date: d.due || '', labels: [] };
  S.openTask = id || null;
  modal(id ? 'Task details' : 'New task', `<form data-form="task" data-id="${id || ''}"><label>Project</label><select name="project_id" ${id ? 'disabled' : ''}>${opts(S.projects.filter(p => canEdit(p.id)).map(p => [p.id, p.name]).concat(id && !ed ? [[pid, proj(pid).name]] : []), pid)}</select>
  <label>Title</label><input name="title" value="${esc(x.title || '')}" required ${dis}><label>Description</label><textarea name="description" rows="3" ${dis}>${esc(x.description || '')}</textarea>
  <div class="two"><div><label>Assignee</label><select name="assignee_id" ${dis}>${memberOpts(pid, x.assignee_id)}</select></div><div><label>Status</label><select name="status" ${dis}>${opts(Object.entries(ST), x.status)}</select></div>
  <div><label>Priority</label><select name="priority" ${dis}>${opts(PR, x.priority)}</select></div><div><label>Due date</label><input type="date" name="due_date" value="${x.due_date || ''}" ${dis}></div></div>
  <label>Labels (comma separated)</label><input name="labels" value="${esc((x.labels || []).join(', '))}" ${dis}>
  <div class="acts">${id && (isAdmin(pid) || (ed && t.created_by === S.user.id)) ? '<button type="button" class="btn danger" data-act="delTask" data-id="' + id + '">Delete</button>' : ''}<button type="button" class="btn ghost" data-act="closeModal">Close</button>${ed ? '<button class="btn">Save task</button>' : ''}</div></form>
  ${id ? '<hr><h2>Comments</h2><div id="cms"></div><form data-form="comment" class="row" style="flex-wrap:nowrap;margin-top:10px"><input name="body" placeholder="Write a comment…" required style="flex:1"><button class="btn">Send</button></form><h2 style="margin-top:16px">Activity</h2><div id="acts"></div>' : ''}`, !!id);
  $('select[name=project_id]')?.addEventListener('change', e => { $('select[name=assignee_id]').innerHTML = memberOpts(e.target.value); });
  if (id) { await loadComments(id); }
}
async function loadComments(tid) {
  S.cm = await run(async () => ck(await sb.from('comments').select('*').eq('task_id', tid).order('created_at'))) || [];
  const box = $('#cms'); if (!box) return;
  const pid = S.tasks.find(t => t.id === tid)?.project_id;
  box.innerHTML = S.cm.map(c => `<div class="cm"><div class="row between"><span class="row">${av(c.user_id, 's')}<b>${esc(name(c.user_id))}</b><small>${when(c.created_at)}${c.edited_at ? ' · edited' : ''}</small></span>
  <span>${c.user_id === S.user.id ? `<button class="link" data-act="editCm" data-id="${c.id}">Edit</button> ` : ''}${c.user_id === S.user.id || isAdmin(pid) ? `<button class="link" data-act="delCm" data-id="${c.id}">Delete</button>` : ''}</span></div>
  ${S.editing === c.id ? `<form data-form="editcm" data-id="${c.id}" class="row" style="flex-wrap:nowrap"><input name="body" value="${esc(c.body)}" required style="flex:1"><button class="btn sm">Save</button></form>` : `<p style="margin:6px 0 0">${esc(c.body)}</p>`}</div>`).join('') || '<p class="sub">No comments yet.</p>';
  const a = $('#acts'); if (a) a.innerHTML = S.acts.filter(x => x.task_id === tid).map(x => `<p><small>${when(x.created_at)}</small> · ${esc(name(x.user_id))} ${esc(x.action)}</p>`).join('') || '<p class="sub">No activity yet.</p>';
}
function inviteModal(pid) {
  const mine = S.projects.filter(p => isAdmin(p.id));
  if (!mine.length) return toast('Create a project first, then invite people.', true);
  modal('Invite member', `<form data-form="invite"><label>Project</label><select name="project_id">${opts(mine.map(p => [p.id, p.name]), pid)}</select><label>Email</label><input name="email" type="email" required><label>Role</label><select name="role">${opts(ROLES, 'member')}</select><div class="acts"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Send invite</button></div></form>`);
}

/* ---------- search ---------- */
function search(q) {
  const box = $('#res'), s = q.trim().toLowerCase(); if (!s) return box.hidden = true;
  const has = x => (x || '').toLowerCase().includes(s);
  const ps = S.projects.filter(p => has(p.name)).slice(0, 5), ts = S.tasks.filter(t => has(t.title)).slice(0, 6), us = Object.values(S.profiles).filter(u => has(u.full_name) || has(u.email)).slice(0, 4);
  box.hidden = false;
  box.innerHTML = (ps.length ? '<b>Projects</b>' + ps.map(p => `<a href="#/project/${p.id}">▤ ${esc(p.name)}</a>`).join('') : '') + (ts.length ? '<b>Tasks</b>' + ts.map(t => `<a href="#/project/${t.project_id}?task=${t.id}">✔ ${esc(t.title)}</a>`).join('') : '') + (us.length ? '<b>People</b>' + us.map(u => `<a href="#/team" data-act="profile" data-id="${u.id}">${esc(u.full_name)}</a>`).join('') : '') || '<p>No results. Try another word.</p>';
}

/* ---------- actions ---------- */
const A = {
  closeModal, authMode: d => authView(d.m),
  forgot: async () => { const e = prompt('Enter your email to receive a reset link'); if (e) await run(async () => ck(await sb.auth.resetPasswordForEmail(e, { redirectTo: location.href.split('#')[0] })), 'Reset link sent. Check your email.'); },
  logout: () => sb.auth.signOut(),
  theme: async () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(t); await run(async () => ck(await sb.from('profiles').update({ theme: t }).eq('id', S.user.id))); S.me.theme = t; badges(); },
  wsMenu: (d, e) => pop(e.target.closest('button'), `<b style="padding:8px 12px;display:block">${esc(S.me.workspace_name)}</b><a href="#/projects">All projects (${S.projects.length})</a><a href="#/settings" data-stab-go="workspace">Workspace settings</a>`),
  createMenu: (d, e) => pop(e.target.closest('button'), `<button data-act="newProject">New project</button><button data-act="newTask">New task</button>`),
  avatarMenu: (d, e) => pop(e.target.closest('button'), `<a href="#/settings" data-stab-go="profile">Profile</a><a href="#/settings" data-stab-go="preferences">Settings</a><hr><button data-act="logout">Log out</button>`),
  newProject: () => projectModal(), editProject: d => projectModal(d.id),
  delProject: d => confirmBox('Delete this project and all its tasks? This cannot be undone.', async () => { ck(await sb.from('projects').delete().eq('id', d.id)); toast('Project deleted'); location.hash = '#/projects'; await load(); renderMain(); }),
  newTask: d => taskModal(null, { pid: d.pid, status: d.status }), openTask: d => taskModal(d.id),
  dayClick: d => taskModal(null, { due: d.d, pid: route().v === 'project' ? route().id : undefined }),
  delTask: d => confirmBox('Delete this task?', async () => { ck(await sb.from('tasks').delete().eq('id', d.id)); toast('Task deleted'); await load(); renderMain(); badges(); }),
  invite: d => inviteModal(d.pid),
  rmMember: d => confirmBox('Remove this member from the project?', async () => { ck(await sb.from('project_members').delete().eq('project_id', d.pid).eq('user_id', d.uid)); toast('Member removed'); await load(); renderMain(); }),
  delInvite: async d => { await run(async () => ck(await sb.from('invitations').delete().eq('id', d.id)), 'Invitation cancelled'); await run(load); renderMain(); },
  accept: async d => { await run(async () => ck(await sb.rpc('accept_invitation', { inv: d.id })), 'You joined the project'); await run(load); renderMain(); badges(); },
  profile: d => { const p = P(d.id); if (!p) return; modal('Member profile', `<div class="row">${av(d.id, 'l')}<div><h2>${esc(p.full_name)}</h2><p class="sub">${esc(p.job_title || 'Team member')}<br>${esc(p.email)}</p></div></div><p>${esc(p.bio || '')}</p><h2>Assigned tasks</h2>${S.tasks.filter(t => t.assignee_id === d.id).map(taskRow).join('') || '<p class="sub">No tasks assigned.</p>'}`); },
  editCm: async d => { S.editing = d.id; await loadComments(S.openTask); }, 
  delCm: d => confirmBox('Delete this comment?', async () => { ck(await sb.from('comments').delete().eq('id', d.id)); await loadComments(S.openTask); }),
  readOne: async d => { await run(async () => ck(await sb.from('notifications').update({ read: true }).eq('id', d.id))); await run(load); renderMain(); badges(); },
  readAll: async () => { await run(async () => ck(await sb.from('notifications').update({ read: true }).eq('read', false)), 'All notifications marked as read'); await run(load); renderMain(); badges(); },
  delNotif: d => confirmBox('Delete this notification?', async () => { ck(await sb.from('notifications').delete().eq('id', d.id)); await load(); renderMain(); badges(); }),
  openNotif: async d => { const n = S.notifs.find(x => x.id === d.id); await sb.from('notifications').update({ read: true }).eq('id', d.id); if (n?.link) location.hash = n.link; await run(load); badges(); },
  csv: () => { const rows = [['Project', 'Title', 'Status', 'Priority', 'Assignee', 'Due date', 'Created']].concat(rptTasks().map(t => [proj(t.project_id)?.name, t.title, ST[t.status], t.priority, t.assignee_id ? name(t.assignee_id) : '', t.due_date || '', iso(t.created_at)]));
    const b = new Blob([rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `teamflow-report-${today()}.csv`; a.click(); toast('Report exported'); },
};

const F = {
  login: async f => ck(await sb.auth.signInWithPassword({ email: f.email, password: f.password })),
  signup: async f => { const r = ck(await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } })); if (!r.session) toast('Check your email to confirm your account, then sign in.'); },
  project: async (f, id) => {
    const row = { name: f.name.trim(), description: f.description, status: f.status, due_date: f.due_date || null };
    if (id) ck(await sb.from('projects').update(row).eq('id', id)); else { const p = ck(await sb.from('projects').insert({ ...row, owner_id: S.user.id }).select().single()); id = p.id; }
    closeModal(); toast(id ? 'Project saved' : 'Project created'); await load(); location.hash = '#/project/' + id; renderMain();
  },
  task: async (f, id) => {
    const row = { title: f.title.trim(), description: f.description, status: f.status, priority: f.priority, assignee_id: f.assignee_id || null, due_date: f.due_date || null, labels: f.labels.split(',').map(x => x.trim()).filter(Boolean) };
    if (id) ck(await sb.from('tasks').update(row).eq('id', id)); else ck(await sb.from('tasks').insert({ ...row, project_id: f.project_id, created_by: S.user.id, position: Date.now() }));
    closeModal(); toast('Task saved'); await load(); renderMain(); badges();
  },
  comment: async f => { ck(await sb.from('comments').insert({ task_id: S.openTask, user_id: S.user.id, body: f.body.trim() })); await load(); await loadComments(S.openTask); $('form[data-form=comment] input').value = ''; },
  editcm: async (f, id) => { ck(await sb.from('comments').update({ body: f.body.trim(), edited_at: new Date().toISOString() }).eq('id', id)); S.editing = null; await loadComments(S.openTask); },
  invite: async f => {
    const email = f.email.trim().toLowerCase();
    if (API_URL) { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(API_URL + '/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ project_id: f.project_id, email, role: f.role }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); }
    else ck(await sb.from('invitations').insert({ project_id: f.project_id, email, role: f.role, invited_by: S.user.id, project_name: proj(f.project_id).name }));
    closeModal(); toast('Invitation sent'); await load(); renderMain();
  },
  profile: async f => { ck(await sb.from('profiles').update({ full_name: f.full_name.trim(), job_title: f.job_title, bio: f.bio }).eq('id', S.user.id)); await load(); renderMain(); badges(); },
  prefs: async f => { ck(await sb.from('profiles').update({ theme: f.theme, notif_prefs: { assigned: !!f.assigned, comments: !!f.comments } }).eq('id', S.user.id)); setTheme(f.theme); await load(); renderMain(); badges(); },
  pw: async f => { if (f.password !== f.confirm) throw new Error('Passwords do not match.'); ck(await sb.auth.updateUser({ password: f.password })); },
  ws: async f => { ck(await sb.from('profiles').update({ workspace_name: f.workspace_name.trim() }).eq('id', S.user.id)); await load(); badges(); },
};
const OK = { profile: 'Profile saved', prefs: 'Preferences saved', pw: 'Password changed', ws: 'Workspace saved', task: null, project: null, invite: null };

document.addEventListener('click', e => {
  if (!e.target.closest('.pop') && !e.target.closest('[data-act=wsMenu],[data-act=createMenu],[data-act=avatarMenu]')) $('.pop')?.remove();
  if (!e.target.closest('.search')) $('#res') && ($('#res').hidden = true);
  const sg = e.target.closest('[data-stab-go]'); if (sg) { S.stab = sg.dataset.stabGo; }
  const go = e.target.closest('[data-go]'); if (go) return (location.hash = go.dataset.go);
  const tab = e.target.closest('[data-tab]'); if (tab) { S.ptab = tab.dataset.tab; return renderMain(); }
  const st = e.target.closest('[data-stab]'); if (st) { S.stab = st.dataset.stab; return renderMain(); }
  const cb = e.target.closest('[data-cal]'); if (cb) {
    const k = cb.dataset.cal, c = S.cal, step = { month: [1, 0], week: [0, 7], day: [0, 1] }[c.mode];
    if (['month', 'week', 'day'].includes(k)) c.mode = k; else if (k === 'today') c.date = new Date();
    else { const d = new Date(c.date), s = k === 'next' ? 1 : -1; d.setMonth(d.getMonth() + step[0] * s, step[0] ? 1 : d.getDate() + step[1] * s); if (!step[0]) { d.setMonth(c.date.getMonth()); d.setDate(c.date.getDate() + step[1] * s); } c.date = d; }
    return renderMain();
  }
  const a = e.target.closest('[data-act]'); if (a && A[a.dataset.act]) { if (e.target.closest('.ev') && a.dataset.act === 'dayClick') return; if (a.tagName === 'A' || a.dataset.act !== 'profile') $('.pop')?.remove(); A[a.dataset.act](a.dataset, e); }
});
document.addEventListener('submit', async e => {
  const form = e.target.closest('form[data-form]'); if (!form) return; e.preventDefault();
  const fd = Object.fromEntries(new FormData(form)), btn = form.querySelector('button:not([type=button])'), k = form.dataset.form;
  if (btn) btn.disabled = true;
  if (k === 'login' || k === 'signup') { try { await F[k](fd); } catch (er) { toast(er.message, true); } }
  else await run(() => F[k](fd, form.dataset.id), OK[k]);
  if (btn) btn.disabled = false;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.f) { const [o, k] = t.dataset.f.split('.'); (S[o] ||= {})[k] = t.value; return renderMain(); }
  if (t.dataset.role) { const [p, u] = t.dataset.role.split('|'); await run(async () => ck(await sb.from('project_members').update({ role: t.value }).eq('project_id', p).eq('user_id', u)), 'Role updated'); await run(load); renderMain(); }
  if (t.id === 'avf' && t.files[0]) { const file = t.files[0]; if (file.size > 2e6) return toast('Image must be under 2 MB.', true);
    await run(async () => { const path = `${S.user.id}/avatar`; ck(await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })); const url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?t=' + Date.now(); ck(await sb.from('profiles').update({ avatar_url: url }).eq('id', S.user.id)); await load(); renderMain(); badges(); }, 'Avatar updated'); }
});
document.addEventListener('input', e => { if (e.target.id === 'q') search(e.target.value); else if (e.target.dataset.f && e.target.type !== 'date') { clearTimeout(S.ft); S.ft = setTimeout(() => { const [o, k] = e.target.dataset.f.split('.'); (S[o] ||= {})[k] = e.target.value; const pos = e.target.selectionStart, key = e.target.dataset.f; renderMain(); const n = document.querySelector(`[data-f="${key}"]`); n?.focus(); n?.setSelectionRange?.(pos, pos); }, 250); } });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#q')?.focus(); } if (e.key === 'Escape') { closeModal(); $('.pop')?.remove(); } if (e.key === 'Enter' && e.target.classList?.contains('tc')) e.target.click(); });
// drag & drop between kanban columns
let dragId;
document.addEventListener('dragstart', e => { const c = e.target.closest?.('.tc'); if (c) { dragId = c.dataset.id; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragend', e => e.target.closest?.('.tc')?.classList.remove('drag'));
document.addEventListener('dragover', e => { const c = e.target.closest?.('.col'); if (c && dragId) { e.preventDefault(); document.querySelectorAll('.col.over').forEach(x => x.classList.remove('over')); c.classList.add('over'); } });
document.addEventListener('drop', async e => {
  const c = e.target.closest?.('.col'); if (!c || !dragId) return; e.preventDefault();
  const t = S.tasks.find(x => x.id === dragId); dragId = null; if (!t || t.status === c.dataset.s || c.dataset.p !== t.project_id) return renderMain();
  const old = { status: t.status, position: t.position }; t.status = c.dataset.s; t.position = Date.now(); renderMain();
  try { ck(await sb.from('tasks').update({ status: t.status, position: t.position }).eq('id', t.id)); toast(`Moved to ${ST[t.status]}`); }
  catch (er) { Object.assign(t, old); renderMain(); toast(er.message, true); }
});

/* ---------- boot ---------- */
function setTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem('tf-neon-theme', t); }
setTheme(localStorage.getItem('tf-neon-theme') || 'dark');
let booted = false;
async function start(session) {
  if (!session) { S.user = null; booted = false; return authView(); }
  if (booted) return; booted = true; S.user = session.user;
  $('#app').innerHTML = '<div class="auth"><div class="card">Loading your workspace…</div></div>';
  try { await load(); } catch (e) { booted = false; $('#app').innerHTML = `<div class="auth"><div class="card"><h2>Could not load data</h2><p>${esc(e.message)}</p><p class="sub">Check config.js and that schema.sql was run.</p><button class="btn" onclick="location.reload()">Retry</button></div></div>`; return; }
  setTheme(localStorage.getItem('tf-neon-theme') || 'dark'); S.me.theme = document.documentElement.dataset.theme; shell(); renderMain(); subscribe();
}
sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_OUT') { sb.removeAllChannels(); location.hash = ''; } if (ev !== 'TOKEN_REFRESHED' && ev !== 'USER_UPDATED') start(session); });
sb.auth.getSession().then(({ data }) => start(data.session));
