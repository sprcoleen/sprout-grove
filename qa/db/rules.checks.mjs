// Grove v2 QA: who can read and change what, and the rollback
// Runs migration 27 in a throwaway in-memory Postgres (PGlite) with stand-ins for Supabase's auth.
// It never connects to the real database. Run through qa/db/run.mjs.
import { pathToFileURL } from 'url';
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_DIR + '/node_modules/@electric-sql/pglite/dist/index.js').href);
import fs from 'fs';
const [mig, rb] = process.argv.slice(2).map(p => fs.readFileSync(p, 'utf8'));
const db = new PGlite();
// Stand-ins for what Supabase provides: the auth schema, roles, and v1's profiles table.
await db.exec(`
create role anon; create role authenticated; create role service_role; create role authenticator login;
grant anon, authenticated, service_role to authenticator;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
grant usage on schema auth to anon, authenticated;
create table profiles (id uuid primary key, email text, display_name text, country text, is_admin boolean default false);
insert into profiles values ('00000000-0000-0000-0000-000000000001','v1admin@sprout.ph','V1 Admin','PH',true);
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
const before = (await db.query(`select count(*)::int n from profiles`)).rows[0].n;
await db.exec(mig); await db.exec(mig);   // twice: must be re-runnable
console.log('migration ran twice OK');
const as = async (email, sub, sql) => {
  const claims = email ? JSON.stringify({ email, sub, role: 'authenticated' }) : '';
  try {
    await db.exec(`begin; set local role ${email ? 'authenticated' : 'anon'}; select set_config('request.jwt.claims', '${claims}', true);`);
    const r = await db.query(sql); await db.exec('commit'); return r.rows;
  } catch (e) { await db.exec('rollback'); return 'ERR: ' + e.message; }
};
const U = n => `00000000-0000-0000-0000-0000000000${n}`;
let pass = 0, fail = 0;
const t = (name, got, ok) => { const good = ok(got); good ? pass++ : fail++; console.log(good ? 'pass' : 'FAIL', name, good ? '' : JSON.stringify(got)); };
const err = x => typeof x === 'string'; const rows = n => x => Array.isArray(x) && x.length === n;

// set-up as the SQL editor (trusted)
await db.exec(`insert into reg_teams (code, name) values ('CSM','Customer Success'),('MPS','Managed Payroll');
insert into reg_roles (email, role, team) values ('lead@sprout.ph','team_lead','CSM'),('sec@sprout.ph','secops',null);`);

t('anon reads nothing', await as(null, null, `select * from reg_teams`), x => err(x) || x.length === 0);
t('outside domain reads nothing', await as('x@gmail.com', U(20), `select * from reg_teams`), rows(0));
t('staff reads teams', await as('ana@sprout.ph', U(11), `select * from reg_teams`), rows(2));
t('staff cannot add team', await as('ana@sprout.ph', U(11), `insert into reg_teams (code,name) values ('ZZZ','z') returning code`), err);
t('v1 admin is v2 admin', await as('v1admin@sprout.ph', U('01'), `select reg_is_admin() a`), x => x[0]?.a === true);
t('v1 admin adds team', await as('v1admin@sprout.ph', U('01'), `insert into reg_teams (code,name,next_num) values ('FIN','Finance',99) returning next_num`), x => x[0]?.next_num === 1);
const a1 = await as('ana@sprout.ph', U(11), `insert into reg_apps (gid, team_id, team, name, owner_name, owner_email, review) values ('GRV-9999','HACK-1','CSM','Renewal tool','Ana','Ana@sprout.ph','Approved') returning gid, team_id, review, owner_email, created_by`);
t('register: IDs and review set by database', a1, x => x[0]?.gid === 'GRV-0001' && x[0].team_id === 'CSM-01' && x[0].review === 'Not started' && x[0].owner_email === 'ana@sprout.ph' && x[0].created_by === 'ana@sprout.ph');
t('owner edits own details', await as('ana@sprout.ph', U(11), `update reg_apps set runs='Sprout Markup' where gid='GRV-0001' returning runs`), rows(1));
t('owner cannot set priority', await as('ana@sprout.ph', U(11), `update reg_apps set priority='Standard' where gid='GRV-0001' returning 1`), err);
t('owner cannot change Grove ID', await as('ana@sprout.ph', U(11), `update reg_apps set gid='GRV-7777' where gid='GRV-0001' returning gid`), x => x[0]?.gid === 'GRV-0001');
t('stranger cannot edit details', await as('bob@sprout.ph', U(12), `update reg_apps set runs='x' where gid='GRV-0001' returning 1`), err);
t('stranger can correct the name', await as('bob@sprout.ph', U(12), `update reg_apps set name='Renewal helper' where gid='GRV-0001' returning name`), rows(1));
t('team lead edits team app', await as('lead@sprout.ph', U(13), `update reg_apps set ai='No' where gid='GRV-0001' returning 1`), rows(1));
t('secops sets priority', await as('sec@sprout.ph', U(14), `update reg_apps set priority='Critical' where gid='GRV-0001' returning priority`), rows(1));
t('team move: new team ID, old kept', await as('ana@sprout.ph', U(11), `update reg_apps set team='MPS' where gid='GRV-0001' returning gid, team_id, former_ids`), x => x[0]?.gid === 'GRV-0001' && x[0].team_id === 'MPS-01' && x[0].former_ids[0] === 'CSM-01');
t('move to disabled team refused', await (async () => { await db.exec(`update reg_teams set disabled=true where code='FIN'`); return as('ana@sprout.ph', U(11), `update reg_apps set team='FIN' where gid='GRV-0001' returning 1`); })(), err);
t('register into disabled team refused', await as('ana@sprout.ph', U(11), `insert into reg_apps (team,name) values ('FIN','x') returning 1`), err);
await db.exec(`update reg_teams set disabled=true where code='MPS'`);
t('frozen app refuses owner', await as('ana@sprout.ph', U(11), `update reg_apps set runs='y' where gid='GRV-0001' returning 1`), err);
t('frozen app refuses secops', await as('sec@sprout.ph', U(14), `update reg_apps set priority='High' where gid='GRV-0001' returning 1`), err);
await db.exec(`update reg_teams set disabled=false where code='MPS'`);
t('nobody deletes an app', await as('v1admin@sprout.ph', U('01'), `delete from reg_apps returning 1`), rows(0));
t('admin cannot change own roles', await as('v1admin@sprout.ph', U('01'), `insert into reg_roles (email,role) values ('v1admin@sprout.ph','secops') returning 1`), err);
t('admin gives a role', await as('v1admin@sprout.ph', U('01'), `insert into reg_roles (email,role,team) values ('ana@sprout.ph','team_lead','MPS') returning 1`), rows(1));
t('staff cannot give a role', await as('bob@sprout.ph', U(12), `insert into reg_roles (email,role) values ('bob@sprout.ph','admin') returning 1`), err);
t('admin cannot disable self', await as('v1admin@sprout.ph', U('01'), `insert into reg_users (email,disabled) values ('v1admin@sprout.ph',true) returning 1`), err);
t('admin disables a user', await as('v1admin@sprout.ph', U('01'), `insert into reg_users (email,disabled) values ('ana@sprout.ph',true) returning disabled_by`), x => x[0]?.disabled_by === 'v1admin@sprout.ph');
t('disabled user reads nothing', await as('ana@sprout.ph', U(11), `select * from reg_apps`), rows(0));
t('disabled user cannot edit', await as('ana@sprout.ph', U(11), `update reg_apps set runs='z' where gid='GRV-0001' returning 1`), x => err(x) || x.length === 0);
t('staff cannot change settings', await as('bob@sprout.ph', U(12), `update reg_settings set report_ids='both' returning 1`), rows(0));
t('admin changes settings', await as('v1admin@sprout.ph', U('01'), `update reg_settings set report_ids='both' returning updated_by`), x => x[0]?.updated_by === 'v1admin@sprout.ph');
t('staff cannot write change record', await as('bob@sprout.ph', U(12), `insert into reg_activity (tbl,event) values ('x','y') returning 1`), err);
t('staff cannot edit change record', await as('bob@sprout.ph', U(12), `update reg_activity set actor='x' returning 1`), rows(0));
const log = await as('bob@sprout.ph', U(12), `select actor, actor_roles, field, old_value, new_value from reg_activity where tbl='reg_apps' and field in ('team','priority','name') order by id`);
t('change record has who/old/new', log, x => Array.isArray(x) && x.some(r => r.field === 'priority' && r.actor === 'sec@sprout.ph' && r.actor_roles === 'SecOps' && r.old_value === 'High' && r.new_value === 'Critical') && x.some(r => r.field === 'team' && r.old_value === 'CSM' && r.new_value === 'MPS'));
t('import keeps a given team ID', (await db.query(`insert into reg_apps (team_id, team, name, ported_on) values ('CSM-42','CSM','Imported','2026-12-14') returning gid, team_id, ported_on::text p`)).rows, x => x[0].team_id === 'CSM-42' && /^GRV-\d{4}$/.test(x[0].gid) && x[0].gid !== 'GRV-0001' && x[0].p === '2026-12-14');
t('v1 profiles untouched', (await db.query(`select count(*)::int n from profiles`)).rows[0].n, n => n === before);
await db.exec(rb);
const left = (await db.query(`select (select count(*) from pg_tables where tablename like 'reg\\_%')::int t, (select count(*) from pg_proc where proname like 'reg\\_%')::int f, (select count(*) from pg_tables where tablename='profiles')::int p`)).rows[0];
t('rollback removes only reg_ objects', left, x => x.t === 0 && x.f === 0 && x.p === 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
