// Grove v2: turns the register sheet's Security checks, Findings and Ingest log tabs into SQL for the SQL editor.
//
//   node supabase/tools/register-import/build-findings.mjs <checks-findings-sheet.json> --date 2026-12-15
//        [--since data/register-import/<earlier date>/findings-baseline.json]
//
// <checks-findings-sheet.json> is { findings, checks, ingest }: each tab saved as CSV text.
// It needs the register baseline of the same folder's date (baseline.json), to know which apps exist.
// It writes, into data/register-import/<date>/ (not committed: real names and security detail):
//   findings-import.sql     run by hand in the SQL editor, after migration 31
//   findings-rollback.sql
//   findings-baseline.json  what was sent, and which finding number each finding got
//   FINDINGS-SUMMARY.md     counts, and every row that was left out, with the reason
//
// The SQL is a full refresh of what came from Grove Lite: it removes the rows it brought in before and
// puts today's in. Finding numbers are kept: --since reads the earlier baseline so a finding already
// imported keeps its F-number and only new ones take new numbers. The SQL refuses to run if anything
// from Grove Lite has been changed in Grove since, so a refresh can never overwrite someone's work.
// This script reads files and writes files. It never connects to a database or to the sheet.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { parseCsv } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const q = (v) => v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`;
const j = (v) => `${q(JSON.stringify(v))}::jsonb`;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const tab = (t) => { const r = parseCsv(t.replace(/^﻿/, '')), h = r[0].map(x => x.trim()); return r.slice(1).filter(x => x[0]).map(x => Object.fromEntries(h.map((k, i) => [k, (x[i] || '').trim()]))); };

const VERDICT = { 'Exclude': 'exclude', 'Approve with fix-by': 'approve_with_fix_by', 'No issues': 'no_issues', 'SecOps review': 'secops_review' };
const RESULT = { 'Blocker': 'blocker', 'Fix-by': 'fix_by', "Can't tell": 'cant_tell' };
const STATUS = { 'Open': 'Open', 'Not in latest check': 'Not reproduced on re-run', 'Fixing': 'Fixing', 'Fixed – awaiting SecOps': 'Fixed – awaiting SecOps', 'Verified': 'Verified', 'Risk accepted': 'Risk accepted' };
const IMPACTS = ['critical', 'high', 'medium', 'low', 'none'];
const isoDate = (s) => { const m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null; };

export function buildFindings(sheet, registerIds, prev) {
  const F = tab(sheet.findings), S = tab(sheet.checks), I = tab(sheet.ingest), left = [], notes = [];
  const known = (id) => registerIds.has(id);

  // ── Self-checks: every report Grove Lite imported, for an app on the register ──
  const checks = [];
  I.forEach((r, n) => {
    let d = null; try { d = JSON.parse(r['Data block as received']); } catch { /* no data block */ }
    const id = r['App ID'], file = r['File name'];
    if (!/^Imported/.test(r.Outcome) || !d) return left.push(`Report ${file}: ${r.Outcome}${r.Message ? ' — ' + r.Message : ''}`);
    if (!known(id)) return left.push(`Report ${file}: its app is not on the register (${id})`);
    // The same test Grove applies to an upload: a data block without a verdict and a findings list is not a usable report.
    if (!d.suggested_verdict || !Array.isArray(d.findings)) return left.push(`Report ${file} (${id}): its data block is not in the check's format (no verdict or findings list), so it is not a usable report`);
    const row = S.find(s => s['App ID'] === id && s.Report === file);          // the Security checks tab, when this is the app's current report
    const runDate = isoDate(r['Run date']) || isoDate(d.run_date) || (row && isoDate(row['Check date']));
    if (!runDate) return left.push(`Report ${file}: no run date`);
    const verdict = d.suggested_verdict || (row && VERDICT[row.Verdict.replace(/^[^A-Za-z]+/, '')]) || '';
    const count = (k, col) => Number.isFinite(+d.counts?.[k]) ? +d.counts[k] : row ? +row[col] || 0 : (d.findings || []).filter(f => f.result === k).length;
    checks.push({
      n, app: id, file, check_version: String(d.check_version || d.version || row?.['Check version'] || ''), run_date: runDate,
      run_by: d.run_by || row?.['Run by'] || '', mode: d.mode || '', verdict, urgent: !!(d.urgent_exposure ?? d.urgent),
      counts: { blocker: count('blocker', 'Blockers'), fix_by: count('fix_by', 'Fix-by items'), cant_tell: count('cant_tell', "Can't tell"), note: count('note', 'Notes'),
        dpo: Number.isFinite(+d.counts?.dpo) ? +d.counts.dpo : d.findings.filter(f => f.dpo || /^\[DPO\]/.test(f.rule || '')).length },
      checked: d.checked && typeof d.checked === 'object' ? d.checked : {}, checks: Object.fromEntries(Object.entries(d.checks || {}).filter(([, v]) => typeof v === 'string')), summary: d.plain_summary || d.in_plain_words || row?.['In plain words'] || '',
      next_steps: Array.isArray(d.next_steps) ? d.next_steps : [], mismatches: Array.isArray(d.register_mismatches) ? d.register_mismatches : [],
      cant_tell: Array.isArray(d.cant_tell) ? d.cant_tell : [], personal_data: d.personal_data && typeof d.personal_data === 'object' ? d.personal_data : { level: 'none' },
      notes_answers: Array.isArray(d.agent_notes_answers) ? d.agent_notes_answers : [],
      uploaded_by: d.run_by || row?.['Run by'] || '', uploaded_on: isoDate(r['Logged at']) || runDate, reported: d.findings || [],
    });
  });
  // Oldest first, so the newest run of an app is its current one, as in Grove.
  checks.sort((a, b) => a.run_date.localeCompare(b.run_date) || a.n - b.n);
  const scOf = (app) => checks.filter(c => c.app === app), latest = (app) => scOf(app).at(-1);

  // The Security checks tab must agree with what was just built: one current report per app.
  for (const s of S) {
    const id = s['App ID'];
    if (!known(id)) { left.push(`Security checks row "${s.App}": its app is not on the register (${id})`); continue; }
    if (s.Verdict === 'Missing') { notes.push(`${id} ${s.App}: the tab says Missing (no usable report). Nothing to bring; Grove works out Missing itself.`); continue; }
    const cur = latest(id);
    if (!cur) { left.push(`Security checks row ${id}: no imported report found for ${s.Report}`); continue; }
    if (cur.file !== s.Report) notes.push(`${id}: the tab names ${s.Report} as current; the newest run in the Ingest log is ${cur.file}. Grove will treat the newest run as current.`);
    const v = VERDICT[s.Verdict.replace(/^[^A-Za-z]+/, '')];
    if (v && cur.file === s.Report && v !== cur.verdict) notes.push(`${id}: the tab's verdict is ${v}; the report says ${cur.verdict}. The report's is kept.`);
  }

  // ── Findings: the Findings tab, row for row ──
  const findings = []; const numOf = prev?.numbers || {}; let nextNum = Math.max(0, ...Object.values(numOf)) + 1;
  for (const f of F) {
    const id = f['App ID'], line = `Finding "${f.Finding.slice(0, 70)}" (${id})`;
    if (!known(id)) { left.push(`${line}: its app is not on the register`); continue; }
    const result = RESULT[f.Result], status = STATUS[f['[SecOps] Status']];
    if (!result) { left.push(`${line}: result "${f.Result}" is not one Grove has`); continue; }
    if (!status) { left.push(`${line}: status "${f['[SecOps] Status']}" is not one Grove has`); continue; }
    const mine = scOf(id), last = mine.find(c => c.file === f.Report) || mine.filter(c => c.run_date === isoDate(f['Last seen in check'])).at(-1) || null;
    const first = mine.find(c => c.run_date === isoDate(f['Found on'])) || last;
    // The report's own copy of this finding, for the evidence and the DPO flag the tab does not carry.
    const inReport = [last, ...mine.slice().reverse()].filter(Boolean).flatMap(c => c.reported).find(x => `${id}|${x.check}|${norm(x.title)}` === f.Key || norm(x.title) === norm(f.Finding));
    const m = f.Impact.match(/^(if confirmed:\s*)?(critical|high|medium|low|none)?$/i), reported = (m?.[2] || inReport?.impact_if_confirmed || inReport?.impact || '').toLowerCase();
    const dpo = /^\[DPO\]/.test(f['Sprout rule']) || !!inReport?.dpo;
    // Grove's rule: every DPO finding is critical; otherwise the report's rating, and never "none" for a finding that is not a note.
    const impact = dpo ? 'critical' : IMPACTS.includes(reported) && reported !== 'none' ? reported : 'low';
    const extra = f['[SecOps] Status notes'].split('\n').map(x => x.trim()).filter(x => x && !/^Fix-by date from SLA \(\w+\)$/.test(x));
    if (f['[SecOps] Document link']) extra.push(`Document link: ${f['[SecOps] Document link']}`);
    if (f['[SecOps] Verified by']) extra.push(`Verified by: ${f['[SecOps] Verified by']}`);
    const key = f.Key || `${id}|${f.Check}|${norm(f.Finding)}`;
    if (!numOf[key]) numOf[key] = nextNum++;
    findings.push({
      num: numOf[key], app: id, key, first: first?.file || null, last: last?.file || null, fid: inReport?.id || '', check_code: f.Check, title: f.Finding,
      result, impact, if_confirmed: result === 'cant_tell', report_impact: reported, rule: f['Sprout rule'] || 'none', dpo,
      evidence: inReport?.evidence || '', fix: f.Fix, deadline: isoDate(f['[SecOps] Fix-by date']), status,
      found_on: isoDate(f['Found on']) || first?.run_date || null, comment: extra.length ? `From Grove Lite: ${extra.join(' · ')}` : null,
    });
    if (!last) notes.push(`${line}: its report (${f.Report}) was not imported, so it has no "last seen" check.`);
    if (!inReport) notes.push(`${line}: not found in a report's data block, so it has no evidence text.`);
  }
  return { checks, findings, left, notes, numbers: numOf, tabs: { findings: F.length, checks: S.length, ingest: I.length } };
}

function sql(b, date) {
  const { checks, findings } = b, max = Math.max(0, ...Object.values(b.numbers));
  const C = ['app', 'file', 'check_version', 'run_date', 'run_by', 'mode', 'verdict', 'urgent', 'counts', 'checked', 'checks', 'summary', 'next_steps', 'mismatches', 'cant_tell', 'personal_data', 'notes_answers', 'uploaded_by', 'uploaded_on'];
  const cv = (c) => `(${c.n}, ${q(c.app)}, ${q(c.file)}, ${q(c.check_version)}, date ${q(c.run_date)}, ${q(c.run_by)}, ${q(c.mode)}, ${q(c.verdict)}, ${c.urgent}, ${j(c.counts)}, ${j(c.checked)}, ${j(c.checks)}, ${q(c.summary)}, ${j(c.next_steps)}, ${j(c.mismatches)}, ${j(c.cant_tell)}, ${j(c.personal_data)}, ${j(c.notes_answers)}, ${q(c.uploaded_by)}, date ${q(c.uploaded_on)})`;
  const fv = (f) => `(${f.num}, ${q(f.app)}, ${q(f.first)}, ${q(f.last)}, ${q(f.fid)}, ${q(f.key)}, ${q(f.check_code)}, ${q(f.title)}, ${q(f.result)}, ${q(f.impact)}, ${f.if_confirmed}, ${q(f.report_impact)}, ${q(f.rule)}, ${f.dpo}, ${q(f.evidence)}, ${q(f.fix)}, ${f.deadline ? 'date ' + q(f.deadline) : 'null::date'}, ${q(f.status)}, ${f.found_on ? 'timestamptz ' + q(f.found_on) : 'now()'}, ${q(f.comment)})`;
  const open = findings.filter(f => f.status !== 'Not reproduced on re-run');
  return `-- Grove v2: self-checks and findings from Grove Lite (the sheet's Security checks, Findings and Ingest log), as read on ${date}.
-- ${checks.length} self-checks on ${new Set(checks.map(c => c.app)).size} apps · ${findings.length} findings (${findings.filter(f => f.dpo).length} DPO, ${findings.filter(f => !f.dpo).length} Security).
-- Made by supabase/tools/register-import/build-findings.mjs. Run by hand in the SQL editor, after migration 31.
-- It writes only to reg_self_checks, reg_findings and reg_finding_comments. It reads reg_apps to find each app's Grove ID.
-- A full refresh of what came from Grove Lite: its earlier rows are replaced, finding numbers are kept.
-- It stops, changing nothing, if a finding from Grove Lite was changed in Grove since, or if an app is missing.

begin;

do $$
begin
  if exists (select 1 from reg_findings where source = 'grove_lite' and (updated_at <> created_at or confirmed or status in ('Fixing', 'Fixed – awaiting SecOps', 'Verified', 'Risk accepted') or dpo_decision <> 'Pending'))
     or exists (select 1 from reg_finding_comments c join reg_findings f on f.id = c.finding where f.source = 'grove_lite' and not c.auto) then
    raise exception 'A finding from Grove Lite has been worked on in Grove. Refreshing would overwrite it, so nothing was changed.';
  end if;
  if exists (select 1 from reg_findings where source <> 'grove_lite' and id <= ${max}) then
    raise exception 'A finding made in Grove already has a number this import needs. Nothing was changed.';
  end if;
end $$;

delete from reg_findings where source = 'grove_lite';        -- their comments go with them
delete from reg_self_checks where source = 'grove_lite';

create temp table _sc on commit drop as
select * from (values
  ${checks.map(cv).join(',\n  ')}
) v(n, ${C.join(', ')});

create temp table _f on commit drop as
select * from (values
  ${findings.map(fv).join(',\n  ')}
) v(num, app, first_file, last_file, fid, key, check_code, title, result, impact, if_confirmed, report_impact, rule, dpo, evidence, fix, deadline, status, found_at, comment);

-- Each row names its app by team ID; Grove links by Grove ID, also for an app that has moved teams since.
create temp table _app on commit drop as
select x.id, (select a.gid from reg_apps a where a.team_id = x.id or x.id = any(a.former_ids) order by (a.team_id = x.id) desc limit 1) gid
from (select app id from _sc union select app from _f) x;

do $$
declare missing text;
begin
  select string_agg(id, ', ') into missing from _app where gid is null;
  if missing is not null then raise exception 'These apps are not in Grove, so nothing was changed: %', missing; end if;
end $$;

insert into reg_self_checks (${C.join(', ')}, source)
select a.gid, ${C.slice(1).map(c => 's.' + c).join(', ')}, 'grove_lite'
from _sc s join _app a on a.id = s.app order by s.run_date, s.n;

insert into reg_findings (id, app, first_seen, last_seen, fid, key, check_code, title, result, impact, if_confirmed, report_impact, rule, dpo, evidence, fix, deadline, status, source, created_by, created_at, updated_by, updated_at)
select f.num, a.gid,
  (select s.id from reg_self_checks s where s.app = a.gid and s.file = f.first_file),
  (select s.id from reg_self_checks s where s.app = a.gid and s.file = f.last_file),
  f.fid, f.key, f.check_code, f.title, f.result, f.impact, f.if_confirmed, f.report_impact, f.rule, f.dpo, f.evidence, f.fix, f.deadline, f.status,
  'grove_lite', 'Grove Lite', f.found_at, 'Grove Lite', f.found_at
from _f f join _app a on a.id = f.app order by f.num;

insert into reg_finding_comments (finding, author, body, auto)
select f.num, 'Grove', f.comment, true from _f f where f.comment is not null order by f.num;

-- New findings made in Grove take the numbers after these.
select setval('reg_finding_seq', greatest(${max}, (select coalesce(max(id), 0) from reg_findings)));

commit;

-- The result to check. Each pair should be equal.
select
  (select count(*) from reg_self_checks where source = 'grove_lite') as self_checks, ${checks.length} as self_checks_expected,
  (select count(distinct app) from reg_self_checks where source = 'grove_lite') as apps_with_a_check, ${new Set(checks.map(c => c.app)).size} as apps_expected,
  (select count(*) from reg_findings where source = 'grove_lite') as findings, ${findings.length} as findings_expected,
  (select count(*) from reg_findings where source = 'grove_lite' and dpo) as dpo_findings, ${findings.filter(f => f.dpo).length} as dpo_expected,
  (select count(*) from reg_findings where source = 'grove_lite' and status = 'Open') as open_findings, ${open.length} as open_expected,
  (select string_agg(r || ' ' || c, ' · ') from (select result r, count(*) c from reg_findings where source = 'grove_lite' group by 1 order by 2 desc) x) as by_result,
  (select count(*) from reg_findings where source = 'grove_lite' and last_seen is null) as findings_without_a_check,
  (select 'F-' || lpad(min(id)::text, 4, '0') || ' to F-' || lpad(max(id)::text, 4, '0') from reg_findings where source = 'grove_lite') as numbers;
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
  const date = opt('--date') || new Date().toISOString().slice(0, 10), since = opt('--since'), out = opt('--out'), reg = opt('--register'), file = args[0];
  if (!file) { console.error('Usage: node build-findings.mjs <checks-findings-sheet.json> [--date YYYY-MM-DD] [--since <findings-baseline.json>] [--register <baseline.json>] [--out <folder>]'); process.exit(1); }
  const dir = out ? path.resolve(out) : path.join(root, 'data/register-import', date);
  const register = JSON.parse(fs.readFileSync(reg || path.join(dir, 'baseline.json'), 'utf8'));
  const prev = since ? JSON.parse(fs.readFileSync(since, 'utf8')) : null;
  const b = buildFindings(JSON.parse(fs.readFileSync(file, 'utf8')), new Set(register.apps.map(a => a.team_id)), prev);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'findings-import.sql'), sql(b, date));
  fs.writeFileSync(path.join(dir, 'findings-rollback.sql'), `-- Removes every self-check and finding that came from Grove Lite. Rows made in Grove stay.
-- CAREFUL: this also throws away anything done to those findings in Grove since.
begin;
delete from reg_findings where source = 'grove_lite';
delete from reg_self_checks where source = 'grove_lite';
commit;
select (select count(*) from reg_findings) as findings_left, (select count(*) from reg_self_checks) as self_checks_left;
`);
  fs.writeFileSync(path.join(dir, 'findings-baseline.json'), JSON.stringify({ date, since: prev?.date || null, numbers: b.numbers, checks: b.checks.map(({ reported, ...c }) => c), findings: b.findings }, null, 1));
  const by = (a, f) => Object.entries(a.reduce((m, x) => (m[x[f]] = (m[x[f]] || 0) + 1, m), {})).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
  const was = prev ? new Set(prev.findings.map(f => f.key)) : null, now = new Set(b.findings.map(f => f.key));
  fs.writeFileSync(path.join(dir, 'FINDINGS-SUMMARY.md'), `# Self-checks and findings from Grove Lite, sheet as read on ${date}

**${b.checks.length} self-checks on ${new Set(b.checks.map(c => c.app)).size} apps · ${b.findings.length} findings: ${b.findings.filter(f => f.dpo).length} DPO and ${b.findings.filter(f => !f.dpo).length} Security.**
The sheet had ${b.tabs.findings} findings, ${b.tabs.checks} rows in Security checks and ${b.tabs.ingest} rows in the Ingest log.
${prev ? `\nCompared with the import of ${prev.date}: ${b.findings.filter(f => !was.has(f.key)).length} new findings, ${prev.findings.filter(f => !now.has(f.key)).length} no longer in the sheet, ${b.findings.filter(f => { const o = prev.findings.find(x => x.key === f.key); return o && (o.status !== f.status || o.deadline !== f.deadline || o.result !== f.result || o.impact !== f.impact); }).length} with a changed status, date or rating.\n` : ''}
## Counts to check against the result of findings-import.sql
- Findings by result: ${by(b.findings, 'result')}
- Findings by status: ${by(b.findings, 'status')}
- Findings by impact in Grove: ${by(b.findings, 'impact')}
- Self-checks by verdict: ${by(b.checks, 'verdict')}
- Finding numbers: F-${String(Math.min(...b.findings.map(f => f.num))).padStart(4, '0')} to F-${String(Math.max(...b.findings.map(f => f.num))).padStart(4, '0')}

## How the sheet's values became Grove's
- **DPO** is a finding whose Sprout rule starts with [DPO], or that its report flags. Grove rates every DPO finding critical; the report's own rating is kept beside it.
- **Fix-by date** is the sheet's date, carried over as it is. None is marked confirmed, because the sheet's notes say each came from the SLA; SecOps confirms them in Grove.
- **Status** "Not in latest check" becomes "Not reproduced on re-run". "Open" stays Open.
- **Evidence** is not in the Findings tab. It comes from the same finding in the report's data block (Ingest log).
- **Self-checks** come from the report data in the Ingest log, so every imported report is kept, not only each app's current one.
- **Notes** (findings a report rated "note") are not in the Findings tab and were not brought in. Each self-check still shows how many it had.

## Left out (${b.left.length})
${b.left.map(x => '- ' + x).join('\n') || '- Nothing'}

## Worth a look (${b.notes.length})
${b.notes.map(x => '- ' + x).join('\n') || '- Nothing'}
`);
  console.log(`${b.checks.length} self-checks, ${b.findings.length} findings (${b.findings.filter(f => f.dpo).length} DPO). Left out ${b.left.length}, notes ${b.notes.length}.\nWritten to ${dir}`);
}
