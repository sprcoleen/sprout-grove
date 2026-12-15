// Grove v2 QA: migration 28 (team ID guard), on top of migration 27. See qa/BUGS.md BUG-008 and BUG-009.
// Runs in a throwaway in-memory Postgres (PGlite) with stand-ins for Supabase's auth.
// It never connects to the real database. Run through qa/db/run.mjs.
import { pathToFileURL } from 'url';
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_DIR + '/node_modules/@electric-sql/pglite/dist/index.js').href);
import fs from 'fs';
const [mig27, mig28, rb28, rb27] = process.argv.slice(2).map(p => fs.readFileSync(p, 'utf8'));
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
grant usage on schema auth to anon, authenticated;
create table profiles (id uuid primary key, email text, display_name text, country text, is_admin boolean default false);
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
const as = async (email, sql) => {
  const claims = email ? JSON.stringify({ email, sub: '00000000-0000-0000-0000-000000000011', role: 'authenticated' }) : '';
  try { await db.exec(`begin; set local role ${email ? 'authenticated' : 'anon'}; select set_config('request.jwt.claims', '${claims}', true);`);
    const r = await db.query(sql); await db.exec('commit'); return r.rows; } catch (e) { await db.exec('rollback'); return 'ERR: ' + e.message; }
};
let pass = 0, fail = 0;
const t = (name, got, ok) => { const g = ok(got); g ? pass++ : fail++; console.log(g ? 'pass' : 'FAIL', name, g ? '' : JSON.stringify(got)); };
const err = x => typeof x === 'string';
const num = async (code) => (await db.query(`select next_num from reg_teams where code = '${code}'`)).rows[0].next_num;
const S = 'ana@sprout.ph';

await db.exec(mig27);
await db.exec(`insert into reg_teams (code, name) values ('CSM','Customer Success'),('MPS','Managed Payroll'),('TC','Technical Consulting')`);

// Before 28: the two bugs, as they are on a database that has only migration 27.
t('before 28: a signed-out visitor can use up a team ID number (BUG-008)', await as(null, `select reg_next_team_id('MPS') id`), x => x[0]?.id === 'MPS-01');
await db.exec(`insert into reg_apps (team_id, team, name) values ('TC-002','TC','Imported made-up app')`);
t('before 28: first registration after an import works', await as(S, `insert into reg_apps (team, name) values ('TC','a') returning team_id`), x => x[0]?.team_id === 'TC-01');

await db.exec(mig28); await db.exec(mig28);   // twice: must be re-runnable
console.log('migration 28 ran twice OK');

// BUG-008: only the database's own triggers may take a number.
const before = await num('CSM');
t('signed-out visitor cannot call reg_next_team_id', await as(null, `select reg_next_team_id('CSM')`), err);
t('outside account cannot call reg_next_team_id', await as('x@gmail.com', `select reg_next_team_id('CSM')`), err);
t('staff cannot call reg_next_team_id', await as(S, `select reg_next_team_id('CSM')`), err);
t('counter did not move', await num('CSM'), n => n === before);
t('registering still issues a team ID', await as(S, `insert into reg_apps (team, name) values ('CSM','b') returning gid, team_id`), x => x[0]?.team_id === 'CSM-01' && /^GRV-\d{4}$/.test(x[0].gid));
t('a team move still issues a team ID', await as(S, `update reg_apps set team = 'MPS' where name = 'b' returning team_id, former_ids`), x => x[0]?.team_id === 'MPS-02' && x[0].former_ids[0] === 'CSM-01');
t('disabled team still refused', await (async () => { await db.exec(`update reg_teams set disabled = true where code = 'CSM'`); const r = await as(S, `insert into reg_apps (team, name) values ('CSM','c') returning 1`); await db.exec(`update reg_teams set disabled = false where code = 'CSM'`); return r; })(), err);

// BUG-009: a number an imported app already has is skipped, whatever its padding.
t('imported TC-002 is skipped', await as(S, `insert into reg_apps (team, name) values ('TC','d') returning team_id`), x => x[0]?.team_id === 'TC-03');
t('and the one after works too', await as(S, `insert into reg_apps (team, name) values ('TC','e') returning team_id`), x => x[0]?.team_id === 'TC-04');
// A number an app left behind when it moved is not reissued, even if the counter is wound back.
await db.exec(`update reg_teams set next_num = 1 where code = 'CSM'`);
t('a former team ID is never reissued', await as(S, `insert into reg_apps (team, name) values ('CSM','f') returning team_id`), x => x[0]?.team_id === 'CSM-02');
t('import can still supply its own team ID', (await db.query(`insert into reg_apps (team_id, team, name) values ('MPS-040','MPS','Imported two') returning team_id`)).rows, x => x[0].team_id === 'MPS-040');
t('change record still written', (await db.query(`select count(*)::int n from reg_activity where tbl = 'reg_apps' and event = 'insert'`)).rows[0].n, n => n >= 6);

// Rollback of 28 puts the 27 version back; rollback of 27 still removes everything.
await db.exec(rb28);
t('rollback 28: function is back to the 27 version', await as(S, `select reg_next_team_id('MPS') id`), x => Array.isArray(x) && /^MPS-\d+$/.test(x[0]?.id));
await db.exec(mig28); await db.exec(rb27);
const left = (await db.query(`select (select count(*) from pg_tables where tablename like 'reg\\_%')::int t, (select count(*) from pg_proc where proname like 'reg\\_%')::int f, (select count(*) from pg_tables where tablename='profiles')::int p`)).rows[0];
t('rollback 27 after 28 removes only reg_ objects', left, x => x.t === 0 && x.f === 0 && x.p === 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
