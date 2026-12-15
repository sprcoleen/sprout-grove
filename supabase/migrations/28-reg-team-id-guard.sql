-- supabase/migrations/28-reg-team-id-guard.sql
-- Grove v2 (Grove | Team-Built Apps), Phase 1: two fixes to how team IDs are issued.
-- Run by hand in Supabase Dashboard → SQL Editor. RUN ON PRODUCTION 2026-12-14 (written by QA, see qa/BUGS.md BUG-008 and BUG-009).
--
-- SAFE FOR GROVE V1. This file touches one object, the function reg_next_team_id(text), which
-- migration 27 created. It does not alter, drop or write to any v1 table and replaces no v1 function.
-- It runs in one transaction and can be run twice. To undo it: supabase/tools/28-reg-team-id-guard-rollback.sql
--
-- 1. reg_next_team_id() could be called straight from a browser (PostgREST exposes public functions),
--    even by someone not signed in, and each call used up a team ID number. Now only the database's own
--    triggers (and the SQL editor / server key) can call it.
-- 2. A team ID brought in by an import (Grove Lite's own IDs are kept) did not move the team's counter.
--    When the counter later reached that number, registering or moving an app into the team failed, and
--    kept failing, because the failed attempt also undid the counter's step. Now a number that any app
--    has, or had before it moved, is skipped. Numbers are compared as numbers, so CSM-07 and CSM-007 count
--    as the same one.

begin;

create or replace function reg_next_team_id(t text) returns text
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  loop
    perform set_config('reg.internal', '1', true);
    update reg_teams set next_num = next_num + 1 where code = t and not disabled returning next_num - 1 into n;
    perform set_config('reg.internal', '', true);
    if n is null then raise exception 'Team % does not exist or is disabled', t using errcode = '42501'; end if;
    -- Team codes are capital letters only (reg_teams check), so t is safe inside the pattern.
    exit when not exists (
      select 1 from reg_apps a
      where a.team_id ~ ('^' || t || '-0*' || n || '$')
         or exists (select 1 from unnest(a.former_ids) f where f ~ ('^' || t || '-0*' || n || '$')));
  end loop;
  return t || '-' || lpad(n::text, 2, '0');
end $$;

revoke execute on function reg_next_team_id(text) from public, anon, authenticated;

commit;

-- After running, this should return false, false:
--   select has_function_privilege('anon', 'reg_next_team_id(text)', 'execute'),
--          has_function_privilege('authenticated', 'reg_next_team_id(text)', 'execute');
