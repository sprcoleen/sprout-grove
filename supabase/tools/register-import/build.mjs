// Grove v2: turns a CSV of the register sheet's "Register" tab into SQL for the Supabase SQL editor.
//
//   First import:   node supabase/tools/register-import/build.mjs <sheet.csv> --date 2026-12-15
//   Later re-sync:  node supabase/tools/register-import/build.mjs <new-sheet.csv> --date 2026-12-22 --since data/register-import/2026-12-15/baseline.json
//
// It writes into data/register-import/<date>/ (not committed: real names and internal links):
//   sheet.csv      the sheet exactly as it was read
//   baseline.json  every app as it was sent to Grove. The next re-sync compares the sheet against this.
//   SUMMARY.md     what was imported or what changed, in plain words
//   import.sql     (first import) or  update.sql  (re-sync)  — run by hand in the SQL editor
//   rollback.sql   (first import only)
//
// A re-sync never overwrites a change made in Grove: each update applies only while Grove still holds
// the value that was imported. Anything it leaves alone is listed in the result of update.sql.
// This script reads files and writes files. It never connects to a database or to the sheet.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

// Team column in the sheet → team code in Grove. Team IDs keep the prefix they have in the sheet.
export const TEAMS = {
  'CSM': ['CSM', 'CSM'], 'Implementation': ['IMP', 'Implementation'], 'TechCon': ['TC', 'TechCon'], 'Tech': ['TECH', 'Tech'],
  'MPS': ['MPS', 'MPS'], 'CA': ['CA', 'CA'], 'Alliance': ['ALL', 'Alliance'], 'PeopleOps': ['POPS', 'PeopleOps'],
  'ExCom': ['EXCOM', 'ExCom'], 'Finance': ['FIN', 'Finance'], 'SolCon': ['SOL', 'SolCon'], 'Marketing': ['MKT', 'Marketing'],
  '': ['APP', 'No team yet (blank in the sheet)'],
};
// Only wording that means exactly the same thing is renamed. Everything else comes in word for word.
export const RENAME = {
  runs: { 'Google Workspace (Apps Script)': 'Google Apps Script (Sprout account)', 'Vercel, Sprout team': 'Vercel, Sprout account' },
  data: { 'Business data (clients, finance, sales)': 'Client business data (clients, finance, sales)' },
  review: { 'Excluded (fixes required)': 'Fixes required', '': 'Not started' },
  link_check: { '': 'Not checked' },
};
const ALLOWED = {
  priority: ['Critical', 'High', 'Standard', 'Retire / confirm'],
  review: ['Not started', 'In review', 'Approved', 'Approved + fix-by', 'Fixes required', 'Retired'],
  link_check: ['Not checked', 'Login required', 'Exposed', 'Not reachable'],
};
// Sheet header → Grove column. Fix-by date and Self-check are not imported: Grove works them out from findings.
const COLS = {
  'ID': 'team_id', 'App': 'name', 'Priority': 'priority', 'Team': 'team', 'Owner': 'owner_name', 'Still in use?': 'in_use',
  'Used by': 'used_by', 'Where it runs': 'runs', 'Link': 'link', 'Backend and sign-in': 'backend', 'Data it touches': 'data',
  'Sends data to AI?': 'ai', 'Connects to': 'connects', '[SecOps] Link check': 'link_check', '[SecOps] Review status': 'review', 'Agent notes': 'secops_notes',
};
export const FIELDS = ['name', 'team', 'priority', 'owner_name', 'in_use', 'used_by', 'runs', 'link', 'backend', 'data', 'ai', 'connects', 'link_check', 'review', 'secops_notes'];

export function parseCsv(t) {
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; }
    else if (ch !== '\r') c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows;
}

// Sheet rows → apps as Grove will hold them. Returns { apps, problems, renamed }.
export function normalise(csvText) {
  const rows = parseCsv(csvText.replace(/^﻿/, '')), head = rows[0].map(h => h.trim());
  const missing = Object.keys(COLS).filter(h => !head.includes(h));
  if (missing.length) throw new Error('The sheet is missing these columns: ' + missing.join(', '));
  const problems = [], renamed = {}, apps = [], seen = new Set();
  rows.slice(1).forEach((row, i) => {
    const raw = Object.fromEntries(Object.entries(COLS).map(([h, k]) => [k, (row[head.indexOf(h)] || '').trim()]));
    if (!raw.team_id && !raw.name) return;
    const line = `row ${i + 2} (${raw.team_id || 'no ID'})`;
    if (!/^[A-Z]{2,5}-\d+$/.test(raw.team_id)) return problems.push(`${line}: the ID is not a team ID`);
    if (seen.has(raw.team_id)) return problems.push(`${line}: the ID is used twice`);
    if (!raw.name) return problems.push(`${line}: no app name`);
    if (!TEAMS[raw.team]) return problems.push(`${line}: team "${raw.team}" has no code in build.mjs`);
    seen.add(raw.team_id);
    const a = { n: apps.length + 1, ...raw, team: TEAMS[raw.team][0] };
    for (const [f, map] of Object.entries(RENAME)) if (a[f] in map) {
      const k = `${f}: "${a[f] || '(blank)'}" → "${map[a[f]]}"`; renamed[k] = (renamed[k] || 0) + 1; a[f] = map[a[f]];
    }
    for (const [f, ok] of Object.entries(ALLOWED)) if (!ok.includes(a[f])) return problems.push(`${line}: ${f} "${a[f]}" is not a value Grove accepts`);
    // A note in brackets after the owner's name goes to SecOps notes, so the name can be matched to a sign-in.
    const m = a.owner_name.match(/^(.*?)\s*\((.+)\)\s*$/);
    if (m) { a.secops_notes = `${a.secops_notes}${a.secops_notes ? ' ' : ''}Owner as written in the sheet: ${a.owner_name}.`; a.owner_name = m[1]; }
    apps.push(a);
  });
  return { apps, problems, renamed };
}

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const WHO = `(select lower(trim(display_name)) k, min(lower(email)) email from profiles
       where coalesce(email, '') <> '' and coalesce(display_name, '') <> '' group by 1 having count(*) = 1)`;

function teamsSql(apps) {
  const used = Object.values(TEAMS).filter(([code]) => apps.some(a => a.team === code));
  // Each team's counter moves past the highest number already used with its code, so a new app never gets an old ID.
  const next = used.map(([code]) => [code, Math.max(0, ...apps.filter(a => a.team_id.startsWith(code + '-')).map(a => +a.team_id.split('-')[1])) + 1]);
  return `insert into reg_teams (code, name, created_by) values\n  ${used.map(([c, n]) => `(${q(c)}, ${q(n)}, 'system')`).join(',\n  ')}\non conflict (code) do nothing;\n
update reg_teams t set next_num = greatest(t.next_num, v.n)
from (values ${next.map(([c, n]) => `(${q(c)}, ${n})`).join(', ')}) v(code, n) where t.code = v.code and t.next_num < v.n;\n`;
}

// Adds apps. An ID that is already in Grove, now or before a team move, is skipped and never overwritten.
function insertSql(apps, date) {
  if (!apps.length) return '';
  const cols = ['team_id', ...FIELDS];
  return `with src (n, ${cols.join(', ')}) as (values\n  ${apps.map(a => `(${a.n}, ${cols.map(c => q(a[c])).join(', ')})`).join(',\n  ')}
), who as ${WHO}
insert into reg_apps (${cols.join(', ')}, owner_email, ported_on)
select ${cols.map(c => 's.' + c).join(', ')}, coalesce(w.email, ''), date ${q(date)}
from src s left join who w on w.k = lower(s.owner_name)
where not exists (select 1 from reg_apps a where a.team_id = s.team_id or s.team_id = any(a.former_ids))
order by s.n;\n`;
}

const count = (apps, f) => Object.entries(apps.reduce((m, a) => (m[a[f] || '(blank)'] = (m[a[f] || '(blank)'] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
const tally = (apps, f) => count(apps, f).map(([k, v]) => `${k} ${v}`).join(' · ');

function firstImport(apps, renamed, date, dir) {
  const sql = `-- Grove v2: one-time import of the register sheet, as read on ${date}. ${apps.length} apps.
-- Made by supabase/tools/register-import/build.mjs. Run by hand in Supabase Dashboard → SQL Editor.
-- It only adds rows to reg_teams and reg_apps. It touches no Grove v1 table (it reads profiles to find owners' emails).
-- One transaction: if anything fails, nothing is added. Safe to run twice: an ID already in Grove is skipped.
-- To undo it: rollback.sql in the same folder.

begin;

${teamsSql(apps)}
${insertSql(apps, date)}
commit;

-- The result to check. imported should equal expected.
select
  (select count(*) from reg_apps where ported_on = date ${q(date)}) as imported,
  ${apps.length} as expected,
  (select string_agg(p || ' ' || c, ' · ') from (select priority p, count(*) c from reg_apps where ported_on = date ${q(date)} group by 1 order by 2 desc) x) as by_priority,
  (select string_agg(p || ' ' || c, ' · ') from (select review p, count(*) c from reg_apps where ported_on = date ${q(date)} group by 1 order by 2 desc) x) as by_review,
  (select string_agg(p || ' ' || c, ' · ') from (select team p, count(*) c from reg_apps where ported_on = date ${q(date)} group by 1 order by 2 desc) x) as by_team,
  (select count(*) from reg_apps where ported_on = date ${q(date)} and owner_email = '') as apps_without_owner_email,
  (select string_agg(distinct owner_name, ', ') from reg_apps where ported_on = date ${q(date)} and owner_email = '') as owners_to_fill_in,
  -- IDs from the sheet that were not added because an app made in Grove already has, or had, that team ID.
  (select string_agg(v.id, ', ') from (values ${apps.map(a => `(${q(a.team_id)})`).join(', ')}) v(id)
    where exists (select 1 from reg_apps a where (a.team_id = v.id or v.id = any(a.former_ids)) and a.ported_on is distinct from date ${q(date)})) as skipped_id_already_in_grove;
`;
  fs.writeFileSync(path.join(dir, 'import.sql'), sql);
  fs.writeFileSync(path.join(dir, 'rollback.sql'), `-- Undoes import.sql of ${date}: removes the apps it added. Teams stay (they may be in use by now).
-- CAREFUL: this also throws away anything owners or SecOps changed on those apps in Grove since the import.
begin;
delete from reg_apps where ported_on = date ${q(date)} and created_by = 'system';
commit;
select count(*) as apps_left_from_this_import from reg_apps where ported_on = date ${q(date)};
`);
  const owners = count(apps, 'owner_name');
  fs.writeFileSync(path.join(dir, 'SUMMARY.md'), `# Register import, sheet as read on ${date}

**${apps.length} apps** from the sheet's Register tab. The exact rows are in \`baseline.json\`; the sheet as read is \`sheet.csv\`.
Next time, compare a fresh copy of the sheet against this with \`--since ${path.relative(root, path.join(dir, 'baseline.json')).replace(/\\/g, '/')}\`.

## Counts to check against the result of import.sql
- By priority: ${tally(apps, 'priority')}
- By review status: ${tally(apps, 'review')}
- By team: ${tally(apps, 'team')}

## Wording changed on the way in
${Object.entries(renamed).map(([k, v]) => `- ${k} (${v} apps)`).join('\n') || '- None'}
- An owner name with a note in brackets: the name is kept, the full text goes to SecOps notes (${apps.filter(a => /Owner as written in the sheet/.test(a.secops_notes)).length} apps)

## Brought in word for word, though Grove's forms do not offer the value
${['in_use', 'used_by', 'runs', 'backend', 'data', 'ai'].map(f => `- ${f}: ${tally(apps, f)}`).join('\n')}

## Not imported
- [SecOps] Fix-by date and [SecOps] Self-check: Grove works these out from findings.
- The Security checks, Findings and Ingest log tabs: Grove has no tables for them yet.
- What it does (purpose) and the backup person: the sheet has no such columns, so they are blank.

## Owners (${owners.length}). Emails are matched by name against people who have signed in to Grove.
${owners.map(([k, v]) => `- ${k} (${v})`).join('\n')}
`);
}

function resync(apps, old, date, sinceDate, dir) {
  const was = Object.fromEntries(old.map(a => [a.team_id, a])), now = Object.fromEntries(apps.map(a => [a.team_id, a]));
  const added = apps.filter(a => !was[a.team_id]), gone = old.filter(a => !now[a.team_id]);
  const chg = apps.flatMap(a => was[a.team_id] ? FIELDS.filter(f => a[f] !== was[a.team_id][f]).map(f => ({ id: a.team_id, f, old: was[a.team_id][f], new: a[f] })) : []);
  const upd = FIELDS.filter(f => chg.some(c => c.f === f)).map(f => f === 'owner_name'
    // A new owner name brings its own email, matched the same way as in the import.
    ? `update reg_apps a set owner_name = c.new, owner_email = coalesce((select w.email from ${WHO} w where w.k = lower(c.new)), '')
from _reg_sync c where c.field = 'owner_name' and c.apply and a.team_id = c.team_id;`
    : `update reg_apps a set ${f} = c.new from _reg_sync c where c.field = ${q(f)} and c.apply and a.team_id = c.team_id;`).join('\n');
  const sql = `-- Grove v2: re-sync from the register sheet, as read on ${date}, against the copy imported on ${sinceDate}.
-- ${added.length} new apps · ${chg.length} changed cells on ${new Set(chg.map(c => c.id)).size} apps · ${gone.length} apps no longer in the sheet (listed in SUMMARY.md, not touched).
-- Made by supabase/tools/register-import/build.mjs. Run by hand in Supabase Dashboard → SQL Editor.
-- A cell is updated only if Grove still holds the value that was imported. A cell someone changed in Grove is left alone
-- and listed in the result. Safe to run twice. It touches only reg_teams and reg_apps.

drop table if exists _reg_sync;
create temp table _reg_sync (team_id text, field text, old text, new text, grove_now text, apply boolean);

begin;

${teamsSql(apps)}
${chg.length ? `insert into _reg_sync (team_id, field, old, new) values\n  ${chg.map(c => `(${q(c.id)}, ${q(c.f)}, ${q(c.old)}, ${q(c.new)})`).join(',\n  ')};` : '-- No changed cells.'}
update _reg_sync c set grove_now = to_jsonb(a) ->> c.field from reg_apps a where a.team_id = c.team_id;
update _reg_sync set apply = (grove_now is not distinct from old);

${upd}

${insertSql(added, date) || '-- No new apps.'}
commit;

-- The result to check.
select
  (select count(*) from _reg_sync where apply) as cells_updated,
  (select count(*) from _reg_sync where grove_now is not distinct from new and not apply) as already_the_same,
  (select count(*) from reg_apps where ported_on = date ${q(date)}) as new_apps_added,
  ${added.length} as new_apps_expected,
  (select string_agg(team_id || ' ' || field || ': sheet now says "' || new || '", Grove has ' || coalesce('"' || grove_now || '"', 'no app with this ID'), E'\\n')
     from _reg_sync where not apply and grove_now is distinct from new) as left_alone_because_grove_changed;
`;
  fs.writeFileSync(path.join(dir, 'update.sql'), sql);
  const cut = (s) => { s = String(s).replace(/\s+/g, ' '); return s ? (s.length > 90 ? s.slice(0, 90) + '…' : s) : '(blank)'; };
  fs.writeFileSync(path.join(dir, 'SUMMARY.md'), `# Register re-sync, sheet as read on ${date}, compared with the copy imported on ${sinceDate}

**${added.length} new apps · ${chg.length} changed cells on ${new Set(chg.map(c => c.id)).size} apps · ${gone.length} no longer in the sheet.** ${apps.length} apps in the sheet now.
Running \`update.sql\` applies the new apps and the changed cells. A cell that was changed in Grove since the import is left alone.

## New apps
${added.map(a => `- ${a.team_id} ${a.name} · ${a.team} · ${a.owner_name} · ${a.priority}`).join('\n') || '- None'}

## No longer in the sheet (nothing is done to these in Grove)
${gone.map(a => `- ${a.team_id} ${a.name}`).join('\n') || '- None'}

## Changed cells
${chg.map(c => `- ${c.id} ${c.f}: "${cut(c.old)}" → "${cut(c.new)}"`).join('\n') || '- None'}
`);
  return { added: added.length, changed: chg.length, gone: gone.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
  const date = opt('--date') || new Date().toISOString().slice(0, 10), since = opt('--since'), out = opt('--out'), csv = args[0];
  if (!csv || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { console.error('Usage: node build.mjs <sheet.csv> [--date YYYY-MM-DD] [--since <baseline.json>] [--out <folder>]'); process.exit(1); }
  const text = fs.readFileSync(csv, 'utf8'), { apps, problems, renamed } = normalise(text);
  if (problems.length) { console.error('Nothing was written. Fix these in the sheet or in build.mjs first:\n  ' + problems.join('\n  ')); process.exit(1); }
  const dir = out ? path.resolve(out) : path.join(root, 'data/register-import', date);
  const prev = since ? JSON.parse(fs.readFileSync(since, 'utf8')) : null;
  fs.mkdirSync(dir, { recursive: true });
  if (path.resolve(csv) !== path.join(dir, 'sheet.csv')) fs.writeFileSync(path.join(dir, 'sheet.csv'), text);
  fs.writeFileSync(path.join(dir, 'baseline.json'), JSON.stringify({ date, since: prev?.date || null, apps }, null, 1));
  if (prev) console.log(`${apps.length} apps in the sheet.`, resync(apps, prev.apps, date, prev.date, dir));
  else { firstImport(apps, renamed, date, dir); console.log(`${apps.length} apps. Renamed:`, renamed); }
  console.log('Written to ' + dir);
}
