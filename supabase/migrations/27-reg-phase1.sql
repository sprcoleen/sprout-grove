-- supabase/migrations/27-reg-phase1.sql
-- Grove v2 (Grove | Team-Built Apps), Phase 1: the register.
-- Run by hand in Supabase Dashboard → SQL Editor. RUN ON PRODUCTION 2026-12-14 (see MD/PRD-v2/BUILD-PLAN.md).
--
-- SAFE FOR GROVE V1. This file only ADDS objects whose names start with "reg_":
--   * it creates new tables, functions, triggers, policies and one sequence;
--   * it does not alter, drop or write to any v1 table (profiles, projects, wishes, ...);
--   * it only READS profiles.is_admin, so today's Grove admins are Admins in v2 from day one;
--   * it does not replace any existing function (is_admin() and the rest are untouched).
-- It runs in one transaction: if any statement fails, nothing is created.
-- It can be run twice. To remove everything it made: supabase/tools/27-reg-phase1-rollback.sql
--
-- People are identified by their sign-in email (lower case), the same Google sign-in v1 uses.
-- A role can be given to someone before they have ever signed in.

begin;

-- ─────────────────────────────────────────────────────────────── tables ──

create table if not exists reg_teams (
  code        text primary key check (code ~ '^[A-Z]{2,5}$'),
  name        text not null,
  next_num    integer not null default 1,          -- next team ID number; never goes down, never reissued
  disabled    boolean not null default false,      -- disabled: not offered for new or moved apps; its apps are frozen
  created_at  timestamptz not null default now(),
  created_by  text
);

-- One row per person an Admin has acted on. Someone with no row is an ordinary, active user.
create table if not exists reg_users (
  email        text primary key check (email = lower(email)),
  name         text,
  disabled     boolean not null default false,     -- disabled: cannot read or write anything in v2
  disabled_by  text,
  disabled_at  timestamptz,
  created_at   timestamptz not null default now(),
  created_by   text
);

-- One row per person per role per team: a person can hold several roles and lead several teams.
create table if not exists reg_roles (
  id          bigint generated always as identity primary key,
  email       text not null check (email = lower(email)),
  role        text not null check (role in ('secops', 'team_lead', 'admin')),
  team        text references reg_teams(code),
  created_at  timestamptz not null default now(),
  created_by  text,
  check ((role = 'team_lead') = (team is not null))
);
create unique index if not exists reg_roles_one_each on reg_roles (email, role, coalesce(team, ''));

create sequence if not exists reg_app_gid_seq;

create table if not exists reg_apps (
  gid           text primary key,                  -- Grove ID, GRV-0001. Permanent. Set by the database.
  team_id       text not null unique,              -- CSM-03. Changes when the app moves teams. Set by the database.
  team          text not null references reg_teams(code),
  former_ids    text[] not null default '{}',      -- team IDs this app had before it moved
  name          text not null check (length(trim(name)) > 0),
  purpose       text not null default '',
  owner_name    text not null default '',
  owner_email   text not null default '',
  backup        text not null default '',          -- backup person's email
  in_use        text not null default '',
  used_by       text not null default '',
  runs          text not null default '',
  link          text not null default '',
  backend       text not null default '',
  data          text not null default '',
  ai            text not null default '',
  connects      text not null default '',
  priority      text not null default 'High'
                check (priority in ('Critical', 'High', 'Standard', 'Retire / confirm')),
  review        text not null default 'Not started'
                check (review in ('Not started', 'In review', 'Approved', 'Approved + fix-by', 'Fixes required', 'Retired')),
  link_check    text not null default 'Not checked'
                check (link_check in ('Not checked', 'Login required', 'Exposed', 'Not reachable')),
  secops_notes  text not null default '',
  ported_on     date,                              -- the day the app came over from Grove Lite; null if registered in Grove
  created_by    text,
  created_at    timestamptz not null default now(),
  updated_by    text,
  updated_at    timestamptz not null default now()
);
create index if not exists reg_apps_team on reg_apps (team);
create index if not exists reg_apps_owner on reg_apps (lower(owner_email));

create table if not exists reg_cycles (
  id           bigint generated always as identity primary key,
  name         text not null,
  update_by    date not null,
  review_from  date not null,
  review_to    date not null,
  publish      date not null,
  created_at   timestamptz not null default now(),
  created_by   text
);

-- One row of app-wide settings.
create table if not exists reg_settings (
  id          boolean primary key default true check (id),
  report_ids  text not null default 'grove' check (report_ids in ('grove', 'team', 'both')),
  updated_by  text,
  updated_at  timestamptz not null default now()
);
insert into reg_settings (id) values (true) on conflict (id) do nothing;

-- The change record. Written only by the triggers below; nobody can insert, edit or delete a row.
create table if not exists reg_activity (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        text,                               -- sign-in email, or 'system' for the SQL editor / server
  actor_roles  text,
  tbl          text not null,
  row_key      text,                               -- Grove ID, team code, email ...
  event        text not null,                      -- insert | update | delete
  field        text,
  old_value    text,
  new_value    text
);
create index if not exists reg_activity_row on reg_activity (tbl, row_key, at desc);

-- ──────────────────────────────────────────────────── who is asking ──

-- The signed-in person's email, lower case. Null when nobody is signed in.
create or replace function reg_email() returns text
language sql stable as $$
  select lower(nullif(auth.jwt() ->> 'email', ''))
$$;

-- True in the SQL editor and for the server's service key. Never true for a browser session.
-- session_user is used because it does not change inside a security-definer function.
create or replace function reg_trusted() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') = 'service_role'
      or (auth.uid() is null and session_user in ('postgres', 'supabase_admin'))
$$;

-- A Sprout account that has not been disabled.
create or replace function reg_active() returns boolean
language sql stable security definer set search_path = public as $$
  select reg_email() is not null
     and split_part(reg_email(), '@', 2) in ('sprout.ph', 'sproutsolutions.io')
     and not exists (select 1 from reg_users u where u.email = reg_email() and u.disabled)
$$;

create or replace function reg_has_role(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select reg_active() and exists (select 1 from reg_roles x where x.email = reg_email() and x.role = r)
$$;

-- Admin in v2 = an 'admin' row in reg_roles, or an existing Grove v1 admin (profiles.is_admin, read only).
create or replace function reg_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select reg_active() and (
    exists (select 1 from reg_roles x where x.email = reg_email() and x.role = 'admin')
    or coalesce((select p.is_admin from profiles p where p.id = auth.uid()), false)
  )
$$;

create or replace function reg_leads(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select reg_active() and exists (
    select 1 from reg_roles x where x.email = reg_email() and x.role = 'team_lead' and x.team = t)
$$;

create or replace function reg_my_roles() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(concat_ws(' + ',
    case when reg_is_admin() then 'Admin' end,
    case when reg_has_role('secops') then 'SecOps' end,
    case when reg_has_role('team_lead') then 'Team lead' end), ''), 'Owner')
$$;

-- ──────────────────────────────────────────────── rules, as triggers ──

-- Takes the next team ID for a team, e.g. 'CSM-07'. Fails if the team is missing or disabled.
create or replace function reg_next_team_id(t text) returns text
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform set_config('reg.internal', '1', true);
  update reg_teams set next_num = next_num + 1 where code = t and not disabled returning next_num - 1 into n;
  perform set_config('reg.internal', '', true);
  if n is null then raise exception 'Team % does not exist or is disabled', t using errcode = '42501'; end if;
  return t || '-' || lpad(n::text, 2, '0');
end $$;

create or replace function reg_apps_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if reg_trusted() then
    -- Imports and the SQL editor may supply the IDs (Grove Lite's team IDs are kept as they are).
    if new.gid is null then new.gid := 'GRV-' || lpad(nextval('reg_app_gid_seq')::text, 4, '0'); end if;
    if new.team_id is null then new.team_id := reg_next_team_id(new.team); end if;
    new.created_by := coalesce(new.created_by, 'system');
    new.updated_by := coalesce(new.updated_by, new.created_by);
    return new;
  end if;
  if not reg_active() then raise exception 'Not allowed' using errcode = '42501'; end if;
  new.gid        := 'GRV-' || lpad(nextval('reg_app_gid_seq')::text, 4, '0');
  new.team_id    := reg_next_team_id(new.team);
  new.former_ids := '{}';
  new.ported_on  := null;
  new.owner_email := lower(trim(new.owner_email));
  new.backup      := lower(trim(new.backup));
  if not reg_has_role('secops') then           -- the review fields are SecOps's
    new.review := 'Not started'; new.link_check := 'Not checked'; new.secops_notes := '';
  end if;
  new.created_by := reg_email(); new.created_at := now();
  new.updated_by := reg_email(); new.updated_at := now();
  return new;
end $$;

create or replace function reg_apps_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me       text := reg_email();
  secops   boolean;
  manages  boolean;
begin
  if reg_trusted() then
    new.updated_at := now(); new.updated_by := coalesce(new.updated_by, 'system');
    return new;
  end if;
  if not reg_active() then raise exception 'Not allowed' using errcode = '42501'; end if;

  -- Frozen: an app in a disabled team is read-only for everyone.
  if exists (select 1 from reg_teams t where t.code = old.team and t.disabled) then
    raise exception '% is frozen because team % is disabled', old.team_id, old.team using errcode = '42501';
  end if;

  -- Set by the database only.
  new.gid := old.gid; new.created_by := old.created_by; new.created_at := old.created_at;
  new.ported_on := old.ported_on; new.former_ids := old.former_ids; new.team_id := old.team_id;

  secops  := reg_has_role('secops');
  manages := lower(old.owner_email) = me or lower(old.backup) = me or reg_leads(old.team);

  -- Anyone at Sprout may correct the name, the team, the owner's email and what it does.
  if not (manages or secops or reg_is_admin()) then
    if (new.owner_name, new.backup, new.in_use, new.used_by, new.runs, new.link, new.backend, new.data, new.ai, new.connects)
       is distinct from
       (old.owner_name, old.backup, old.in_use, old.used_by, old.runs, old.link, old.backend, old.data, old.ai, old.connects) then
      raise exception 'Only the owner, the backup, their team lead, SecOps or an Admin can change these details' using errcode = '42501';
    end if;
  end if;
  if not secops then
    if (new.priority, new.review, new.link_check, new.secops_notes)
       is distinct from (old.priority, old.review, old.link_check, old.secops_notes) then
      raise exception 'Only SecOps can change priority, review status, link check and SecOps notes' using errcode = '42501';
    end if;
  end if;

  -- A team move gives the app a new team ID and remembers the old one. The Grove ID stays.
  if new.team is distinct from old.team then
    new.team_id    := reg_next_team_id(new.team);
    new.former_ids := old.former_ids || old.team_id;
  end if;

  new.owner_email := lower(trim(new.owner_email));
  new.backup      := lower(trim(new.backup));
  new.updated_by := me; new.updated_at := now();
  return new;
end $$;

-- Team code and counter are not editable from the browser; only reg_next_team_id() moves the counter.
create or replace function reg_teams_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if reg_trusted() or coalesce(current_setting('reg.internal', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.next_num := 1; new.created_by := reg_email(); new.created_at := now();
  else
    new.code := old.code; new.next_num := old.next_num;
    new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  return new;
end $$;

-- An Admin cannot disable themselves or change their own roles, so the last Admin cannot lock themselves out.
create or replace function reg_users_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if reg_trusted() then return new; end if;
  if new.email = reg_email() then raise exception 'You cannot disable yourself' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then new.created_by := reg_email(); new.created_at := now(); end if;
  if new.disabled and (tg_op = 'INSERT' or not old.disabled) then
    new.disabled_by := reg_email(); new.disabled_at := now();
  elsif not new.disabled then
    new.disabled_by := null; new.disabled_at := null;
  end if;
  return new;
end $$;

create or replace function reg_roles_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if not reg_trusted() and old.email = reg_email() then
      raise exception 'You cannot change your own roles' using errcode = '42501';
    end if;
    return old;
  end if;
  if reg_trusted() then return new; end if;
  if new.email = reg_email() then raise exception 'You cannot change your own roles' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    new.created_by := reg_email(); new.created_at := now();
    if new.team is not null and exists (select 1 from reg_teams t where t.code = new.team and t.disabled) then
      raise exception 'Team % is disabled', new.team using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function reg_stamp_updated() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(reg_email(), 'system');
  return new;
end $$;

-- Writes the change record: one row per field that changed, with who, when, old value and new value.
create or replace function reg_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o     jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n     jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r     jsonb := coalesce(n, o);
  who   text  := coalesce(reg_email(), 'system');
  rl    text  := case when reg_email() is null then 'system' else reg_my_roles() end;
  rk    text  := coalesce(r ->> 'gid', r ->> 'code', r ->> 'email', r ->> 'id');
  k     text;
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('updated_at', 'updated_by', 'next_num') and (o -> k) is distinct from (n -> k) then
        insert into reg_activity (actor, actor_roles, tbl, row_key, event, field, old_value, new_value)
        values (who, rl, tg_table_name, rk, 'update', k, o ->> k, n ->> k);
      end if;
    end loop;
  else
    insert into reg_activity (actor, actor_roles, tbl, row_key, event, old_value, new_value)
    values (who, rl, tg_table_name, rk, lower(tg_op), o::text, n::text);
  end if;
  return null;
end $$;

drop trigger if exists reg_apps_bi on reg_apps;
create trigger reg_apps_bi before insert on reg_apps for each row execute function reg_apps_before_insert();
drop trigger if exists reg_apps_bu on reg_apps;
create trigger reg_apps_bu before update on reg_apps for each row execute function reg_apps_before_update();
drop trigger if exists reg_teams_bw on reg_teams;
create trigger reg_teams_bw before insert or update on reg_teams for each row execute function reg_teams_before_write();
drop trigger if exists reg_users_bw on reg_users;
create trigger reg_users_bw before insert or update on reg_users for each row execute function reg_users_before_write();
drop trigger if exists reg_roles_bw on reg_roles;
create trigger reg_roles_bw before insert or update or delete on reg_roles for each row execute function reg_roles_before_write();
drop trigger if exists reg_settings_bu on reg_settings;
create trigger reg_settings_bu before update on reg_settings for each row execute function reg_stamp_updated();

drop trigger if exists reg_apps_log on reg_apps;
create trigger reg_apps_log after insert or update or delete on reg_apps for each row execute function reg_log();
drop trigger if exists reg_teams_log on reg_teams;
create trigger reg_teams_log after insert or update or delete on reg_teams for each row execute function reg_log();
drop trigger if exists reg_users_log on reg_users;
create trigger reg_users_log after insert or update or delete on reg_users for each row execute function reg_log();
drop trigger if exists reg_roles_log on reg_roles;
create trigger reg_roles_log after insert or update or delete on reg_roles for each row execute function reg_log();
drop trigger if exists reg_cycles_log on reg_cycles;
create trigger reg_cycles_log after insert or update or delete on reg_cycles for each row execute function reg_log();
drop trigger if exists reg_settings_log on reg_settings;
create trigger reg_settings_log after insert or update or delete on reg_settings for each row execute function reg_log();

-- ─────────────────────────────────────────────── row level security ──
-- Reading: any active Sprout account. A disabled person reads nothing.
-- Nothing is ever deleted from the browser: there is no delete policy on apps, teams or users.

alter table reg_teams    enable row level security;
alter table reg_users    enable row level security;
alter table reg_roles    enable row level security;
alter table reg_apps     enable row level security;
alter table reg_cycles   enable row level security;
alter table reg_settings enable row level security;
alter table reg_activity enable row level security;

drop policy if exists reg_teams_read  on reg_teams;
create policy reg_teams_read  on reg_teams for select using (reg_active());
drop policy if exists reg_teams_add   on reg_teams;
create policy reg_teams_add   on reg_teams for insert with check (reg_is_admin());
drop policy if exists reg_teams_edit  on reg_teams;
create policy reg_teams_edit  on reg_teams for update using (reg_is_admin()) with check (reg_is_admin());

drop policy if exists reg_users_read  on reg_users;
create policy reg_users_read  on reg_users for select using (reg_active());
drop policy if exists reg_users_add   on reg_users;
create policy reg_users_add   on reg_users for insert with check (reg_is_admin());
drop policy if exists reg_users_edit  on reg_users;
create policy reg_users_edit  on reg_users for update using (reg_is_admin()) with check (reg_is_admin());

-- Roles are rows, so removing a role is a delete; the person's reg_users row and history stay.
drop policy if exists reg_roles_read  on reg_roles;
create policy reg_roles_read  on reg_roles for select using (reg_active());
drop policy if exists reg_roles_add   on reg_roles;
create policy reg_roles_add   on reg_roles for insert with check (reg_is_admin());
drop policy if exists reg_roles_drop  on reg_roles;
create policy reg_roles_drop  on reg_roles for delete using (reg_is_admin());

-- Apps: who may change which column is decided in reg_apps_before_update().
drop policy if exists reg_apps_read   on reg_apps;
create policy reg_apps_read   on reg_apps for select using (reg_active());
drop policy if exists reg_apps_add    on reg_apps;
create policy reg_apps_add    on reg_apps for insert with check (reg_active());
drop policy if exists reg_apps_edit   on reg_apps;
create policy reg_apps_edit   on reg_apps for update using (reg_active()) with check (reg_active());

drop policy if exists reg_cycles_read on reg_cycles;
create policy reg_cycles_read on reg_cycles for select using (reg_active());
drop policy if exists reg_cycles_add  on reg_cycles;
create policy reg_cycles_add  on reg_cycles for insert with check (reg_is_admin() or reg_has_role('secops'));
drop policy if exists reg_cycles_edit on reg_cycles;
create policy reg_cycles_edit on reg_cycles for update
  using (reg_is_admin() or reg_has_role('secops')) with check (reg_is_admin() or reg_has_role('secops'));

drop policy if exists reg_settings_read on reg_settings;
create policy reg_settings_read on reg_settings for select using (reg_active());
drop policy if exists reg_settings_edit on reg_settings;
create policy reg_settings_edit on reg_settings for update using (reg_is_admin()) with check (reg_is_admin());

-- The change record: readable, never writable from the browser (the triggers write it).
drop policy if exists reg_activity_read on reg_activity;
create policy reg_activity_read on reg_activity for select using (reg_active());

-- People who are not signed in get nothing at all.
revoke all on reg_teams, reg_users, reg_roles, reg_apps, reg_cycles, reg_settings, reg_activity from anon;

commit;

-- After running, this should list exactly the seven reg_ tables, each with row security on:
--   select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename like 'reg\_%' order by 1;
