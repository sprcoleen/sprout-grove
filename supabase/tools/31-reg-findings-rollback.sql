-- Undoes supabase/migrations/31-reg-findings.sql. Run by hand in the SQL editor.
-- CAREFUL: this deletes every self-check, finding and comment held in Grove v2. It touches nothing else.
begin;
drop function if exists reg_app_outline();
drop table if exists reg_finding_comments;
drop table if exists reg_findings;
drop table if exists reg_self_checks;
drop function if exists reg_sees_app(text);
drop sequence if exists reg_finding_seq;
commit;
