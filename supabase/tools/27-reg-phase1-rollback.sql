-- supabase/tools/27-reg-phase1-rollback.sql
-- Removes everything supabase/migrations/27-reg-phase1.sql created, and nothing else.
-- Every object named here starts with "reg_". No Grove v1 table, function or policy is touched.
-- WARNING: this deletes all Grove v2 register data (apps, teams, roles, the change record).
-- Run by hand in Supabase Dashboard → SQL Editor, only if v2's tables must be taken out.

begin;

drop table if exists reg_activity, reg_settings, reg_cycles, reg_apps, reg_roles, reg_users, reg_teams cascade;
drop sequence if exists reg_app_gid_seq;

drop function if exists reg_log();
drop function if exists reg_stamp_updated();
drop function if exists reg_roles_before_write();
drop function if exists reg_users_before_write();
drop function if exists reg_teams_before_write();
drop function if exists reg_apps_before_update();
drop function if exists reg_apps_before_insert();
drop function if exists reg_next_team_id(text);
drop function if exists reg_my_roles();
drop function if exists reg_leads(text);
drop function if exists reg_is_admin();
drop function if exists reg_has_role(text);
drop function if exists reg_active();
drop function if exists reg_trusted();
drop function if exists reg_email();

commit;
