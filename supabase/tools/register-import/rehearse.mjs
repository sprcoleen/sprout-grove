// Rehearses a register import in a throwaway in-memory database (PGlite, the one qa/db uses). It never connects to the real database.
//   node supabase/tools/register-import/rehearse.mjs data/register-import/2026-12-15
// It runs migrations 27 to 30, then import.sql twice, registers an app the normal way, rehearses a re-sync
// against a made-up later copy of the sheet, and runs rollback.sql. Run `node qa/db/run.mjs` once first if qa/.cache is missing.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
import { spawnSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const { PGlite } = await import(pathToFileURL(path.join(root, 'qa/.cache/node_modules/@electric-sql/pglite/dist/index.js')).href);
const dir = path.resolve(process.argv[2] || ''), read = (p) => fs.readFileSync(p, 'utf8');
const base = JSON.parse(read(path.join(dir, 'baseline.json'))), apps = base.apps;

const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
grant usage on schema auth to anon, authenticated;
create table profiles (id uuid primary key default gen_random_uuid(), email text, display_name text, country text, is_admin boolean default false);
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
for (const m of ['27-reg-phase1', '28-reg-team-id-guard', '29-reg-team-id-width', '30-reg-system-admin']) await db.exec(read(path.join(root, 'supabase/migrations', m + '.sql')));

let pass = 0, fail = 0;
const t = (name, ok, got) => { ok ? pass++ : fail++; console.log(ok ? 'pass' : 'FAIL', name, ok ? '' : JSON.stringify(got)); };
const last = async (sql) => (await db.exec(sql)).at(-1).rows[0];
const one = async (sql) => (await db.query(sql)).rows[0];
const as = async (email, sql) => {
  const claims = JSON.stringify({ email, sub: '00000000-0000-0000-0000-000000000011', role: 'authenticated' });
  try { await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claims', '${claims}', true);`);
    const r = await db.query(sql); await db.exec('commit'); return r.rows; } catch (e) { await db.exec('rollback'); return 'ERR: ' + e.message; }
};
const tallyOf = (f) => Object.entries(apps.reduce((m, a) => (m[a[f]] = (m[a[f]] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
const sameTally = (a, b) => a.split(' · ').sort().join('|') === b.split(' · ').sort().join('|');

// Made-up sign-ins: two owners are known to Grove, a third name belongs to two people (so it must not be matched).
const names = [...new Set(apps.map(a => a.owner_name))].filter(n => n && !/not stated/i.test(n));
const sq = (s) => s.replace(/'/g, "''");
await db.exec(`insert into profiles (email, display_name) values ('One@sprout.ph', '${sq(names[0])}'), ('two@sprout.ph', '  ${sq(names[1].toUpperCase())} '),
  ('three@sprout.ph', '${sq(names[2])}'), ('three.other@sprout.ph', '${sq(names[2])}')`);

// A team that already exists keeps its name, and a test app already in Grove keeps its Grove ID.
await db.exec(`insert into reg_teams (code, name) values ('CSM', 'Customer Success'), ('ZZ', 'Test team'); insert into reg_apps (team, name) values ('ZZ', 'Made earlier in Grove');`);

const r1 = await last(read(path.join(dir, 'import.sql')));
t(`imported ${r1.imported} of ${r1.expected}`, r1.imported === apps.length && r1.expected === apps.length, r1);
t('counts by priority match the sheet', sameTally(r1.by_priority, tallyOf('priority')), r1.by_priority);
t('counts by review status match the sheet', sameTally(r1.by_review, tallyOf('review')), r1.by_review);
t('counts by team match the sheet', sameTally(r1.by_team, tallyOf('team')), r1.by_team);
const n = (name) => apps.filter(a => a.owner_name === name).length;
t('owners known to Grove got their email; an ambiguous name did not', r1.apps_without_owner_email === apps.length - n(names[0]) - n(names[1]), r1.apps_without_owner_email);
t('owner emails are lower case', (await one(`select count(*)::int c from reg_apps where owner_email = 'one@sprout.ph'`)).c === n(names[0]));
const rows = (await db.query(`select * from reg_apps where ported_on is not null order by gid`)).rows;
t('every cell in Grove equals the baseline', rows.every(r => { const a = apps.find(x => x.team_id === r.team_id); return a && Object.keys(a).filter(k => k !== 'n').every(k => a[k] === r[k]); }));
t('Grove IDs follow the sheet order, after the app already there', rows[0].gid === 'GRV-0002' && rows[0].team_id === apps[0].team_id && rows.at(-1).gid === 'GRV-' + String(apps.length + 1).padStart(4, '0'), [rows[0].gid, rows.at(-1).gid]);
t('the existing team kept its name', (await one(`select name from reg_teams where code = 'CSM'`)).name === 'Customer Success');
t('purpose and backup are blank, ported_on is set', rows.every(r => r.purpose === '' && r.backup === '' && r.ported_on));

const r2 = await last(read(path.join(dir, 'import.sql')));
t('running it twice adds nothing', r2.imported === apps.length && (await one(`select count(*)::int c from reg_apps`)).c === apps.length + 1, r2.imported);

// Registering the normal way afterwards takes the next free number in each team.
const maxOf = (p) => Math.max(0, ...apps.filter(a => a.team_id.startsWith(p + '-')).map(a => +a.team_id.split('-')[1]));
for (const code of [...new Set(apps.map(a => a.team))]) {
  const got = await as('ana@sprout.ph', `insert into reg_apps (team, name) values ('${code}', 'New after import') returning team_id`);
  const want = maxOf(code) + 1;
  if (!(Array.isArray(got) && +got[0].team_id.split('-')[1] === want && got[0].team_id.startsWith(code + '-'))) t(`next ID in ${code} is number ${want}`, false, got);
}
t('a new app in every team got the next free number', true);
t('an owner can open the edit rules: the matched owner may change their own app', Array.isArray(await as('one@sprout.ph', `update reg_apps set purpose = 'Mine' where owner_email = 'one@sprout.ph' returning gid`)));

// ── Re-sync rehearsal: a made-up later copy of the sheet ──
const csvRows = (await import(pathToFileURL(path.join(here, 'build.mjs')).href)).parseCsv(read(path.join(dir, 'sheet.csv')));
const head = csvRows[0], col = (h) => head.indexOf(h), body = csvRows.slice(1).filter(r => r[0]);
const [A, B, C, D] = body;                                  // four real rows
A[col('[SecOps] Review status')] = 'In review';              // changed in the sheet only: applies
B[col('Still in use?')] = 'No, retire it';                   // changed in the sheet AND in Grove: left alone
C[col('Owner')] = names[1];                                  // new owner: name and email both move
const goneId = D[0]; body.splice(body.indexOf(D), 1);        // removed from the sheet: nothing happens in Grove
const extra = [...A]; extra[0] = 'TC-900'; extra[col('App')] = 'Added to the sheet later'; extra[col('Team')] = 'TechCon'; body.push(extra);
const esc = (v) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reg-resync-'));
fs.writeFileSync(path.join(tmp, 'later.csv'), [head, ...body].map(r => r.map(esc).join(',')).join('\n'));
await db.exec(`update reg_apps set in_use = 'Not mine' where team_id = '${B[0]}'`);   // someone changed it in Grove meanwhile
const b = spawnSync(process.execPath, [path.join(here, 'build.mjs'), path.join(tmp, 'later.csv'), '--date', '2099-01-01', '--since', path.join(dir, 'baseline.json'), '--out', path.join(tmp, 'out')], { encoding: 'utf8' });
t('the re-sync builds', b.status === 0, b.stderr);
const r3 = await last(read(path.join(tmp, 'out/update.sql')));
const ownerMoved = C[col('Owner')] !== apps.find(a => a.team_id === C[0]).owner_name;
t('re-sync: cells changed only in the sheet were updated', r3.cells_updated === (ownerMoved ? 2 : 1), r3);
t('re-sync: the new app was added', r3.new_apps_added === 1 && r3.new_apps_expected === 1, r3);
t('re-sync: the cell changed in Grove was left alone and reported', (r3.left_alone_because_grove_changed || '').includes(B[0] + ' in_use') && (await one(`select in_use from reg_apps where team_id = '${B[0]}'`)).in_use === 'Not mine', r3.left_alone_because_grove_changed);
t('re-sync: review status moved', (await one(`select review from reg_apps where team_id = '${A[0]}'`)).review === 'In review');
t('re-sync: a new owner brings their email', (await one(`select owner_email e from reg_apps where team_id = '${C[0]}'`)).e === 'two@sprout.ph');
t('re-sync: an app removed from the sheet stays in Grove', (await one(`select count(*)::int c from reg_apps where team_id = '${goneId}'`)).c === 1);
const r4 = await last(read(path.join(tmp, 'out/update.sql')));
t('re-sync: running it twice changes nothing more', r4.cells_updated === 0 && r4.new_apps_added === 1, r4);
fs.rmSync(tmp, { recursive: true, force: true });

const r5 = await last(read(path.join(dir, 'rollback.sql')));
t('nothing was skipped', r1.skipped_id_already_in_grove === null, r1.skipped_id_already_in_grove);
t('rollback removes the imported apps and nothing else', r5.apps_left_from_this_import === 0 && (await one(`select count(*)::int c from reg_apps where name = 'Made earlier in Grove'`)).c === 1, r5);

// An app made in Grove that already holds one of the sheet's IDs: that row is skipped and named, never overwritten.
await db.exec(`delete from reg_apps where ported_on is not null; insert into reg_apps (team_id, team, name) values ('${apps[0].team_id}', '${apps[0].team}', 'Holds a sheet ID')`);
const r6 = await last(read(path.join(dir, 'import.sql')));
t('an ID already used in Grove is skipped and named', r6.imported === apps.length - 1 && r6.skipped_id_already_in_grove === apps[0].team_id && (await one(`select name from reg_apps where team_id = '${apps[0].team_id}'`)).name === 'Holds a sheet ID', r6.skipped_id_already_in_grove);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
