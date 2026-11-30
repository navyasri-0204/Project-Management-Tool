-- TeamFlow schema + Row Level Security. Run in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table profiles(
  id uuid primary key references auth.users on delete cascade,
  full_name text, email text, avatar_url text, bio text, job_title text,
  workspace_name text default 'My Workspace', theme text default 'light',
  notif_prefs jsonb default '{"assigned":true,"comments":true}',
  created_at timestamptz default now());
create table projects(
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name))>0), description text,
  status text not null default 'active' check (status in ('active','on_hold','completed')),
  owner_id uuid not null references profiles, due_date date, created_at timestamptz default now());
create table project_members(
  project_id uuid references projects on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  primary key(project_id,user_id));
create table tasks(
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  title text not null check (length(trim(title))>0), description text,
  status text not null default 'todo' check (status in ('todo','in_progress','in_review','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  assignee_id uuid references profiles on delete set null, due_date date,
  labels text[] default '{}', position double precision default 0,
  created_by uuid references profiles, created_at timestamptz default now(), updated_at timestamptz default now());
create table comments(
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  user_id uuid not null references profiles, body text not null check (length(trim(body))>0),
  created_at timestamptz default now(), edited_at timestamptz);
create table notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  type text, message text, link text, read boolean default false, created_at timestamptz default now());
create table activity(
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects on delete cascade, task_id uuid,
  user_id uuid references profiles, action text, created_at timestamptz default now());
create table invitations(
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  project_name text, email text not null, role text not null default 'member' check (role in ('admin','member','viewer')),
  invited_by uuid references profiles, accepted boolean default false, created_at timestamptz default now());

-- helpers (security definer avoids RLS recursion)
create function role_of(pid uuid) returns text language sql stable security definer set search_path=public as
$$ select role from project_members where project_id=pid and user_id=auth.uid() $$;
create function is_member(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select role_of(pid) is not null $$;
create function can_edit(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select coalesce(role_of(pid) in ('owner','admin','member'),false) $$;
create function is_admin(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select coalesce(role_of(pid) in ('owner','admin'),false) $$;
create function task_project(tid uuid) returns uuid language sql stable security definer set search_path=public as $$ select project_id from tasks where id=tid $$;
create function shares_project(uid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from project_members a join project_members b on a.project_id=b.project_id where a.user_id=auth.uid() and b.user_id=uid) $$;

-- triggers
create function on_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,email,full_name) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1))); return new; end $$;
create trigger t_new_user after insert on auth.users for each row execute function on_new_user();

create function on_new_project() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into project_members values(new.id,new.owner_id,'owner');
 insert into activity(project_id,user_id,action) values(new.id,new.owner_id,'created project "'||new.name||'"'); return new; end $$;
create trigger t_new_project after insert on projects for each row execute function on_new_project();

create function on_task_before() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.assignee_id is not null and not exists(select 1 from project_members where project_id=new.project_id and user_id=new.assignee_id)
   then raise exception 'Assignee must be a project member'; end if;
 new.updated_at:=now(); return new; end $$;
create trigger t_task_before before insert or update on tasks for each row execute function on_task_before();

create function on_task_after() returns trigger language plpgsql security definer set search_path=public as $$
declare actor uuid:=auth.uid(); prefs jsonb;
begin
 if tg_op='INSERT' then insert into activity(project_id,task_id,user_id,action) values(new.project_id,new.id,actor,'created task "'||new.title||'"');
 elsif new.status<>old.status then insert into activity(project_id,task_id,user_id,action) values(new.project_id,new.id,actor,'moved "'||new.title||'" to '||replace(new.status,'_',' ')); end if;
 if new.assignee_id is not null and new.assignee_id is distinct from actor and (tg_op='INSERT' or new.assignee_id is distinct from old.assignee_id) then
   select notif_prefs into prefs from profiles where id=new.assignee_id;
   if coalesce((prefs->>'assigned')::boolean,true) then
     insert into notifications(user_id,type,message,link) values(new.assignee_id,'assigned','You were assigned "'||new.title||'"','#/project/'||new.project_id||'?task='||new.id); end if; end if;
 return new; end $$;
create trigger t_task_after after insert or update on tasks for each row execute function on_task_after();

create function on_comment() returns trigger language plpgsql security definer set search_path=public as $$
declare t tasks; u uuid; prefs jsonb;
begin select * into t from tasks where id=new.task_id;
 insert into activity(project_id,task_id,user_id,action) values(t.project_id,t.id,new.user_id,'commented on "'||t.title||'"');
 for u in select distinct x from unnest(array[t.assignee_id,t.created_by]) x where x is not null and x<>new.user_id loop
   select notif_prefs into prefs from profiles where id=u;
   if coalesce((prefs->>'comments')::boolean,true) then
     insert into notifications(user_id,type,message,link) values(u,'comment','New comment on "'||t.title||'"','#/project/'||t.project_id||'?task='||t.id); end if;
 end loop; return new; end $$;
create trigger t_comment after insert on comments for each row execute function on_comment();

create function accept_invitation(inv uuid) returns void language plpgsql security definer set search_path=public as $$
declare i invitations;
begin select * into i from invitations where id=inv and not accepted and lower(email)=lower(auth.jwt()->>'email');
 if not found then raise exception 'Invitation not found'; end if;
 insert into project_members values(i.project_id,auth.uid(),i.role) on conflict do nothing;
 update invitations set accepted=true where id=inv; end $$;

-- Row Level Security
alter table profiles enable row level security; alter table projects enable row level security;
alter table project_members enable row level security; alter table tasks enable row level security;
alter table comments enable row level security; alter table notifications enable row level security;
alter table activity enable row level security; alter table invitations enable row level security;

create policy p_sel on profiles for select using (id=auth.uid() or shares_project(id));
create policy p_upd on profiles for update using (id=auth.uid()) with check (id=auth.uid());

create policy pr_sel on projects for select using (is_member(id) or owner_id=auth.uid());
create policy pr_ins on projects for insert with check (owner_id=auth.uid());
create policy pr_upd on projects for update using (is_admin(id));
create policy pr_del on projects for delete using (role_of(id)='owner');

create policy m_sel on project_members for select using (is_member(project_id));
create policy m_ins on project_members for insert with check (is_admin(project_id) and role<>'owner');
create policy m_upd on project_members for update using (is_admin(project_id) and role<>'owner') with check (role<>'owner');
create policy m_del on project_members for delete using (role<>'owner' and (is_admin(project_id) or user_id=auth.uid()));

create policy t_sel on tasks for select using (is_member(project_id));
create policy t_ins on tasks for insert with check (can_edit(project_id) and created_by=auth.uid());
create policy t_upd on tasks for update using (can_edit(project_id)) with check (can_edit(project_id));
create policy t_del on tasks for delete using (is_admin(project_id) or (can_edit(project_id) and created_by=auth.uid()));

create policy c_sel on comments for select using (is_member(task_project(task_id)));
create policy c_ins on comments for insert with check (user_id=auth.uid() and is_member(task_project(task_id)));
create policy c_upd on comments for update using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy c_del on comments for delete using (user_id=auth.uid() or is_admin(task_project(task_id)));

create policy n_sel on notifications for select using (user_id=auth.uid());
create policy n_upd on notifications for update using (user_id=auth.uid());
create policy n_del on notifications for delete using (user_id=auth.uid());

create policy a_sel on activity for select using (is_member(project_id));

create policy i_sel on invitations for select using (is_admin(project_id) or lower(email)=lower(auth.jwt()->>'email'));
create policy i_ins on invitations for insert with check (is_admin(project_id) and invited_by=auth.uid());
create policy i_del on invitations for delete using (is_admin(project_id));

-- real-time (WebSockets)
alter publication supabase_realtime add table tasks, comments, notifications, project_members, activity;

-- avatars storage
insert into storage.buckets(id,name,public) values('avatars','avatars',true) on conflict do nothing;
create policy av_sel on storage.objects for select using (bucket_id='avatars');
create policy av_ins on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy av_upd on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
