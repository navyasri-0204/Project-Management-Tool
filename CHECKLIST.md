# TeamFlow functionality checklist

Legend: **DB** = verified by running the real SQL/RLS against PostgreSQL in my test environment ·
**SRV** = verified by calling the running server · **CODE** = wired to Supabase in `public/app.js`, reviewed in code, syntax-checked.
**Please click-test the CODE items in your browser (tick the last column).** I could not open a browser in my environment, so UI clicks were not run by me.

| # | Control | Backed by | Verified | You tested |
|---|---|---|---|---|
| 1 | Logo → dashboard; Overview / My Tasks / Projects / Calendar / Team / Reports / Notifications / Settings links; active item highlighted | router | CODE | ☐ |
| 1 | Workspace switcher menu (workspace name, projects, workspace settings) | profiles | CODE | ☐ |
| 1 | Profile block (bottom-left) opens profile menu; Logout signs out | Supabase Auth | CODE | ☐ |
| 2 | Search (projects, tasks, people) and Ctrl+K quick navigation | loaded data | CODE | ☐ |
| 2 | Create New menu, theme toggle (saved to profile), bell + unread count, avatar menu | profiles, notifications | CODE | ☐ |
| 3 | Dashboard stat cards open filtered views; project cards; real progress chart; My Tasks; View All; deadlines; recent activity links | tasks, projects, activity | CODE | ☐ |
| 4 | New / Edit / Delete (confirm) project; validation; search; filters status/owner/date | projects | DB (permissions) + CODE | ☐ |
| 4 | Add member (invite), change role, remove / leave | project_members, invitations | DB + SRV + CODE | ☐ |
| 5 | Add / edit / delete (confirm) task; assignee, priority, due date, status, labels; search; filters; drag & drop between columns | tasks | DB + CODE | ☐ |
| 6 | Task details; add / edit / delete own comment; timestamps; per-task activity history | comments, activity | DB + CODE | ☐ |
| 7 | Invite by email; accept invitation; view profile + assigned tasks; roles; remove member | invitations, RPC accept_invitation | DB + SRV + CODE | ☐ |
| 8 | Calendar prev / next / today; month / week / day; click date to create task; click task; priority colours | tasks | CODE | ☐ |
| 9 | Notifications: open, mark read, mark all read, delete, unread count, live updates | notifications + Realtime | DB (recipient-only) + CODE | ☐ |
| 10 | Reports: date / project / status filters, completion %, team productivity, overdue, CSV export | tasks | CODE | ☐ |
| 11 | Profile (name, title, bio, avatar upload), password change, theme, notification preferences, workspace name | profiles, Storage, Auth | DB (column limits) + CODE | ☐ |
| 12 | Delete actions ask confirmation; save success/error toasts; empty states with actions; readable API errors | UI | CODE | ☐ |
| 13 | Outsiders cannot read or write projects/tasks/members | RLS | **DB** ✔ | – |
| 13 | Viewers cannot create/edit tasks; members cannot manage members or edit/delete the project | RLS | **DB** ✔ | – |
| 13 | Only the author edits a comment; author or admin deletes | RLS | **DB** ✔ | – |
| 13 | Notifications visible only to recipient; cannot be forged by clients | RLS | **DB** ✔ | – |
| 13 | Cannot change `created_by`, `owner_id`, comment author, or profile email | column grants | **DB** ✔ | – |
| 13 | Assignee must be a project member | trigger | **DB** ✔ | – |
| 13 | Service-role key not in browser files or `/config.js`; `.env` not served | server | **SRV** ✔ | – |
| 13 | `schema.sql` can be run repeatedly without errors | SQL | **DB** ✔ | – |

## Bugs found in your uploaded version and fixed
1. **Comments could not be posted**: opening a task reset the "open task" id, so every comment had no task. Fixed.
2. **Deleting a comment closed the task window**: the confirm dialog replaced it. It now opens on top.
3. **Closing a task opened from a notification link re-opened it** on the next refresh (`?task=` stayed in the URL). Fixed.
4. **"View profile" from search closed itself** because the link also navigated. Fixed.
5. Task activity showed only the latest 30 workspace events; it now loads that task's own history.
6. Invitations sent through the server had no project name; the server now stores it, blocks duplicates and existing members, and notifies existing users.
7. Real-time did not include projects/invitations; added.
8. Database re-run failed on a second run; schema is now repeatable. Added indexes and column-level update limits.
9. Config required hand-editing `config.js`; it is now generated from `.env`, and the server also serves the website (needed because browsers block ES modules from `file://`).

## Not verified / known limits
* Real Supabase Auth, Realtime and Storage were not exercised (I tested the SQL logic on plain PostgreSQL with stand-ins for Supabase's auth functions).
* Invitation emails depend on Supabase's email settings; invitations still work without email once the person signs up.
* Forgot-password sends Supabase's reset email; after clicking it, change the password in Settings > Account.
