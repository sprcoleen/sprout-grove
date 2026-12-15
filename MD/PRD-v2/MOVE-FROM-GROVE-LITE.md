# Grove v2: moving from Grove Lite

Part of the [Grove v2 PRD](PRD-v2.md) (its §10.1). Section numbers such as §4.2 refer to the PRD.

Grove takes over as soon as it is ready and then replaces Grove Lite. The move is a one-time import, rehearsed first.

| Step | What happens | Who |
|---|---|---|
| 1. Agree the date | Pick a cutover day with Grove Lite's owner and SecOps. Avoid the last week of a review window. | Product owner |
| 2. List what moves | The register rows, every self-check report (the files and their results), every finding with its number, status, fix-by date and comments, and every review decision. | Product, SecOps |
| 3. Users and roles | Build the user list from the owners and backups on the register, plus the SecOps and team lead names. Admin enters roles on the Users tab. | Admin |
| 4. Map the fields | Each Grove Lite column to a Grove field. Every app gets a Grove ID; its team ID and its finding numbers are kept as they are. "Excluded" becomes "Fixes required". | Build |
| 5. Rehearse | Import a copy into a test database. Compare counts with Grove Lite (apps, reports, findings, open findings per app) and spot-check ten apps by hand. Fix the mapping and repeat until the counts match. | Build, SecOps |
| 6. Freeze Grove Lite | On cutover day, stop edits and uploads in Grove Lite and tell owners. | Grove Lite's owner |
| 7. Import and check | Run the real import, repeat the count comparison, and have SecOps confirm their open queue looks the same. | Build, SecOps |
| 8. Switch over | Point the check file and the links to Grove. Keep Grove Lite read-only as the archive and as the way back. | SecOps |

Rules for the import:

- **Nothing is retyped.** The import reads Grove Lite's data as exported; it does not change Grove Lite or the sheet.
- **Safety switch for cutover.** If owners struggle with the Grove ID after the move, Admin can set reports to accept *Grove ID or team ID* (§4.2) without a code change.
- **Earlier reports keep their team ID.** Reports made under Grove Lite are named by team ID and are imported as they are. Each app records the day it was moved (`ported_on`); after that day its new reports must use the Grove ID.
- **Deadlines carry over as they are.** A fix-by date SecOps already confirmed stays confirmed, including mid-cycle.
- **Rows that don't fit are listed, not dropped.** An app with no owner, an unknown team or a finding with no app goes on an exceptions list for SecOps to settle before cutover.
- **Way back.** If the checks in step 7 fail, Grove Lite is unfrozen and the import is repeated another day.

## The register import (trial load, 15 Dec 2026)

The Register tab is imported with `supabase/tools/register-import/`. The files it makes hold real names, so they live in `data/register-import/<date>/`, which is not committed.

| Step | Command or action |
|---|---|
| Get the tab | Save the Register tab as CSV (File → Download → CSV with the Register tab open) |
| Build | `node supabase/tools/register-import/build.mjs <sheet.csv> --date <today>` writes `import.sql`, `rollback.sql`, `SUMMARY.md` and `baseline.json` |
| Rehearse | `node supabase/tools/register-import/rehearse.mjs data/register-import/<date>` (throwaway database only) |
| Run | Paste `import.sql` into the Supabase SQL editor. The result row must show imported = expected and no skipped ID |
| Re-sync later | Build again from a fresh CSV with `--since data/register-import/<earlier date>/baseline.json`. It writes `update.sql` and a summary of new apps, changed cells and apps no longer in the sheet |

What was decided for this load (product owner, 15 Dec 2026):

- **Team** comes from the sheet's Team column, because that decides which team lead can edit. Team IDs keep the prefix they have, so thirteen `TECH-` apps sit in other teams. New team codes: `ALL` Alliance, `POPS` PeopleOps, `EXCOM`, `FIN`, `SOL` SolCon, `MKT`. `APP-01` has no team in the sheet and goes to a holding team `APP` until someone places it.
- **Owners** are names in the sheet. The import fills the email where exactly one person who has signed in to Grove has that name; the rest are listed in the result for an Admin to fill in. Until then those apps do not show under anyone's My apps.
- **Wording** is renamed only where it means exactly the same (the list is `RENAME` in `build.mjs`). Everything else comes in word for word, including values the forms do not offer.
- **Not imported:** fix-by date and self-check (Grove derives them), and the Security checks, Findings and Ingest log tabs (no tables yet).
- **A re-sync never overwrites Grove.** A cell is updated only while Grove still holds the value that was imported; anything else is left alone and named in the result. An app removed from the sheet is listed and left in Grove.

## Self-checks and findings (built 15 Dec 2026)

After migration 31, `build-findings.mjs` brings over the sheet's Security checks and Findings tabs, using the report data in the Ingest log for what those tabs do not carry.

| Step | Command or action |
|---|---|
| Get the tabs | Save the Findings, Security checks and Ingest log tabs as CSV text in one JSON file: `{ "findings": "...", "checks": "...", "ingest": "..." }` |
| Build | `node supabase/tools/register-import/build-findings.mjs <file.json> --date <today>`, with `--since <earlier findings-baseline.json>` on a refresh so finding numbers are kept |
| Rehearse | `node supabase/tools/register-import/rehearse-findings.mjs data/register-import/<date>` |
| Run | Migration 31 once, then `findings-import.sql`, in the SQL editor. Each pair in the result row must be equal |

How the sheet's values become Grove's:

- **A finding is DPO** when its Sprout rule starts with `[DPO]` or its report flags it. Grove rates every DPO finding critical (PRD §3.3); the report's own rating is kept beside it.
- **Fix-by dates carry over as they are**, none marked confirmed: the sheet's notes say each came from the SLA. For a DPO finding this means a critical rating with the sheet's later date, until SecOps confirms or changes it.
- **"Not in latest check"** becomes *Not reproduced on re-run*.
- **Evidence** comes from the same finding in the report's data block; the Findings tab has no evidence column.
- **Every imported report becomes a self-check**, not only each app's current one. A report whose data block has no verdict or findings list is not usable, as on upload.
- **Notes** (findings a report rated "note") are not in the Findings tab and are not brought in.
- **Finding numbers** are new, F-0001 onwards in the sheet's order: the sheet has none. A refresh keeps them.
- **Rows that don't fit are listed, not dropped**: `FINDINGS-SUMMARY.md` names every report and finding left out and why.
- **A refresh replaces what came from Grove Lite** and refuses to run once any of it has been worked on in Grove.

Still to settle for the import: whether report files are copied into Grove's own storage or left in the Drive folder and linked; how long Grove Lite stays readable afterwards; and who can export from Grove Lite (the Drive connector reads only the first rows of each tab, so the export has to be done by its owner).
