-- supabase/migrations/26-lifecycle-status.sql
-- Adds a lifecycle status to projects, SEPARATE from the build stage.
-- Tracks whether a project is still alive, independent of its pipeline position.
-- Values: active | inactive | discontinued | decommissioned. Default 'active'.
-- Run by hand in Supabase Dashboard → SQL Editor.

alter table projects
  add column if not exists lifecycle_status text
    default 'active'
    check (lifecycle_status in ('active', 'inactive', 'discontinued', 'decommissioned'));

-- Backfill any pre-existing rows to 'active'.
update projects set lifecycle_status = 'active' where lifecycle_status is null;
