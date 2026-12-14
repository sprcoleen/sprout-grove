# Grove v2 — Product Requirements Document

**Product:** Grove — Sprout's register and approved list of team-built apps
**Owner:** Belle Asis · Sprout Product Team
**Status:** Draft for review — nothing built yet
**Branch:** `reimagine/grove-v2` (local only, not pushed)
**Drafted:** 2026-12-14 · **Revised:** 2026-12-14 (aligned to Grove Lite, see §1.1)
**Source material:** *Sprout App Security Self-Check* v1.3 (Technology Operations / SecOps); the *Team-built app register* Google Sheet (tabs: Start here, Register, Summary, Security checks, Findings, Ingest log); and **Grove Lite**, the Apps Script web app that now runs the register
**Prototype:** `src/v2/`, served at `?v=2` on made-up data

> This replaces the product model in [PRD.md](PRD.md). That file still describes
> what is live on `master` and stays as reference until v2 ships.

---

## 1. Why reimagine Grove

Grove v1 tracked AI projects through garden stages (Seedling → Thriving) with a
tier-based release gate. Since then, Technology Operations has built a different
and stricter process for the same population of apps:

1. Every **team-built app** (any app, tool, macro or agent a Sprout team built or deployed outside the core product) is listed in a **register**.
2. Owners of Critical and High apps run a **read-only security and privacy self-check** with Claude and hand in a report.
3. **SecOps** decides whether the app goes on the **approved list**. The **DPO** decides privacy items.
4. Apps found vulnerable are **excluded until fixed**, with fix deadlines set by impact.

The process started on a Google Sheet, a Drive folder and a script that ingests
uploaded reports (Grove Lite, §1.1, now sits in front of it). The sheet's pains:

| Pain today | Effect |
|---|---|
| Owners edit a wide spreadsheet with locked gray columns | Wrong cells edited, "not confirmed" values left in place, rows hard to find |
| Reports are dragged into a Drive folder; results appear "within about an hour" | No immediate feedback; a bad file name or broken JSON fails silently into an ingest log the owner never sees |
| Findings live in a separate tab filtered by App ID | Owners don't see their deadlines next to their app; SecOps can't see a queue |
| URGENT exposure relies on the owner emailing SecOps | The 48-hour and 72-hour clocks start when someone remembers |
| The DPO filters a tab by text prefix `[DPO]` | No dedicated view of personal data maps or breach-readiness facts |
| Grove v1 and the register describe the same apps twice, differently | Two sources of truth; Grove's is stale (100 of 106 projects stale in Aug 2026) |

**Grove v2 becomes the register.** One place where an owner keeps their app's row
current, hands in the self-check, sees and works their findings, and where SecOps
and the DPO review, decide and publish the approved list.

### 1.1 Grove Lite, and how v2 relates to it

Since the sheet, Technology Operations has put an Apps Script web app, **Grove Lite**,
in front of the register. It copies the old register on a schedule and gives staff
three screens (Dashboard, Apps, Findings), an app page, a guided upload and a
"Register an app" form. It already fixes several of the pains above, and it is the
process people are using today.

**v2 adopts Grove Lite's working model rather than inventing a different one.**
Reviewed 2026-12-14 as a signed-in staff user (screens only, not its script code):

| Grove Lite does this | v2 |
|---|---|
| One plain status per app: Act now · Needs an answer · Check passed · Not checked, with a short reason | **Adopted** (§3.1) |
| A finding's fix-by date is a *reference* from the SLA until SecOps confirms it ("Awaiting SecOps") | **Adopted** (§3.3) |
| After an upload the owner is told SecOps will contact them; nothing to do until then | **Adopted** (§4.2, §4.4) |
| Upload shows what it will change before anything is saved | **Adopted** (§4.2) |
| "Security posture" dashboard: % checked, passed, days to the approved list, status bar, attend-to-now list, not-checked by team or owner | **Adopted** (§5) |
| Register-wide finding numbers (`F-0163`), first found, last seen in a check | **Adopted** (§3.3) |
| "In plain words" is hidden while an app's data may be reachable without sign-in | **Adopted** (§4.3) |
| Register an app: one form; ID and priority set automatically | **Adopted** (§4.1) |
| Every signed-in staff member can see every app's findings | **Not adopted, open question** (§13 #4): v2 restricts finding detail |
| Three tabs, one role label ("Staff") | **Extended**: v2 adds Team lead, DPO and Admin views (§2, §5) |

What v2 adds beyond Grove Lite: its own database with row-level permissions
instead of a copied sheet, per-role views and decisions (SecOps, DPO, team lead,
admin), a recorded approval trail, URGENT clocks and notifications, cycles, and
the published approved list.

### What Grove v2 is not

- It does **not run the check.** The check runs in the owner's Sprout Claude workspace, where the code is. Grove receives the report.
- It does **not approve anything automatically.** The report carries a *suggested* verdict. SecOps decides; the DPO decides `[DPO]` items.
- It does **not store app code, secrets or real personal data.** Reports are written to contain neither (check rules 2 and 3); Grove rejects nothing on content but shows a warning banner on upload reminding the owner.
- It is **not an idea backlog or project tracker** any more. Seeds, stages, tiers and the stage gate are retired (§11).

---

## 2. Users and roles

| Role | Who | What they do in Grove |
|---|---|---|
| **Owner** | Any Sprout employee named as an app's owner or backup | Keep their app's register answers current, hand in the self-check, work findings |
| **Team lead** | One or more per team | See and edit every app in their team; reassign owners; add missing apps |
| **SecOps** | Technology Operations, Security & IT Operations | Set priority, review reports, decide review status, verify fixes, accept risk, manage cycles |
| **DPO** | Legal & Data Protection Office | Review `[DPO]` findings and personal data maps; record decisions |
| **Admin** | Product team (today: the `ADMIN_EMAILS` list) | Manage roles, teams, check version; everything SecOps can do except security decisions |
| **Everyone else** | Any signed-in Sprout employee | Browse the register and the approved list; add an app |

Sign-in is unchanged: **Supabase Auth, Google SSO, domain-locked** to `@sprout.ph`
(PH) and `@sproutsolutions.io` (TH). The existing `profiles` table is reused as is.
`country` stays immutable.

Owner, team lead, SecOps and DPO are **new** roles, stored in a new table (§9) so
the v1 `profiles` flags are not touched.

---

## 3. Core objects

### 3.1 App (one register row)

| Field | Set by | Values |
|---|---|---|
| **ID** | Grove, on creation | `<TEAM>-<nn>` e.g. `CSM-07`, `TC-014`, `TECH-04`. Never reused, never editable |
| **App** | Owner | Name |
| **Team** | Owner / team lead | From the team list |
| **Owner** | Owner / team lead | A Sprout person (picked from `profiles`, or free-text name if they have never signed in) |
| **Backup** | Owner | A second person who can run or switch off the app |
| **Still in use?** | Owner | Yes, live · Not live yet · No, retire it · Not mine |
| **Used by** | Owner | Internal · Clients · Internal and clients · Partners · Public |
| **Where it runs** | Owner | Sprout Azure · Vercel, Sprout team · Vercel, personal account · Netlify · Sprout Markup · Google Workspace (Apps Script) · File on a computer · Other |
| **Link** | Owner | URL; blank for files |
| **Backend and sign-in** | Owner | No backend · Backend, Sprout Google sign-in · Backend, other login · Backend, no login |
| **Data it touches** | Owner | Employee data (payroll, bank, IDs, tax, health) · Business data (clients, finance, sales) · No real data |
| **Sends data to AI?** | Owner | No · Yes, Sprout account · Yes, personal account |
| **Connects to** | Owner | Free text: NetSuite, HubSpot, Sprout API… |
| **Priority** | SecOps (Grove suggests) | Critical · High · Standard · Retire / confirm |
| **Link check** | SecOps / self-check | Not checked · Login required · Exposed · Not reachable |
| **Review status** | SecOps | Not started · In review · Approved · Approved + fix-by · Excluded (fixes required) · Retired |
| **Fix-by date** | Grove (earliest SecOps-confirmed fix-by date among open findings) | Date; blank while every finding is awaiting SecOps |
| **SecOps notes** | SecOps | What SecOps wants confirmed for this app. Fed into the self-check as "Agent notes" |
| **Status** | Grove (derived, never edited) | Act now · Needs an answer · Check passed · Not checked · No check needed, with a short reason (below) |
| **Self-check** | Grove | Not required · Not received · Missing (past due) · latest suggested verdict + date + URGENT flag |

"Not confirmed" and "Not stated" are valid *imported* values but not selectable.
An app holding one counts as **incomplete** and Grove asks the owner to replace it.

**Status** is the one thing most people read. It comes from the latest self-check
and the findings still open, and is recomputed whenever either changes:

| Status | When | Reason shown |
|---|---|---|
| **Act now** | Data is reachable without sign-in, or any Blocker is open | "Data reachable without sign-in" · "2 blockers open" |
| **Needs an answer** | No Blockers, but a Can't tell finding is open | "1 to confirm" |
| **Check passed** | A self-check is in and nothing above applies | "Nothing open" · "2 to fix by a date" |
| **Not checked** | Critical or High, in use, no self-check uploaded | "No self-check uploaded" |
| **No check needed** | Standard, Retire / confirm, or not in use | — |

Status is a plain reading of the self-check. **Review status** stays the separate,
official SecOps decision. The reason is shown only to people who can see that
app's findings (§6).

**Priority** (SecOps decides; Grove pre-fills a suggestion from the owner's answers):

| Priority | Applies when | What the owner does |
|---|---|---|
| **Critical** | Hosted, and holds credentials to a company system, exposes an API, is used outside Sprout, or stores or sends employee data (including to an AI model) | Every field. Self-check required. SecOps reviews |
| **High** | Hosted or automated for internal use, runs at a client with credentials, or hosting not yet known | Every field. Self-check required. SecOps spot-checks |
| **Standard** | Runs only on a computer or in the browser, with no backend | Owner and Still in use? only |
| **Retire / confirm** | Discontinued, client deactivated, or handed to another team | Owner, and confirm Still in use? |

### 3.2 Self-check (one uploaded report)

A report file `SECURITY-CHECK_<AppID>_<AppName>_<YYYY-MM-DD>[_vN].md`, produced by
the check. Grove stores the file privately and reads the **machine-readable JSON
block** at the end. Per report Grove keeps: check version, run date, run by, mode
(code and commands / chat with files / link only), what was checked, per-check
results (C1–C15), suggested verdict, counts, urgent flag, personal data map,
register mismatches, can't-tell items, answers to SecOps notes, plain summary and
next steps.

An app has many self-checks over time. The **latest valid** one is current.

### 3.3 Finding

One per finding in a report: result (**Blocker · Fix-by · Can't tell · Note**),
impact (critical / high / medium / low / none, or "if confirmed"), check (C1–C15),
title, what, evidence, Sprout rule, fix, `dpo` flag (rule starts with `[DPO]`).

Grove adds:

- **Finding number**, register-wide and never reused: `F-0163`. Also **first found** and **last seen in a check**.
- **Fix-by date.** On upload Grove works out a *reference* date from the Sprout SLA, counted in working days (Mon–Fri) from the check date, and shows the finding as **Awaiting SecOps**. It becomes a real deadline, and can go overdue, only when **SecOps confirms it** (keeping the reference date or choosing another). SecOps agrees the fix and its date with the owner.

  | Impact | Fix within |
  |---|---|
  | critical | Immediately — start today |
  | high | 14 working days |
  | medium | 45 working days |
  | low | 60 working days, or SecOps accepts the risk |
  | none / Notes | No deadline |

- **Status:** Open → Fixing → Fixed – awaiting SecOps → **Verified** (SecOps) · or **Risk accepted** (SecOps, with reason) · or **Not reproduced on re-run** (Grove, pending SecOps confirmation).
- **Status notes:** a running log of dated lines from the owner and SecOps.
- **DPO decision** (for `[DPO]` findings): Pending · Cleared · Needs PIA · Action required, with a note.

### 3.4 Review decision

Each change to an app's Review status by SecOps: who, when, new status, reason,
and which self-check it was based on. This is the approval trail.

### 3.5 Revalidation cycle

A named window with three dates: **owners update by**, **review from–to**,
**approved list published**. The current one: update by 11 Dec 2026, review
14 Dec 2026 – 8 Jan 2027, published 8 Jan 2027. Cycles drive the due dates,
"Missing" flags and reminder banners. A major change to an app (new kinds of
personal data, a new AI provider, AI starting to score people, new users outside
Sprout) opens an off-cycle re-check for that app.

### 3.6 Activity log

Append-only record of every register edit, upload, ingest result, status change
and decision, per app. Replaces the sheet's Ingest log and gives the DPO the
"who changed what, when" trail.

---

## 4. The main flows

### 4.1 Owner: keep my row current

1. Sign in. **My apps** lists every app where I'm owner or backup, with its status and what's needed from me on each.
2. Open an app → a short form, one question per register field, with the same choices as §3.1 and a one-line hint under each. No spreadsheet.
3. Anything imported as "Not confirmed" / "Not stated" is highlighted until answered.
4. "Not mine" asks who it belongs to and notifies the team lead. "No, retire it" sets Review status to Retired after SecOps confirms.
5. Missing an app? **Register an app** → one form (about 3 minutes). Grove assigns the ID at once and suggests the priority; owner email is pre-filled with the signed-in user's.
6. An app with no owner email: the first person to upload a self-check becomes its owner once SecOps confirms.

### 4.2 Owner: run and hand in the self-check

On an app that needs one (Critical or High, still in use), the app page shows a
three-step panel:

1. **Get the check.** Download the current check file (`sprout-app-security-check.md`, version shown) and copy a ready-made prompt that already contains the App ID and the app's register answers, so Claude doesn't need to open the register or ask for the row.
2. **Run it in Claude.** Plain instructions: Claude desktop app → Code tab → open the app's folder → attach the file → paste the prompt. Sprout Claude account only. About 30–45 minutes. Nothing in the app gets changed.
3. **Upload the report.** Drag the `SECURITY-CHECK_…md` file (up to 1.5 MB) from Downloads onto the panel.

Grove validates the file immediately and tells the owner what happened:

| Check | If it fails |
|---|---|
| File name matches the pattern | Reject, show the expected name |
| JSON block present and parses | Reject, show which part is broken |
| `app_id` matches this app | Reject: "This report is for CSM-02" |
| `check_version` is current | Accept with a warning if one minor behind; otherwise ask to re-run |
| `claude_account` is `sprout_confirmed` | Reject (check rule 10) |
| Findings in the JSON match the counts | Accept, flag for SecOps |

A valid file is **not saved yet.** Grove first shows what it will change: the
suggested verdict, whether it is a first check or a re-check, and three lists —
new findings, findings still there, and findings no longer reported. The owner
clicks **Save this self-check** or cancels.

Saved → the app page shows the new status, the suggested verdict, check results,
findings marked *Awaiting SecOps*, and "In plain words" from the report. Under
**What happens next** it says: *SecOps will review this check and contact you about
what to fix and by when. You don't need to do anything else until then.* The page
states clearly that this is a self-check, not approval.

Re-check: upload the new report. Findings from the previous report that no longer
appear become *Not reproduced on re-run* for SecOps to confirm; ones that persist
keep their number, date and notes.

### 4.3 URGENT exposure

When an ingested report has `urgent_exposure: true` (data reachable right now
without login):

- The app's status becomes **Act now · Data reachable without sign-in**.
- The app page, My apps and the SecOps queue show a red URGENT banner with a **48-hour** countdown to "behind sign-in or offline".
- "In plain words" and finding detail for that app are hidden from everyone except its owner, backup, team lead, SecOps and the DPO while the data may still be reachable.
- The owner's "What happens next" reads: *SecOps has been alerted and will contact the owner today.*
- SecOps is notified immediately (email and Google Chat) with the app ID and a link into Grove. **The report itself is never emailed.**
- If the exposed data is personal data: the DPO is notified the same way, and the app page shows the facts the DPO needs (kinds of data, about how many people, since when, whether access logs exist) plus a **72-hour** NPC notification clock that starts when the report was ingested.
- The owner sees the two contacts and "contact SecOps today" as step 1.

### 4.4 Owner: work my findings

Findings sit on the app page and roll up into **My apps**. Until SecOps confirms a
fix-by date a finding shows **Awaiting SecOps** and asks nothing of the owner. Once
confirmed it appears under "Needed from you", soonest date first.
For each, the owner can set status (Open → Fixing → Fixed – awaiting SecOps) and add
a status note. Everything else on a finding is read-only to the owner. A leaked-key
finding always shows the two-step fix order: rotate first, then remove.

### 4.5 SecOps: review and decide

A **Review queue** ordered by: URGENT → Blockers → suggested "SecOps review needed"
→ approve-with-fix-by → no issues; Critical before High within each.

Opening an app shows, on one screen: register answers, the "Register answers vs
what the app shows" mismatches (with one click to accept the found value into the
register), the "Verify first" list, can't-tell items with the exact missing fact,
answers to SecOps notes, all findings, and the personal data map.

SecOps then, per finding, **confirms the fix-by date** (the SLA reference or
another), and records a **decision** for the app: Approved · Approved + fix-by ·
Excluded (fixes required) · In review, with a reason. They can also: change
priority, change a confirmed date, mark a finding Verified or Risk accepted, set
Link check, add SecOps notes for the next run.

### 4.6 DPO: privacy items

A **DPO view** listing every `[DPO]` finding across apps, filterable by rule, plus
each app's personal data map (whose data, collected from, stored in, sent to,
output, deleted when, requests from people), cross-border recipients, and whether
Legal/DPO has reviewed the app. The DPO records a decision per finding. The view
doubles as input to the record of processing (export to CSV).

### 4.7 Everyone: the approved list

A read-only catalogue of apps whose Review status is Approved or Approved + fix-by:
name, team, owner, what it's used for, who uses it, where it runs, link. Excluded
apps appear in a separate "Excluded until fixed" list with no finding detail. This
keeps the one thing from Grove v1 worth keeping: people can find what other teams
built.

---

## 5. Views

| Nav | Who sees it | What it shows |
|---|---|---|
| **My apps** (home) | Everyone | My apps as cards: status, review status, what's needed from me, next confirmed date. Cycle banner with the due date |
| **My team's apps** | Team leads | The same for every app in the lead's team, with each owner named and a banner for apps that need an owner |
| **Dashboard** | Everyone | *Security posture of team-built apps* (Critical and High, in use): % with a self-check in, how many passed, days to the approved list; a four-colour status bar that filters a list of apps; Not checked yet by team or by owner; a by-team table; findings counts. Reasons and findings counts cover only the apps whose findings the viewer can see. Export |
| **Register** | Everyone | Every app in a filterable table: team, owner, priority, still in use, status, review status. Search. Register an app. Export |
| **App page** | Everyone (detail by role, §6) | Tabs: Overview · Register answers · Self-check · Findings · History |
| **Approved list** | Everyone | §4.7 |
| **Review queue** | SecOps, Admin | §4.5 |
| **Findings** | SecOps, DPO; team leads for their team | All findings by number: filter by team, app, owner, severity, result, status, SecOps review (awaiting / confirmed), overdue, `[DPO]`. Export |
| **DPO** | DPO, SecOps | §4.6 |
| **Guide** | Everyone | What a team-built app is, what priority means, how to run the self-check, what the results mean, the SLA table |
| **Admin** | Admin; SecOps for cycles and the check file | Tabs: Roles · Teams (code, lead, next ID) · Cycles · Check file and version · Import · Upload log (accepted and rejected, with the reason) |

Routing stays URL-driven (`?view=`, `?app=CSM-07`) so SecOps can paste links.

---

## 6. Permissions

| Action | Everyone | Owner / backup | Team lead (own team) | SecOps | DPO | Admin |
|---|---|---|---|---|---|---|
| See register rows and approved list | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Add an app | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit an app's owner-fields | ❌ | ✅ own | ✅ | ✅ | ❌ | ✅ |
| Upload a self-check report | ❌ | ✅ own | ✅ | ✅ | ❌ | ❌ |
| See report file, findings detail, personal data map | ❌ | ✅ own | ✅ | ✅ | ✅ | ❌ |
| Set a finding's status and notes | ❌ | ✅ own | ✅ | ✅ | ❌ | ❌ |
| Confirm or change a finding's fix-by date | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Set priority, link check, review status, SecOps notes | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Mark a finding Verified / Risk accepted | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Record a DPO decision | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Manage roles, teams, cycles, check file | ❌ | ❌ | ❌ | cycles, check file | ❌ | ✅ |
| Delete an app | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

Rules:

- **Reports and finding detail are restricted.** They describe weak spots in an app. People outside the app's owner, backup, team lead, SecOps and DPO see only the app's status (without the reason), its review status and whether a self-check was received. Grove Lite is more open than this today (§13 #4).
- **Nothing is deleted.** Apps are retired, not removed. Reports and findings are kept as the audit trail. Admin is deliberately *not* given access to finding detail.
- **Every permission is enforced in RLS**, not only in the UI, and checked at the start of every mutation.
- **Findings are created only by the ingest step** (server-side). No client can insert or rewrite a finding's result, impact, evidence or rule.

---

## 7. Notifications

Kept small. In-app for everything; email (existing nodemailer route) and Google
Chat only where time matters.

| Event | Who | Channel |
|---|---|---|
| URGENT report ingested | SecOps; DPO if personal data | Email + Chat, immediately |
| Report ingested (not urgent) | SecOps queue | In-app |
| Review decision recorded | Owner, backup | Email + in-app |
| SecOps confirms fix-by dates | Owner, backup | Email + in-app |
| Finding 5 working days from its confirmed date; overdue | Owner, backup; SecOps on overdue | Email + in-app |
| Finding awaiting SecOps confirmation for more than 3 working days | SecOps | In-app |
| Finding set to Fixed – awaiting SecOps | SecOps | In-app |
| Cycle due date in 3 days and self-check not received | Owner | Email |
| "Not mine" answered | Team lead | In-app |

No notification ever contains finding detail or the report — only the app ID,
name and a link into Grove.

---

## 8. Grove must pass its own check

Grove v2 will hold every app's security findings, so by its own priority rules it
is a **Critical** app and gets a register row and a self-check before launch.
Known items to settle first:

| Check | Where Grove stands | Needed |
|---|---|---|
| C1 / C3 | Supabase with anon key in the browser | RLS on every new table, verified with the anon key; reports in a **private** storage bucket |
| C2 | `VITE_*` values are public by design | No service-role key in the client; ingest runs server-side |
| C6 | Repo is `github.com/sprcoleen/sprout-grove` | Confirm this is a Sprout-owned GitHub organization, or move it |
| C6 | Hosting on Vercel | Confirm it is the Sprout Vercel team |
| C8 | Per-app visibility of findings | Server-side (RLS) check that the reader is owner, backup, team lead, SecOps or DPO for **that** app |
| C13 | Access logging | Log who opened a report or the findings of an app |
| C14 | Personal data held | Staff names and emails only; reports carry field names, never values |
| v1 debt | `rooting_reviews` open update policy and two other RLS gaps (TECHNICAL.md §7, #11–13) | Fix or drop when v1 tables are retired — they share the database |

---

## 9. Data model (new tables; v1 tables untouched)

All new tables are prefixed `reg_` so they sit beside the v1 tables without
collision. `profiles` is shared and unchanged.

| Table | Holds |
|---|---|
| `reg_teams` | Team code (`CSM`, `TC`, `MPS`, `TECH`…), name, ID counter |
| `reg_roles` | `profile_id` or email, role (`secops` · `dpo` · `team_lead`), team (for leads) |
| `reg_apps` | §3.1 fields, owner/backup references, `legacy_project_id` (optional pointer to a v1 `projects` row, reference only) |
| `reg_cycles` | Name, update-by, review-from, review-to, publish date |
| `reg_self_checks` | App, cycle, file path, check version, run date, run by, mode, suggested verdict, counts, urgent flag, per-check results (jsonb), personal data map (jsonb), mismatches (jsonb), can't-tell (jsonb), plain summary, next steps, ingest status |
| `reg_findings` | Finding number, app, first-seen self-check, last-seen self-check, report finding id, check, title, result, impact, rule, `dpo`, evidence, fix, reference fix-by date, confirmed fix-by date, confirmed by, status, DPO decision |
| `reg_finding_notes` | Finding, author, date, text, status change |
| `reg_reviews` | App, self-check, decided by, date, status, reason |
| `reg_activity` | App, actor, event, detail (jsonb), time |
| `reg_uploads` | Every upload attempt: who, file name, accepted / rejected, reason — the ingest log |

Storage: one **private** bucket `reg-reports`, path `<app_id>/<file name>`, read
through signed URLs gated by the same per-app rule.

Ingest: a server-side function (Vercel `api/` with the service-role key, or a
Supabase edge function) validates the file, writes `reg_self_checks`, upserts
`reg_findings`, computes reference fix-by dates and fires URGENT notifications. The
browser never writes these tables directly. The preview in §4.2 is the same
function run without saving. App status (§3.1) is derived in a view, not stored.

Matching findings across re-runs: by `check` + `rule` + normalised title. Report
`F`-numbers are not stable between runs. When no match is found SecOps can link
two findings by hand.

Seeding: a one-time **import from Grove Lite's data** (its register, self-checks and
findings, with finding numbers kept), or from the original sheet's CSV export if
that is easier. v1 `projects` rows are not migrated.

---

## 10. Build approach

- **Frontend:** React + Vite, same repo, same Sprout design tokens. v2 is written as **separate modules** under `src/v2/` (views, components, `lib/`), not added to the 11,000-line `App.jsx`. Auth bootstrap and tokens are lifted out of `App.jsx` and shared.
- **Backend:** same Supabase project, new `reg_` tables via numbered migrations (run by hand in the SQL editor, as today).
- **Hosting:** same Vercel project. v2 is developed behind a route (`?v=2`) on this branch and replaces v1 on cut-over; v1 stays reachable read-only at a secondary path for reference.
- **Carried-over constraints:** no direct `localStorage`/`sessionStorage`; SVG flags only; `country` immutable; permission check before every mutation and in RLS; no secrets in git.

### Phases

| Phase | Delivers | Done when |
|---|---|---|
| **0 — Prototype** | Clickable prototype on mock data, all five roles: My apps, Dashboard, Register, App page, upload with preview, Review queue, Findings, DPO view, Admin, Approved list, Guide. **Built** in `src/v2/` | Product owner and SecOps have walked through it and agreed the model |
| **1 — Register** | `reg_` tables + RLS, roles, sheet import, My apps, Register, app form, Add an app, Approved list | Owners can keep rows current in Grove instead of the sheet |
| **2 — Self-check** | Check download + prefilled prompt, upload, preview before saving, server-side ingest, findings with reference fix-by dates, app status, owner status updates, upload log | A real v1.3 report uploads and renders correctly; a bad one is rejected with a clear reason |
| **3 — Review** | Review queue, confirm fix-by, decisions, verify / accept risk, DPO view and decisions, URGENT handling, Dashboard | SecOps can run a whole revalidation cycle without the sheet or Grove Lite |
| **4 — Cut-over** | Notifications, cycles, Guide, Grove's own self-check, v1 retired to read-only | Grove is on its own approved list |

---

## 11. What happens to Grove v1

| v1 feature | v2 |
|---|---|
| Google SSO, domain lock, `profiles`, country | **Kept** unchanged |
| Sprout design system and tokens | **Kept** |
| Email (nodemailer) and Google Chat webhook | **Kept**, repurposed for §7 |
| Activity log pattern | **Kept** as `reg_activity` |
| Garden directory (find what others built) | **Becomes** the Approved list and Register |
| Tier classification + security fields | **Replaced** by register answers + Priority |
| Release review gate | **Replaced** by self-check + SecOps review status |
| Admin audit / classification nudges | **Replaced** by Dashboard + cycle reminders |
| Seeds (wishlist), upvotes, claiming | **Retired** |
| Five stages, board, drag-and-drop, Rooting approval | **Retired** |
| Tool Shed (Jira board), DevOps requests | **Retired** |
| Momentum feed, builder spotlight, map view | **Retired** |
| Deletion requests | **Retired** — nothing is deleted in v2 |
| v1 tables and data | **Left in place** as reference; no writes after cut-over |

---

## 12. Success measures

- 100% of Critical and High apps have a self-check received by the cycle due date (today the sheet shows most as "Not received").
- Zero reports handed in outside Grove after cut-over.
- Time from report upload to owner seeing results: seconds (today: about an hour).
- Time from URGENT report to SecOps being notified: under a minute.
- No finding waits more than 3 working days for SecOps to confirm its fix-by date.
- No overdue Blocker without a SecOps note.
- Every app has an owner and a "Still in use?" answer that isn't "Not stated".

---

## 13. Open questions

Decisions the PRD assumes but that need a yes from the product owner, SecOps or
the DPO before Phase 1.

| # | Question | Assumed here |
|---|---|---|
| 1 | The current cycle (14 Dec – 8 Jan) is already running on Grove Lite. Does v2 take over mid-cycle, or from the next cycle? | Grove Lite finishes this cycle; v2 imports its end state and runs the next one |
| 2 | Does v2 **replace** Grove Lite, or do they run side by side? Who owns Grove Lite, and do they agree? | v2 replaces it after this cycle; check v1.4 points owners to v2 instead of Grove Lite and the Drive folder |
| 3 | Who holds the SecOps, DPO and team-lead roles by name? | To be supplied; Admin stays the current `ADMIN_EMAILS` |
| 4 | **Who can see findings?** Grove Lite shows every app's findings to all signed-in staff. v2 restricts them to the owner, backup, team lead, SecOps and DPO. Which is intended? | Restricted, because findings describe weak spots; SecOps to confirm |
| 5 | Should everyone see the full register, or only the approved list? | Full register rows, no finding detail |
| 6 | Is there still a need for an idea backlog (Seeds) anywhere? | No — retired |
| 7 | Do new apps need anything before first use, or is being added to the register and passing the next check enough? | Add to register; Critical/High run the check before go-live |
| 8 | Keep the garden vocabulary (Gardener, Groundskeeper)? | Keep the name **Grove**; use the register's plain words everywhere else |
| 9 | Is `sprcoleen` a Sprout-owned GitHub organization, and is hosting on the Sprout Vercel team? | Needs confirming — the check's C6 would flag either as Fix-by |
| 10 | PH public holidays in working-day deadlines? | No — Monday–Friday only, as the check states |
| 11 | Should team leads see findings for their team's apps? | Yes |
| 12 | Layout: Grove Lite's top bar with three tabs, or v2's sidebar with per-role screens? | Sidebar, because v2 has more roles and screens; same wording and statuses as Grove Lite |
