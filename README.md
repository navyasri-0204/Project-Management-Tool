# TeamFlow – project management platform

Frontend (plain HTML/CSS/JS) + Node/Express server + Supabase (PostgreSQL, Auth, Realtime, Storage).
One command starts everything: the website **and** the API are served from `http://localhost:4000`.

```
teamflow/
├── .env.example            ← copy to .env and fill in (the ONLY file you edit)
├── package.json
├── server/index.js         ← Express server: serves the site + /api/invite + /api/health
├── database/schema.sql     ← all tables, security rules (RLS), triggers, realtime, storage
├── scripts/setup-db.js     ← `npm run db:setup`  creates the database for you
├── scripts/seed.js         ← `npm run db:seed`   optional demo users + project + tasks
├── scripts/check.js        ← `npm run check`     verifies the setup
└── public/                 ← index.html, app.js, styles.css (the app)
```

## Setup (about 10 minutes, one time)

### 1. Install Node.js
Download the LTS version from https://nodejs.org, install, then in VS Code open the `teamflow` folder
(File > Open Folder) and open a terminal (Terminal > New Terminal). Check: `node -v` shows v18 or higher.

### 2. Create a free Supabase project
1. Go to https://supabase.com > New project. Choose a name and a database password (save it).
2. Wait ~2 minutes until it finishes creating.
3. Open **Project Settings > API** and keep this page open: you need the **Project URL**, the **anon public** key and the **service_role** key.

### 3. Fill in `.env`
Copy `.env.example` to a new file named `.env` (same folder as `package.json`):
```
copy .env.example .env        (Windows PowerShell / cmd)
```
Open `.env` and paste: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
The service_role key is secret: it stays in `.env` and is only read by `server/index.js`. It is never sent to the browser.

### 4. Create the database tables (choose A or B)
**A (easiest, no extra settings):** Supabase > **SQL Editor** > New query > paste the whole content of `database/schema.sql` > **Run**.
Expected: "Success. No rows returned".

**B (automatic):** In Supabase click **Connect** > copy the **Session pooler** connection string, paste it in `.env` as `DATABASE_URL` (replace `[YOUR-PASSWORD]` with your database password), then:
```
npm install
npm run db:setup
```
Expected output: `✔ Database is ready: tables, Row Level Security, triggers, real-time and avatar storage created.`

The schema is safe to run again any time.

### 5. Install and start
```
npm install
npm start
```
Expected output:
```
✔ TeamFlow is running → http://localhost:4000
```
Open http://localhost:4000 (do **not** double-click `index.html`; it must be opened through the server).

### 6. Check the database link
Open http://localhost:4000/api/health → you should see `{"ok":true,"database":true}`.
(or in a second terminal: `npm run check`)

### 7. (Recommended) Turn off email confirmation while testing
Supabase > **Authentication > Sign In / Providers > Email** > switch off **Confirm email**. Otherwise new accounts must click a link in an email before signing in.

### 8. (Optional) Demo data
```
npm run db:seed
```
Sign in with `demo.owner@teamflow.test` / `Password123!` (also `demo.member@…` and `demo.viewer@…`). Use two browser profiles to see real-time updates, role limits and notifications between users.

## How to test the main features
1. Sign up > create a project > add tasks > drag a card to another column.
2. Open a task > add, edit and delete a comment > check the activity list.
3. Team / project Members tab > invite `demo.member@teamflow.test` (or another account you signed up) > sign in as them > Accept the invitation on the Projects page.
4. Assign a task to them > they get a notification instantly (bell turns red).
5. Calendar: switch Month/Week/Day, click a date to create a task. Reports: change filters, click Export CSV. Settings: change name, avatar, theme, password.

See `CHECKLIST.md` for the full control-by-control list.

## Common errors and fixes
| Message | Fix |
|---|---|
| `Missing or unfilled values in .env` | You skipped step 3, or the file is named `.env.txt`. It must be exactly `.env`. |
| Page is blank / `Failed to load module script` | You opened `index.html` directly. Use http://localhost:4000 after `npm start`. |
| `Could not load data` on the website | Tables not created: do step 4. Then refresh. |
| `/api/health` says "Tables are missing" | Same: run `database/schema.sql`. |
| `/api/health` says "service-role key looks wrong" | Re-copy the **service_role** key (not the anon key). |
| `Invalid login credentials` | Wrong password, or email not confirmed (step 7). |
| `email rate limit exceeded` | Supabase limits emails per hour. Turn off Confirm email (step 7) or use the seed users. |
| `db:setup` fails with `ENOTFOUND` or timeout | Use the **Session pooler** string, not "Direct connection" (IPv4 networks). |
| `db:setup` says `password authentication failed` | Wrong database password, or special characters in it: reset it in Project Settings > Database. |
| `EADDRINUSE` port 4000 | Change `PORT=4001` in `.env`, restart. |
| Invited person gets no email | Normal with Supabase's built-in email limits. They sign up with that same email and the invitation appears under Projects. |

## Security notes
* Every table has Row Level Security; the browser only ever holds the public anon key.
* Viewers can read and comment but not edit; members edit tasks; admins/owners manage members; only owners delete projects.
* Users can edit only their own comments; owners/admins can delete any comment; notifications are visible only to their recipient and cannot be forged from the browser.
* Column-level permissions stop users changing fields such as `owner_id`, `created_by` or their profile `email`.
* The secret service-role key exists only in `.env` and `server/index.js`. `.env` is in `.gitignore`: never commit it.
