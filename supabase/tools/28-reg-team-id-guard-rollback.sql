-- supabase/tools/28-reg-team-id-guard-rollback.sql
-- Puts reg_next_team_id(text) back to what supabase/migrations/27-reg-phase1.sql made, and nothing else.
-- The only object named here starts with "reg_". No Grove v1 table, function or policy is touched. No data is removed.
-- Run by hand in Supabase Dashboard → SQL Editor, only if migration 28 must be undone.

begin;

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

grant execute on function reg_next_team_id(text) to public, anon, authenticated;

commit;
