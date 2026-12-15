// Grove v2 QA: migration 29 (team ID width), on top of 27 and 28. See qa/BUGS.md BUG-013.
// Runs in a throwaway in-memory Postgres (PGlite) with stand-ins for Supabase's auth.
// It never connects to the real database. Run through qa/db/run.mjs.
import { pathToFileURL } from 'url';
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_DIR + '/node_modules/@electric-sql/pglite/dist/index.js').href);
import fs from 'fs';
const [mig27, mig28, mig29, rb29, rb27] = process.argv.slice(2).map(p => fs.readFileSync(p, 'utf8'));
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
const reg = (team, name) => as(S, `insert into reg_apps (team, name) values ('${team}','${name}') returning team_id`);

await db.exec(mig27); await db.exec(mig28);
await db.exec(`insert into reg_teams (code, name) values ('CSM','Customer Success'),('MPS','Managed Payroll'),('TC','Technical Consulting'),('TT','Tee Tee'),('TCX','Tee See Ex')`);
// Made-up imports: TC already has three-digit IDs, TCX has a four-digit one that must not affect TC.
await db.exec(`insert into reg_apps (team_id, team, name) values ('TC-039','TC','Imported one'),('TC-040','TC','Imported two'),('TCX-0007','TCX','Imported three')`);
await db.exec(`update reg_teams set next_num = 41 where code = 'TC'`);
t('before 29: the app after TC-040 is TC-41 (BUG-013)', await reg('TC', 'a'), x => x[0]?.team_id === 'TC-41');

await db.exec(mig29); await db.exec(mig29);   // twice: must be re-runnable
console.log('migration 29 ran twice OK');

t('a team with three-digit IDs gets a three-digit ID', await reg('TC', 'b'), x => x[0]?.team_id === 'TC-042');
t('a team with no apps starts at two digits', await reg('CSM', 'c'), x => x[0]?.team_id === 'CSM-01');
t('and stays at two digits', await reg('CSM', 'd'), x => x[0]?.team_id === 'CSM-02');
t('another team\'s wider IDs do not count (TCX-0007 does not widen TT or TC)', await reg('TT', 'e'), x => x[0]?.team_id === 'TT-01');
t('a four-digit team keeps four digits', await reg('TCX', 'f'), x => x[0]?.team_id === 'TCX-0001');
// A width an app left behind when it moved still counts.
await db.exec(`insert into reg_apps (team_id, team, name) values ('MPS-012','MPS','Imported four')`);
t('moving out leaves the width behind', await as(S, `update reg_apps set team = 'CSM' where name = 'Imported four' returning team_id, former_ids`), x => x[0]?.team_id === 'CSM-03' && x[0].former_ids[0] === 'MPS-012');
t('former three-digit ID keeps the team at three digits', await reg('MPS', 'g'), x => x[0]?.team_id === 'MPS-001');
t('past 99 a two-digit team simply grows', await (async () => { await db.exec(`update reg_teams set next_num = 100 where code = 'CSM'`); return reg('CSM', 'h'); })(), x => x[0]?.team_id === 'CSM-100');
// Migration 28's guards are kept.
t('numbers in use are still skipped', await (async () => { await db.exec(`update reg_teams set next_num = 39 where code = 'TC'`); return reg('TC', 'i'); })(), x => x[0]?.team_id === 'TC-043');
t('signed-out visitor still cannot call it', await as(null, `select reg_next_team_id('CSM')`), err);
t('staff still cannot call it', await as(S, `select reg_next_team_id('CSM')`), err);
t('disabled team still refused', await (async () => { await db.exec(`update reg_teams set disabled = true where code = 'TT'`); return reg('TT', 'j'); })(), err);
t('import can still supply its own team ID', (await db.query(`insert into reg_apps (team_id, team, name) values ('MPS-077','MPS','Imported five') returning team_id`)).rows, x => x[0].team_id === 'MPS-077');

// Rollback of 29 puts the 28 version back (two digits, still not callable); rollback of 27 still removes everything.
await db.exec(rb29);
t('rollback 29: two digits again', await reg('TC', 'k'), x => x[0]?.team_id === 'TC-44');
t('rollback 29: still not callable from a browser', await as(S, `select reg_next_team_id('CSM')`), err);
await db.exec(mig29); await db.exec(rb27);
const left = (await db.query(`select (select count(*) from pg_tables where tablename like 'reg\\_%')::int t, (select count(*) from pg_proc where proname like 'reg\\_%')::int f, (select count(*) from pg_tables where tablename='profiles')::int p`)).rows[0];
t('rollback 27 after 29 removes only reg_ objects', left, x => x.t === 0 && x.f === 0 && x.p === 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
