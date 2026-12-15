-- 30 — System admin
--
-- A fourth role. It carries everything Admin carries, plus the "view as"
-- switcher in the app, and only a System admin may give it or take it away.
--
-- Run this by hand in the Supabase SQL editor, like every other migration
-- here — the anon key cannot run DDL. It runs in one transaction and can be
-- run twice.
--
-- Note on the last section: nobody can be given this role through the app
-- until a System admin exists to give it, so the first one is made here.

begin;

-- ───────────────────────────────────────────── let the role exist ──
-- The check was written inline in migration 27, so its name is whatever
-- Postgres chose. Drop whichever check constraint on reg_roles lists the
-- roles, rather than guessing the name and silently leaving the old one in
-- place to keep rejecting 'system_admin'.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'reg_roles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%secops%'
  loop
    execute format('alter table reg_roles drop constraint %I', c);
  end loop;
end $$;

alter table reg_roles add constraint reg_roles_role_check
  check (role in ('secops', 'team_lead', 'admin', 'system_admin'));

-- ──────────────────────────────────────────────────── the role ──

create or replace function reg_is_system_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select reg_active() and exists (
    select 1 from reg_roles x where x.email = reg_email() and x.role = 'system_admin')
$$;

-- Admin in v2 = an 'admin' or 'system_admin' row in reg_roles, or an existing
-- Grove v1 admin (profiles.is_admin, read only). A System admin can do
-- everything an Admin can; this is the line that makes that true in the
-- database as well as in the app, so it holds even if the UI is bypassed.
create or replace function reg_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select reg_active() and (
    exists (select 1 from reg_roles x where x.email = reg_email() and x.role in ('admin', 'system_admin'))
    or coalesce((select p.is_admin from profiles p where p.id = auth.uid()), false)
  )
$$;

-- Shown against every row in the activity log.
create or replace function reg_my_roles() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(concat_ws(' + ',
    case when reg_is_system_admin() then 'System admin' end,
    case when reg_is_admin() and not reg_is_system_admin() then 'Admin' end,
    case when reg_has_role('secops') then 'SecOps' end,
    case when reg_has_role('team_lead') then 'Team lead' end), ''), 'Owner')
$$;

-- ──────────────────────────────────── only a System admin grants it ──
-- An ordinary Admin keeps granting SecOps, Team lead and Admin. Only a
-- System admin may add or remove a system_admin row — including their own,
-- which the reg_roles_before_write trigger goes on refusing for everyone.
drop policy if exists reg_roles_add on reg_roles;
create policy reg_roles_add on reg_roles for insert
  with check (reg_is_admin() and (role <> 'system_admin' or reg_is_system_admin()));

drop policy if exists reg_roles_drop on reg_roles;
create policy reg_roles_drop on reg_roles for delete
  using (reg_is_admin() and (role <> 'system_admin' or reg_is_system_admin()));

-- ───────────────────────────────────────────── the first System admin ──
-- This is the bootstrap, and the only place it can happen: the app refuses
-- to let anyone change their own roles, and until one System admin exists
-- there is nobody who may grant the role to anyone else.
--
-- To make someone else a System admin later, do it in Admin → Users while
-- signed in as a System admin. Only come back here if every System admin
-- has left.
insert into reg_roles (email, role)
values ('cbasis@sprout.ph', 'system_admin')
on conflict do nothing;

commit;

-- Check it took:
--   select email, role from reg_roles where role = 'system_admin';
