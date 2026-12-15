// Grove v2 QA: the statements live mode sends when it saves
// Runs migration 27 in a throwaway in-memory Postgres (PGlite) with stand-ins for Supabase's auth.
// It never connects to the real database. Run through qa/db/run.mjs.
import { pathToFileURL } from 'url';
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_DIR + '/node_modules/@electric-sql/pglite/dist/index.js').href);
import fs from 'fs';
const mig = fs.readFileSync(process.argv[2], 'utf8');
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
grant usage on schema auth to anon, authenticated;
create table profiles (id uuid primary key, email text, display_name text, country text, is_admin boolean default false);
insert into profiles values ('00000000-0000-0000-0000-000000000001','v1admin@sprout.ph','V1 Admin','PH',true);
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
await db.exec(mig);
const as = async (email, n, sql) => {
  try { await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claims', '${JSON.stringify({ email, sub: `00000000-0000-0000-0000-0000000000${n}`, role: 'authenticated' })}', true);`);
    const r = await db.query(sql); await db.exec('commit'); return r.rows; } catch (e) { await db.exec('rollback'); return 'ERR: ' + e.message; }
};
let pass = 0, fail = 0;
const t = (name, got, ok) => { const g = ok(got); g ? pass++ : fail++; console.log(g ? 'pass' : 'FAIL', name, g ? '' : JSON.stringify(got)); };
const err = x => typeof x === 'string', rows = n => x => Array.isArray(x) && x.length === n;
const A = ['v1admin@sprout.ph', '01'], S = ['ana@sprout.ph', '11'];
// the statements the app's save functions send, in PostgREST's shape
t('admin adds team', await as(...A, `insert into reg_teams (code,name) values ('CSM','Customer Success') returning *`), rows(1));
t('admin adds team (bad code)', await as(...A, `insert into reg_teams (code,name) values ('csm1','x') returning *`), err);
t('admin renames team', await as(...A, `update reg_teams set name='CS' where code='CSM' returning name`), rows(1));
t('saveUser: remember the person (new)', await as(...A, `insert into reg_users (email,name) values ('pat@sprout.ph','Pat') on conflict (email) do nothing`), x => !err(x));
t('saveUser: remember the person (again)', await as(...A, `insert into reg_users (email,name) values ('pat@sprout.ph','Pat') on conflict (email) do nothing`), x => !err(x));
t('saveUser: add roles', await as(...A, `insert into reg_roles (email,role,team) values ('pat@sprout.ph','secops',null),('pat@sprout.ph','team_lead','CSM')`), x => !err(x));
t('saveUser: same role twice refused', await as(...A, `insert into reg_roles (email,role,team) values ('pat@sprout.ph','secops',null)`), err);
t('saveUser: remove a role', await as(...A, `delete from reg_roles where email='pat@sprout.ph' and role='secops' returning id`), rows(1));
t('staff cannot remove a role', await as(...S, `delete from reg_roles where email='pat@sprout.ph' returning id`), rows(0));
t('disable: upsert new person', await as(...A, `insert into reg_users (email,name,disabled) values ('lee@sprout.ph','Lee',true) on conflict (email) do update set name=excluded.name, disabled=excluded.disabled returning disabled, disabled_by`), x => x[0]?.disabled === true && x[0].disabled_by === 'v1admin@sprout.ph');
t('enable: upsert existing person', await as(...A, `insert into reg_users (email,name,disabled) values ('lee@sprout.ph','Lee',false) on conflict (email) do update set name=excluded.name, disabled=excluded.disabled returning disabled, disabled_by`), x => x[0]?.disabled === false && x[0].disabled_by === null);
t('staff cannot disable anyone', await as(...S, `insert into reg_users (email,name,disabled) values ('lee@sprout.ph','Lee',true) on conflict (email) do update set disabled=excluded.disabled returning 1`), err);
t('register: app insert returns its row', await as(...S, `insert into reg_apps (team,name,owner_name,owner_email,backup,in_use,used_by,runs,link,backend,data,ai,connects,priority) values ('CSM','Renewal helper','Ana','ana@sprout.ph','','Yes, live','Internal','Sprout Markup','','No backend','Tickets or support data','No','','High') returning gid, team_id`), x => x[0]?.gid === 'GRV-0001' && x[0].team_id === 'CSM-01');
t('edit details', await as(...S, `update reg_apps set runs='Sprout Azure', link='https://x' where gid='GRV-0001' returning runs`), rows(1));
t('team lead (Pat) edits it', await as('pat@sprout.ph', '12', `update reg_apps set ai='Not sure' where gid='GRV-0001' returning ai`), rows(1));
await as(...A, `insert into reg_teams (code,name) values ('MPS','Managed Payroll') returning code`);
t('team move returns new team ID', await as(...S, `update reg_apps set team='MPS' where gid='GRV-0001' returning team_id, former_ids`), x => x[0]?.team_id === 'MPS-01' && x[0].former_ids[0] === 'CSM-01');
t('admin adds cycle', await as(...A, `insert into reg_cycles (name,update_by,review_from,review_to,publish) values ('Mar 2027','2027-03-01','2027-03-02','2027-03-20','2027-03-20') returning id`), rows(1));
t('staff cannot add cycle', await as(...S, `insert into reg_cycles (name,update_by,review_from,review_to,publish) values ('x','2027-03-01','2027-03-02','2027-03-20','2027-03-20') returning id`), err);
t('admin sets report IDs', await as(...A, `update reg_settings set report_ids='both' where id=true returning report_ids`), rows(1));
t('admin disables team', await as(...A, `update reg_teams set disabled=true where code='MPS' returning disabled`), rows(1));
t('frozen app: edit refused', await as(...S, `update reg_apps set runs='q' where gid='GRV-0001' returning 1`), err);
t('change record written', await as(...S, `select count(*)::int n from reg_activity`), x => x[0]?.n >= 12);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
