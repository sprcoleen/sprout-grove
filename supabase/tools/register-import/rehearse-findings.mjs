// Rehearses the self-checks and findings import in a throwaway in-memory database (PGlite). It never connects to the real database.
//   node supabase/tools/register-import/rehearse-findings.mjs data/register-import/2026-12-15
// It runs migrations 27 to 31, the register import, then findings-import.sql, and checks the counts, who can read what,
// that a browser can write nothing, that a refresh keeps finding numbers, and both rollbacks.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
import { spawnSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const { PGlite } = await import(pathToFileURL(path.join(root, 'qa/.cache/node_modules/@electric-sql/pglite/dist/index.js')).href);
const dir = path.resolve(process.argv[2] || ''), read = (p) => fs.readFileSync(p, 'utf8');
const base = JSON.parse(read(path.join(dir, 'findings-baseline.json'))), apps = JSON.parse(read(path.join(dir, 'baseline.json'))).apps;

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
const mig = (m) => read(path.join(root, 'supabase/migrations', m + '.sql'));
for (const m of ['27-reg-phase1', '28-reg-team-id-guard', '29-reg-team-id-width', '30-reg-system-admin']) await db.exec(mig(m));
await db.exec(read(path.join(dir, 'import.sql')));

let pass = 0, fail = 0;
const t = (name, ok, got) => { ok ? pass++ : fail++; console.log(ok ? 'pass' : 'FAIL', name, ok ? '' : JSON.stringify(got)); };
const last = async (sql) => (await db.exec(sql)).at(-1).rows[0];
const one = async (sql) => (await db.query(sql)).rows[0];
const tryExec = async (sql) => { try { await db.exec(sql); return null; } catch (e) { await db.exec('rollback').catch(() => {}); return e.message; } };
const as = async (email, sql, role = 'authenticated') => {
  const claims = email ? JSON.stringify({ email, sub: '00000000-0000-0000-0000-000000000011', role }) : '';
  try { await db.exec(`begin; set local role ${role}; select set_config('request.jwt.claims', '${claims}', true);`);
    const r = await db.query(sql); await db.exec('commit'); return r.rows; } catch (e) { await db.exec('rollback'); return 'ERR: ' + e.message; }
};
const n = async (who, sql, role) => { const r = await as(who, sql, role); return Array.isArray(r) ? +r[0].c : r; };

t('before migration 31, the findings import refuses to run', !!(await tryExec(read(path.join(dir, 'findings-import.sql')))));
await db.exec(mig('31-reg-findings')); await db.exec(mig('31-reg-findings'));
t('migration 31 can be run twice', true);

const F = base.findings, C = base.checks, sql = read(path.join(dir, 'findings-import.sql'));
const r1 = await last(sql);
t(`self-checks ${r1.self_checks} of ${r1.self_checks_expected}`, r1.self_checks === C.length && r1.self_checks_expected === C.length, r1);
t('apps with a check', r1.apps_with_a_check === r1.apps_expected && r1.apps_expected === new Set(C.map(c => c.app)).size, r1);
t(`findings ${r1.findings} of ${r1.findings_expected}`, r1.findings === F.length && r1.findings_expected === F.length, r1);
t('DPO findings', r1.dpo_findings === r1.dpo_expected && r1.dpo_expected === F.filter(f => f.dpo).length, r1);
t('open findings', r1.open_findings === r1.open_expected, r1);
t('every finding points at a check', r1.findings_without_a_check === 0, r1.findings_without_a_check);
const rows = (await db.query(`select f.*, a.team_id, s1.file first_file, s2.file last_file from reg_findings f join reg_apps a on a.gid = f.app left join reg_self_checks s1 on s1.id = f.first_seen left join reg_self_checks s2 on s2.id = f.last_seen order by f.id`)).rows;
const iso = (d) => d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : null;
t('every finding in Grove equals the baseline', rows.length === F.length && rows.every(r => { const f = F.find(x => x.num === Number(r.id)); return f && f.app === r.team_id && f.title === r.title && f.result === r.result && f.impact === r.impact
  && f.dpo === r.dpo && f.rule === r.rule && f.evidence === r.evidence && f.fix === r.fix && f.status === r.status && f.check_code === r.check_code && f.report_impact === r.report_impact
  && f.first === r.first_file && f.last === r.last_file && f.deadline === iso(r.deadline) && r.confirmed === false && r.dpo_decision === 'Pending'; }));
t('every DPO finding is critical, and no finding is rated none', rows.every(r => (!r.dpo || r.impact === 'critical') && r.impact !== 'none'));
const scs = (await db.query(`select s.*, a.team_id from reg_self_checks s join reg_apps a on a.gid = s.app`)).rows;
// The database keeps JSON with its keys in its own order, so compare with the keys sorted.
const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
t('every self-check equals the baseline', scs.every(s => { const c = C.find(x => x.app === s.team_id && x.file === s.file); return c && c.verdict === s.verdict && c.summary === s.summary && c.urgent === s.urgent && iso(s.run_date) === c.run_date
  && same(c.counts, s.counts) && same(c.personal_data, s.personal_data) && same(c.checks, s.checks) && same(c.next_steps, s.next_steps) && same(c.mismatches, s.mismatches) && same(c.cant_tell, s.cant_tell) && same(c.notes_answers, s.notes_answers) && same(c.checked, s.checked); }));
t('comments from Grove Lite came over as automatic', (await one(`select count(*)::int c from reg_finding_comments where auto`)).c === F.filter(f => f.comment).length);
t('a new finding in Grove takes the next number', Number((await one(`select nextval('reg_finding_seq') v`)).v) === Math.max(...F.map(f => f.num)) + 1);

// ── Who can read ──
const app = apps.find(a => F.some(f => f.app === a.team_id) && a.team === 'CSM'), other = apps.find(a => F.some(f => f.app === a.team_id) && a.team !== 'CSM');
const mineN = F.filter(f => f.app === app.team_id).length, teamN = F.filter(f => apps.find(a => a.team_id === f.app).team === 'CSM').length;
await db.exec(`update reg_apps set owner_email = 'owner@sprout.ph', backup = 'backup@sprout.ph' where team_id = '${app.team_id}';
  insert into reg_roles (email, role, team) values ('lead@sprout.ph', 'team_lead', 'CSM'), ('sec@sprout.ph', 'secops', null), ('adm@sprout.ph', 'admin', null);
  insert into reg_users (email, disabled) values ('gone@sprout.ph', true); insert into reg_roles (email, role) values ('gone@sprout.ph', 'secops');`);
const cnt = `select count(*)::int c from reg_findings`;
t('the owner reads the findings of their own app only', await n('owner@sprout.ph', cnt) === mineN, [await n('owner@sprout.ph', cnt), mineN]);
t('the backup reads them too', await n('backup@sprout.ph', cnt) === mineN);
t('a team lead reads the findings of their team only', await n('lead@sprout.ph', cnt) === teamN, [await n('lead@sprout.ph', cnt), teamN]);
t('SecOps reads every finding', await n('sec@sprout.ph', cnt) === F.length);
t('Admin reads every finding', await n('adm@sprout.ph', cnt) === F.length);
t('someone else at Sprout reads no finding, self-check or comment', await n('staff@sprout.ph', cnt) === 0 && await n('staff@sprout.ph', `select count(*)::int c from reg_self_checks`) === 0 && await n('staff@sprout.ph', `select count(*)::int c from reg_finding_comments`) === 0);
t('a disabled SecOps person reads nothing', await n('gone@sprout.ph', cnt) === 0);
t('an outside account reads nothing', await n('x@gmail.com', cnt) === 0);
t('someone not signed in is refused', typeof (await as('', cnt, 'anon')) === 'string');
t('the owner reads the self-checks of their app only', await n('owner@sprout.ph', `select count(*)::int c from reg_self_checks`) === C.filter(c => c.app === app.team_id).length);

// ── Nobody writes from a browser, SecOps and Admin included ──
const fid = rows.find(r => r.team_id === app.team_id).id;
for (const who of ['owner@sprout.ph', 'sec@sprout.ph', 'adm@sprout.ph']) {
  const up = await as(who, `update reg_findings set status = 'Verified' where id = ${fid} returning id`), del = await as(who, `delete from reg_findings where id = ${fid} returning id`);
  const ins = await as(who, `insert into reg_findings (app, title, result, impact) select app, 'x', 'note', 'none' from reg_findings where id = ${fid} returning id`);
  const sc = await as(who, `update reg_self_checks set verdict = 'no_issues' returning id`), cm = await as(who, `insert into reg_finding_comments (finding, author, body) values (${fid}, 'me', 'hi') returning id`);
  const blocked = (x) => typeof x === 'string' || x.length === 0;
  if (![up, del, ins, sc, cm].every(blocked)) t(`${who} cannot write findings, self-checks or comments`, false, [up, del, ins, sc, cm]);
}
t('nobody can change a finding, self-check or comment from a browser', (await one(`select status from reg_findings where id = ${fid}`)).status !== 'Verified');

// ── The outline: status for everyone, with nothing else ──
const out = await as('staff@sprout.ph', `select o.*, a.team_id from reg_app_outline() o join reg_apps a on a.gid = o.app`);
const want = (id) => { const open = F.filter(f => f.app === id && f.status === 'Open'), sc = C.filter(c => c.app === id).at(-1); const b = open.filter(f => f.result === 'blocker').length;
  return !sc ? (b ? 'act' : null) : (sc.urgent && open.some(f => f.result === 'blocker' && f.check_code === 'C1')) || b ? 'act' : open.some(f => f.result === 'cant_tell') ? 'answer' : 'passed'; };
t('the outline covers every app with a check or a finding', Array.isArray(out) && out.length === new Set([...C.map(c => c.app), ...F.map(f => f.app)]).size, Array.isArray(out) ? out.length : out);
t('the outline gives each app the status Grove would work out', Array.isArray(out) && out.every(o => o.status === want(o.team_id) && o.has_check === C.some(c => c.app === o.team_id)), Array.isArray(out) && out.filter(o => o.status !== want(o.team_id)).slice(0, 3));
t('the outline carries only app, has_check and status', Array.isArray(out) && Object.keys(out[0]).sort().join() === 'app,has_check,status,team_id');
t('the outline is refused to someone not signed in and empty for an outside account', typeof (await as('', `select * from reg_app_outline()`, 'anon')) === 'string' && (await as('x@gmail.com', `select * from reg_app_outline()`)).length === 0);
t('the register itself is still readable by everyone at Sprout', await n('staff@sprout.ph', `select count(*)::int c from reg_apps`) === apps.length);

// ── Refresh: same numbers, and it refuses once someone has worked a finding ──
const r2 = await last(sql);
const after = (await db.query(`select id, key from reg_findings order by id`)).rows;
t('running it again changes nothing and keeps every finding number', r2.findings === F.length && r2.self_checks === C.length && after.every(a => F.find(f => f.num === Number(a.id)).key === a.key));
// A later copy of the sheet: one finding gone, one new, one status changed.
const sheet = JSON.parse(read(path.join(dir, 'checks-findings-sheet.json'))), lines = sheet.findings.split('\n');
const { parseCsv } = await import(pathToFileURL(path.join(here, 'build.mjs')).href);
const body = parseCsv(sheet.findings), head = body[0], keep = body.slice(1).filter(r => r[0]);
const esc = (v) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
const real = keep.filter(r => F.some(f => f.key === r[0]));
const gone = real[0], changed = real[1], added = [...real[2]]; added[0] = added[0] + 'x'; added[head.indexOf('Finding')] = 'A finding added to the sheet later';
changed[head.indexOf('[SecOps] Status')] = 'Not in latest check';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reg-find-'));
fs.writeFileSync(path.join(tmp, 'later.json'), JSON.stringify({ ...sheet, findings: [head, ...keep.filter(r => r !== gone), added].map(r => r.map(esc).join(',')).join('\n') }));
const b = spawnSync(process.execPath, [path.join(here, 'build-findings.mjs'), path.join(tmp, 'later.json'), '--date', '2099-01-01', '--since', path.join(dir, 'findings-baseline.json'), '--register', path.join(dir, 'baseline.json'), '--out', path.join(tmp, 'out')], { encoding: 'utf8' });
t('a refresh from a later sheet builds', b.status === 0, b.stderr);
const r3 = await last(read(path.join(tmp, 'out/findings-import.sql')));
const now = (await db.query(`select id, key, status, title from reg_findings order by id`)).rows;
const numOf = (k) => F.find(f => f.key === k).num;
t('refresh: the count follows the sheet', r3.findings === F.length && now.length === F.length, r3.findings);
t('refresh: a finding still in the sheet keeps its number', now.filter(x => F.some(f => f.key === x.key)).every(x => Number(x.id) === numOf(x.key)));
t('refresh: the new finding takes the next number, and the removed one is not reused', Number(now.find(x => x.title === 'A finding added to the sheet later').id) === Math.max(...F.map(f => f.num)) + 1 && !now.some(x => Number(x.id) === numOf(gone[0])));
t('refresh: a changed status came over', now.find(x => x.key === changed[0]).status === 'Not reproduced on re-run');
await db.exec(`update reg_findings set status = 'Fixing', updated_at = now() where id = ${numOf(changed[0])}`);
const refused = await tryExec(read(path.join(tmp, 'out/findings-import.sql')));
t('refresh: refused once a finding has been worked on in Grove', /worked on in Grove/.test(refused || '') && (await one(`select status from reg_findings where id = ${numOf(changed[0])}`)).status === 'Fixing', refused);
fs.rmSync(tmp, { recursive: true, force: true });

// ── Rollbacks ──
const r5 = await last(read(path.join(dir, 'findings-rollback.sql')));
t('the import rollback removes what came from Grove Lite', r5.findings_left === 0 && r5.self_checks_left === 0, r5);
await db.exec(sql);
await db.exec(read(path.join(root, 'supabase/tools/31-reg-findings-rollback.sql')));
t('the migration rollback removes the three tables and leaves the register', (await one(`select count(*)::int c from pg_tables where tablename in ('reg_self_checks', 'reg_findings', 'reg_finding_comments')`)).c === 0 && (await one(`select count(*)::int c from reg_apps`)).c === apps.length);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
