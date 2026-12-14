# Grove v2 — Product Requirements Document

**Product:** Grove — Sprout's register and approved list of team-built apps
**Owner:** Belle Asis · Sprout Product Team
**Status:** Draft for review — nothing built yet
**Branch:** `reimagine/grove-v2` (local only, not pushed)
**Drafted:** 2026-12-14 · **Revised:** 2026-12-14 (aligned to Grove Lite, see §1.1; two IDs, team moves and open fields, see §3.1; DPO merged into SecOps, comments, repeat uploads and findings added by SecOps, see §3.2–3.3)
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
2. Owners run a **read-only security and privacy self-check** with Claude and hand in a report. It is **required for Critical and High apps** (before go-live for a new one) and **optional for every other app**, whose owner can run it any time; an optional report's findings are tracked like any other.
3. **SecOps** decides whether the app goes on the **approved list**. SecOps also decides the privacy (**DPO**) findings: DPO is a category of finding, not a separate role (§2).
4. Apps found vulnerable are **left off the list until fixed** (review status *Fixes required*), with fix deadlines set by impact.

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
| Apps list, Findings list, finding page and app page layouts | **Adopted** (§5.1–5.4) |
| One ID per app, built from the team | **Extended**: v2 adds a permanent Grove ID beside the team ID (§3.1) |
| Every signed-in staff member can see every app's findings | **Not adopted, open question** (§13 #4): v2 restricts finding detail |
| Three tabs, one role label ("Staff") | **Extended**: v2 adds Team lead, DPO and Admin views (§2, §5) |

What v2 adds beyond Grove Lite: its own database with row-level permissions
instead of a copied sheet, per-role views and decisions (SecOps, DPO, team lead,
admin), a recorded approval trail, URGENT clocks and notifications, cycles, and
the published approved list.

### What Grove v2 is not

- It does **not run the check.** The check runs in the owner's Sprout Claude workspace, where the code is. Grove receives the report.
- It does **not approve anything automatically.** The report carries a *suggested* verdict. SecOps decides, including the DPO findings.
- It does **not store app code, secrets or real personal data.** Reports are written to contain neither (check rules 2 and 3); Grove rejects nothing on content but shows a warning banner on upload reminding the owner.
- It is **not an idea backlog or project tracker** any more. Seeds, stages, tiers and the stage gate are retired (§11).

---

## 2. Users and roles

| Role | Who | What they do in Grove |
|---|---|---|
| **Owner** | Any Sprout employee named as an app's owner or backup | Keep their app's details current, hand in the self-check, work findings |
| **Team lead** | One or more per team, set by Admin (§5.5) | See and edit every app in their team; reassign owners; add missing apps. All leads of a team have the same access |
| **SecOps** | Technology Operations, Security & IT Operations | Set priority, review reports, decide review status, verify fixes, accept risk, manage cycles |
| **Admin** | Product team (today: the `ADMIN_EMAILS` list) | Manage roles and teams (edit, disable, enable), check version; everything SecOps can do except security decisions |
| **Everyone else** | Any signed-in Sprout employee | Browse the register and the approved list; add an app |

Sign-in is unchanged: **Supabase Auth, Google SSO, domain-locked** to `@sprout.ph`
(PH) and `@sproutsolutions.io` (TH). The existing `profiles` table is reused as is.
`country` stays immutable.

**There is no separate DPO role.** By the product owner's decision, SecOps handles privacy items: DPO is a *category* of finding (§3.3), every DPO finding is critical, and SecOps records the DPO decision. Whether the Legal & Data Protection Office still needs its own access is open (§13 #16).

Owner, team lead and SecOps are **new** roles, stored in a new table (§9) so
the v1 `profiles` flags are not touched.

**A person can hold more than one role, and a team lead can lead several teams** (product owner's decision). Someone with several roles can do everything each role allows and sees every menu item those roles have.

**A disabled person cannot open Grove at all** (product owner's decision). Admin can disable anyone, including an owner or backup with no role. They see only a "Your account is disabled" page; their apps, comments and history are kept, and their apps are flagged to the team lead as needing an owner.

**A lead's access comes from the roles list, live.** A team lead sees a team's apps and findings only while the roles list names them as an active lead of that team. If Admin removes them from the team, moves them or disables them, the access ends at once; they keep only the apps where they are owner or backup, and "My team's apps" tells them they lead no team.

---

## 3. Core objects

### 3.1 App (one register row)

| Field | Set by | Values |
|---|---|---|
| **Grove ID** | Grove, on creation | `GRV-<nnnn>` e.g. `GRV-0042`, counting up across all teams. **Permanent**: never changes, never reused, never editable. Everything about the app (self-checks, findings, decisions, activity, links) hangs off this |
| **Team ID** | Grove, on creation and on a team move | `<TEAM>-<nn>` e.g. `CSM-07`, `TC-014`. The label people say and search for. Changes automatically when the app moves team; earlier ones are kept as "formerly" and never reused |
| **App** | Anyone signed in | Name |
| **Team** | Anyone signed in | From the team list. Changing it is a team move (below) |
| **What it does** | Anyone signed in | One line |
| **Owner** | Owner / team lead | A Sprout person (picked from `profiles`, or free-text name if they have never signed in) |
| **Owner email** | Anyone signed in | Sprout address; pre-filled with the registrant's at registration |
| **Backup** | Owner | A second person who can run or switch off the app (email at registration) |
| **Still in use?** | Owner | Yes, live · Not live yet · No, retire it · Not mine (Not mine is offered when editing, not at registration) |
| **Used by** | Owner | Internal · Clients · Partners · Public |
| **Where it runs** | Owner | File on a computer · Sprout Markup · Google Apps Script (Sprout account) · Sprout Azure · Vercel, Sprout account · Vercel, personal account · Other cloud, Sprout account · Other cloud, personal account · Not sure |
| **Link** | Owner | URL; blank for files |
| **Backend and sign-in** | Owner | No backend · Backend, Sprout Google sign-in · Backend, other login · Backend, no login · Not sure |
| **Data it touches** | Owner | Pick all that apply: Employee data (payroll, bank, IDs, tax, health) · Tickets or support data · Client business data (clients, finance, sales) · Staff names and work emails, or internal records · No real data |
| **Sends data to AI?** | Owner | No · Yes, Sprout account · Yes, personal account · Not sure |
| **Connects to** | Owner | Free text: NetSuite, HubSpot, Sprout API… |
| **Priority** | SecOps (Grove suggests) | Critical · High · Standard · Retire / confirm |
| **Link check** | SecOps / self-check | Not checked · Login required · Exposed · Not reachable |
| **Review status** | SecOps | Not started · In review · Approved · Approved + fix-by · Fixes required · Retired |
| **Fix-by date** | Grove (earliest SecOps-confirmed fix-by date among open findings) | Date; blank while every finding is awaiting SecOps |
| **SecOps notes** | SecOps | What SecOps wants confirmed for this app. Fed into the self-check as "Agent notes" |
| **Status** | Grove (derived, never edited) | Act now · Needs an answer · Check passed · Not checked · No check needed, with a short reason (below) |
| **Self-check** | Grove | Not required · Not received · Missing (past due) · latest suggested verdict + date + URGENT flag |

"Not confirmed" and "Not stated" are valid *imported* values but not selectable.
"Not sure" is selectable and, like them, is flagged as a detail still to confirm.
The choices follow Grove Lite's Register an app form.

**Two IDs.** The Grove ID is the app's identity; the team ID is its label. The
team ID is the prominent one in lists and titles; the Grove ID is shown small on
the app page, in the edit form, in the Apps list and in exports. Search finds an
app by Grove ID, team ID or a former team ID. Uploads are stricter: a report must use the Grove ID (§4.2).

**Moving team.** Picking another team asks for confirmation and shows the team ID
the app will get. On confirm: the app takes the new team's next free team ID, the
old one is recorded as a former ID, the new team's lead takes over from the old
one, and the move is logged. Nothing else changes, because self-checks, findings
and decisions are linked by Grove ID. Finding numbers do not change.

**Priority on registration** is set by Grove from the answers and can be changed
by SecOps. The prototype's rule (Grove Lite's own rule is not visible, to be
confirmed with its owner, §13 #13):

| Priority | When |
|---|---|
| Retire / confirm | "No, retire it" |
| Critical | Real data **and** any of: employee data, backend with no login, a personal account (hosting or AI), public users |
| High | Any other real data, or users outside Sprout, or a backend, or sends data to AI, or "Not sure" on backend or AI |
| Standard | Everything else |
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

A report file `SECURITY-CHECK_<AppID>_<AppName>_<YYYY-MM-DD>[_vN].md` (`<AppID>` is the Grove ID; a team ID is also accepted, §4.2), produced by
the check. Grove stores the file privately and reads the **machine-readable JSON
block** at the end. Per report Grove keeps: check version, run date, run by, mode
(code and commands / chat with files / link only), what was checked, per-check
results (C1–C15), suggested verdict, counts, urgent flag, personal data map,
register mismatches, can't-tell items, answers to SecOps notes, plain summary and
next steps.

An app has many self-checks over time, and **every accepted report is kept**; a
new one never overwrites an older one. Uploading the identical file again replaces
that one record. Reports are ordered by **run date**, and the one with the newest
run date is current: it drives the app's status, verdict, summary and personal
data map. Every upload attempt, accepted or rejected, is also logged (§3.6).

The **personal data map** is read-only in Grove. It comes from the report, so it
changes only when a new self-check is uploaded (§13 #17).

### 3.3 Finding

One per finding in a report, or added by hand by SecOps (below): result (**Blocker · Fix-by · Can't tell · Note**),
impact (critical / high / medium / low / none, or "if confirmed"), check (C1–C15),
title, what, evidence, Sprout rule, fix, **category**: *Security* or *DPO* (DPO when the report flags it or its rule starts with `[DPO]`). **Every DPO finding is critical**, whatever impact the report gave it and whatever its result (Blocker, Fix-by, Can't tell or Note); the report's own impact is kept for reference. Its reference fix-by date therefore follows the critical SLA ("immediately").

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
- **Comments:** each shows its author and the date it was added, and "edited" with a date if it was changed. **Only the author can edit or delete their own comment**; a deletion is logged without the text. Grove also writes *automatic* entries in the same list (status changes, confirmed fix-by dates, "not in the latest report", rewording, re-rating, reopening). Nobody can edit or delete those.
- **DPO decision** (for DPO findings, recorded by SecOps): Pending · Cleared · Needs PIA · Action required, with a note.

**Matching findings across reports.** Owners may run the check many times. A
reported finding is matched to one already on file, in this order:

1. Same check, rule and title.
2. Same check and same rule, when one candidate is left.
3. Same check, when exactly one finding was dropped and exactly one added under it (a rewording).

Anything else is new and takes the next number. Then:

| Case | What Grove does |
|---|---|
| Still reported | Keeps its number, status, comments and fix-by date; "last seen" moves |
| Reworded (matched by rule 2 or 3) | Same finding: takes the new title, keeps everything else; the old wording is recorded |
| No longer reported | *Not reproduced on re-run*, for SecOps to confirm. Never closed silently |
| Reported again after *Not reproduced* | Back to Open |
| Reported again after **Verified** or **Risk accepted** | Reopens as Open and is flagged for SecOps as having come back |
| Result or severity changed | Takes the new values; the old ones are recorded. If it got **worse**, the reference date tightens (never loosens) and SecOps must confirm the fix-by date again |
| Report older than one already on file | Kept in check history only. It changes no finding and not the app's status |

The upload preview (§4.2) shows each of these before the owner saves. Rule 3 can
guess wrong when one finding is fixed and a different one appears under the same
check in the same report; a way to split them is open (§13 #18).

**Findings added by SecOps.** SecOps can add a finding by hand on an app's page,
for something found outside a self-check: finding, check, category, result,
severity, evidence, suggested fix, Sprout rule (optional), fix by. It takes the
next finding number and is marked *Added by SecOps*. Its fix-by date starts at the
SLA date and counts as confirmed, since SecOps set it. A DPO one is critical; a
Note has no severity or date. **Reports never match, close or change it**; only
SecOps closes it. It can be added before the app has any self-check.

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
2. Open an app → **Edit details** turns the facts on the page into a short form, with the same choices as §3.1 and an **"i" icon beside each field name** that explains the field on hover or keyboard focus (no helper text under the boxes). No spreadsheet. **Nothing saves automatically:** the form has Save and Cancel, shows how many changes are unsaved, and Cancel discards them. The same holds for the SecOps review form and for a finding's status and DPO decision.
3. Anything imported as "Not confirmed" / "Not stated" is highlighted until answered.
4. "Not mine" asks who it belongs to and notifies the team lead. "No, retire it" sets Review status to Retired after SecOps confirms.
5. Missing an app? **Register an app** → one page, about 3 minutes, thirteen questions in Grove Lite's wording: app name, team, owner name, owner email (pre-filled), backup person's email, then click-to-pick choices for *Is it still in use? · Who uses it? · Where does it run? · Link · Does it have a backend, and how do people sign in? · What data does it touch? (pick all) · Does it send data to an AI service? · Other systems it connects to*. Grove shows the priority the answers lead to before saving, lists anything still missing, then assigns the Grove ID and team ID at once.
6. An app with no owner email: the first person to upload a self-check becomes its owner once SecOps confirms.
7. Anyone signed in can correct four things on any app: **app name, team, owner email, what it does** (§6). The rest of the form is locked for people who don't manage the app.

### 4.2 Owner: run and hand in the self-check

On an app that needs one (Critical or High, still in use), the app page shows a
three-step panel:

1. **Get the check.** Download the current check file (`sprout-app-security-check.md`, version shown) and copy a ready-made prompt that already contains the app's Grove ID (as the App ID), its team ID and its app details, so Claude doesn't need to open the register or ask for the row.
2. **Run it in Claude.** Plain instructions: Claude desktop app → Code tab → open the app's folder → attach the file → paste the prompt. Sprout Claude account only. About 30–45 minutes. Nothing in the app gets changed.
3. **Upload the report.** Drag the `SECURITY-CHECK_<Grove ID>_…md` file (up to 1.5 MB) from Downloads onto the panel.

Grove validates the file immediately and tells the owner what happened:

| Check | If it fails |
|---|---|
| File name matches the pattern | Reject, show the expected name |
| JSON block present and parses | Reject, show which part is broken |
| `app_id` and the file name use an ID this app has, of the kind Admin allows (below) | Reject a report for another app: "This report is for GRV-0007, not GRV-0042". Reject the wrong kind of ID with a message giving the one to use |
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
keep their number, date and comments. The full rules for repeat uploads are in §3.3.

**Which ID a report may use** is an Admin setting (Admin → Check file), changed with Save and recorded in the change record:

| Setting | Accepted | Rejected |
|---|---|---|
| **Grove ID only** (default) | The Grove ID. Also a team ID on a report run before the app moved over from Grove Lite, with a note | A team ID on any later report |
| **Team ID only** | The current team ID. A former team ID too, with a warning | The Grove ID |
| **Grove ID or team ID** | Either; a former team ID with a warning | — |

Whenever team IDs are allowed, the setting shows a warning that a team ID changes when an app moves teams, and lists the apps that have already moved. A report that carries an app's old team ID is still matched to it (team ID numbers are never reissued), and the owner is told the new one.

### 4.3 URGENT exposure

When an ingested report has `urgent_exposure: true` (data reachable right now
without login):

- The app's status becomes **Act now · Data reachable without sign-in**.
- The app page, My apps and the SecOps queue show a red URGENT banner with a **48-hour** countdown to "behind sign-in or offline".
- "In plain words" and finding detail for that app are hidden from everyone except its owner, backup, team lead and SecOps while the data may still be reachable.
- The owner's "What happens next" reads: *SecOps has been alerted and will contact the owner today.*
- SecOps is notified immediately (email and Google Chat) with the app ID and a link into Grove. **The report itself is never emailed.**
- If the exposed data is personal data: it is also a DPO finding, and the app page shows the facts SecOps needs for it (kinds of data, about how many people, since when, whether access logs exist) plus a **72-hour** NPC notification clock that starts when the report was ingested.
- The owner sees the two contacts and "contact SecOps today" as step 1.

### 4.4 Owner: work my findings

Findings sit on the app page and roll up into **My apps**. Until SecOps confirms a
fix-by date a finding shows **Awaiting SecOps** and asks nothing of the owner. Once
confirmed it appears under "Needed from you", soonest date first.
For each, the owner can set status (Open → Fixing → Fixed – awaiting SecOps) and add
a comment. Everything else on a finding is read-only to the owner. A leaked-key
finding always shows the two-step fix order: rotate first, then remove.

### 4.5 SecOps: review and decide

A **Review queue** ordered by: URGENT → Blockers → suggested "SecOps review needed"
→ approve-with-fix-by → no issues; Critical before High within each.

Opening an app shows the **SecOps review** form first (priority, link check, review status, reason, Record decision, notes for the next self-check, and the last decision in one line), then, on one screen: app details, the "App details vs
what the app shows" mismatches (with one click to accept the found value into the
register), the "Verify first" list, can't-tell items with the exact missing fact,
answers to SecOps notes, all findings, and the personal data map.

SecOps then, per finding, **confirms the fix-by date** (the SLA reference or
another), and records a **decision** for the app: Approved · Approved + fix-by ·
Fixes required · In review, with a reason. They can also: change
priority, change a confirmed date, mark a finding Verified or Risk accepted, set
Link check, add SecOps notes for the next run, and **add a finding by hand** (§3.3).

### 4.6 SecOps: privacy (DPO) items

A **DPO screen** for SecOps listing every DPO finding across apps, filterable by rule, plus
each app's personal data map (whose data, collected from, stored in, sent to,
output, deleted when, requests from people), cross-border recipients, and whether
Legal/DPO has reviewed the app. SecOps records a decision per finding. The view
doubles as input to the record of processing (export to CSV).

**Legal's part in a privacy finding.** Three options; B is built, and the choice is Legal's (§13 #16).

| Option | How it works | Legal signs in? | When it fits |
|---|---|---|---|
| A. SecOps decides | SecOps records the DPO decision and may note Legal's input in a comment | No | Legal is happy to be consulted informally |
| **B. Legal consulted (built)** | SecOps cannot set a DPO finding to **Cleared** until they tick *Legal was consulted* and name the person in Legal. Grove keeps the name, the date and who recorded it on the finding and in the change record | No | A record that Legal was involved is wanted, without giving Legal a login |
| C. Legal role | A Legal role sees DPO findings and personal data maps on every app (not security findings), comments on them, and is the only one who can set a DPO decision. SecOps still confirms fix-by dates and verifies fixes | Yes | Legal's own sign-off must be on record, for example because Sprout's Data Protection Officer sits in Legal |

Option B is SecOps's statement that Legal agreed; nothing in it comes from Legal themselves. If Legal needs more than that, option C replaces it. A person can hold several roles (§2), so one person could be both SecOps and Legal.

### 4.7 Everyone: the approved list

A read-only catalogue of apps whose Review status is Approved or Approved + fix-by:
name, team, owner, what it's used for, who uses it, where it runs, link. Excluded
apps appear in a separate "Fixes required" list with no finding detail. This
keeps the one thing from Grove v1 worth keeping: people can find what other teams
built.

---

## 5. Views

| Nav | Who sees it | What it shows |
|---|---|---|
| **My apps** (home) | Everyone | My apps as cards: status, review status, what's needed from me, next confirmed date. Cycle banner with the due date |
| **My team's apps** | Team leads | The same for every app in the lead's team, with each owner named and a banner for apps that need an owner. When the team has more than one lead, a notice names the co-leads |
| **Dashboard** | Everyone | *Security posture of team-built apps* (Critical and High, in use): % with a self-check in, how many passed, days to the approved list; a four-colour status bar that filters a list of apps; Not checked yet by team or by owner; a by-team table; findings counts. Reasons and findings counts cover only the apps whose findings the viewer can see. Export |
| **Apps** | Everyone | §5.1 |
| **App page** | Everyone (detail by role, §6) | §5.4 |
| **Approved list** | Everyone | §4.7 |
| **Review queue** | SecOps, Admin | §4.5 |
| **Findings** | SecOps; team leads for their team; owners for their own apps | §5.2; one finding opens §5.3 |
| **DPO** | SecOps | §4.6 |
| **Guide** | Everyone | What a team-built app is, what priority means, how to run the self-check, what each review status means, what the results mean, the SLA table |
| **Admin** | Admin; SecOps for cycles and the check file | §5.5. Tabs: Roles · Teams · Cycles · Check file and version · Import · Upload log (accepted and rejected, with the reason) · Change log |

Routing stays URL-driven (`?view=`, `?app=GRV-0042`) so SecOps can paste links that survive a team move.

The four screens below follow Grove Lite's layout.

### 5.1 Apps

"Every team-built app on the register. Open one to see its checks and upload a new one."

- **Filters:** Team · Owner · Priority · Status · Search (ID, Grove ID or name) · Clear. A count of apps underneath.
- **Columns:** ID (team ID, Grove ID small beneath) · App · Team · Owner · Priority · Status with its reason · Last check · Open (open findings).
- **Order:** Act now, Needs an answer, Check passed, Not checked, No check needed; then by priority.
- **Buttons:** Export list (CSV) · + Register an app.
- The reason and the Open count show only for apps whose findings the viewer can see. Still in use and Review status are on the app page, not in the list.

### 5.2 Findings

"Problems found by self-checks", across every app the viewer can see findings for.

- **Filters:** Team · App · Owner · Category (Security / DPO) · Severity · Status (starts on Open) · Result · SecOps review (awaiting / fix-by confirmed) · Search · Overdue · Clear.
- **Columns:** ID (`F-0163`) · App (team ID, name beneath) · Check · Severity, with a "to confirm" tag on Can't tell findings · Result · Finding, with a DPO tag · Status · Fix by ("Awaiting SecOps" plus the reference date, or the confirmed date).
- **Order:** most severe first, then by finding number. Export list (CSV).

### 5.3 Finding page

Title, then one line: number · severity · result · status. A facts card: App,
Owner, Check, Impact, Status, First found, Last seen in a check, Fix by ("Set when
SecOps confirms" until it is), Fix-by from report date (reference), Report file.
Below: evidence, suggested fix, Sprout rule, status, DPO decision (DPO findings), comments, and for SecOps the
Confirm fix-by control. A finding added by SecOps shows who added it and when in place of the report lines.

### 5.4 App page

One scrolling page, top to bottom:

1. **Header:** Back · team ID and name · Grove ID (and any former team ID) · status chip with its reason · *Upload a self-check for this app*.
2. The URGENT banner when it applies; for SecOps, the **SecOps review** form (§4.5); then **Needed from you** (owner, backup, team lead).
3. **Facts grid:** Team, Priority, Still in use, Used by, Where it runs, Link, Backend and sign-in, Data it touches, Sends data to AI, Connects to, Link check (SecOps), Review status, What it does, Notes. **Edit details** swaps this and the owner card for the form.
4. **Owner and backup.**
5. **Latest self-check:** date and "initial" or "re-check"; verdict, URGENT flag, counts, run by; *In plain words*; *What happens next*.
6. **Findings** table (§5.2 columns without App); a row opens §5.3. SecOps has **+ Add a finding** here, and sees the section even before a self-check exists.
7. **Check history:** one line per report, newest first.
8. **Latest SecOps decision** (everyone except SecOps, who see it in their form at the top).

Three tabs: **App details** (the page above) · **Self-check and upload** (the steps, upload, check results, personal data map) · **Activity**.

**Edit form.** A top strip shows Grove ID, Team ID, Priority, Link check and
Review status, which Technology Operations keeps. Then four groups: *About the
app* (name, team, what it does) · *Owner and backup* (owner, owner email, backup)
· *Use and hosting* (still in use, used by, where it runs, link) · *Data and
connections* (backend and sign-in, data it touches, sends data to AI, connects to).

People who can't see findings get items 1, 3 and 4, a note that a self-check was
received, and the edit form with only the four open fields unlocked. The link is
hidden from them while the app's status is Act now.

---

### 5.5 Admin: users and teams

**Users tab.** One row per person Grove knows: people with a role, plus every owner and backup named on an app. Columns: person (name and email), roles, status (Active / Disabled). A search box filters by name or email.

- **Add a person** with a Sprout email and one or more roles.
- **Edit** ticks any combination of SecOps, Team lead and Admin, and, for a team lead, any number of teams. Name and email are not editable. Unticking every role leaves an ordinary user.
- **Disable / Enable** replaces removal and works on anyone, with or without a role. A disabled person stays listed, greyed out, keeps their history, and **cannot open Grove**. They must be enabled before they can be edited.
- An Admin cannot edit or disable their own row, so the last Admin cannot lock themselves out.

**Teams tab.** One row per team: code, name, number of apps, team leads, next team ID, status.

- **Edit** changes the team name and its leads. The **code cannot be changed**, because team IDs (`CSM-03`) are built from it.
- **Team leads** are picked with a **search box over people already in Grove** who are not disabled. A team can have **several leads** and a person can lead **several teams**; each lead shows as a removable tag. Adding a person gives them the Team lead role for that team on top of any roles they hold; removing them leaves their other teams and roles alone.
- **Disable / Enable.** A disabled team keeps its apps and their IDs, but it is **no longer offered in the team dropdown** when registering an app or moving one, and **its existing apps are frozen** (product owner's decision). A frozen app is read-only for everyone, SecOps and Admin included: no edits to its details, no team move, no self-check upload, no changes to its findings or comments, no review decision. The app page shows a "Frozen" banner and the Apps list tags it. Enabling the team unfreezes its apps; nothing is deleted.

Every edit here follows the save rule (Save and Cancel, nothing automatic) and is written to the change record with the old and new value.

## 6. Permissions

| Action | Everyone | Owner / backup | Team lead (own team) | SecOps | Admin |
|---|---|---|---|---|---|
| See register rows and approved list | ✅ | ✅ | ✅ | ✅ | ✅ |
| Register an app | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit app name, owner email, what it does | ✅ | ✅ | ✅ | ✅ | ✅ |
| Move an app to another team (team ID changes) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit an app's other details | ❌ | ✅ own | ✅ | ✅ | ✅ |
| Change the Grove ID | ❌ | ❌ | ❌ | ❌ | ❌ |
| Upload a self-check report | ❌ | ✅ own | ✅ | ✅ | ❌ |
| See report file, findings detail, personal data map | ❌ | ✅ own | ✅ | ✅ | ✅ read only |
| Add a dated correction beside the personal data map | ❌ | ❌ | ❌ | ✅ | ❌ |
| Edit a finding added by hand | ❌ | ❌ | ❌ | ✅ any | ❌ |
| Set a finding's status; add a comment | ❌ | ✅ own | ✅ | ✅ | ❌ |
| Edit or delete a comment | author only | author only | author only | author only | ❌ |
| Add a finding by hand | ❌ | ❌ | ❌ | ✅ | ❌ |
| Confirm or change a finding's fix-by date | ❌ | ❌ | ❌ | ✅ | ❌ |
| Set priority, link check, review status, SecOps notes | ❌ | ❌ | ❌ | ✅ | ❌ |
| Mark a finding Verified / Risk accepted | ❌ | ❌ | ❌ | ✅ | ❌ |
| Record a DPO decision | ❌ | ❌ | ❌ | ✅ (Cleared needs *Legal consulted*, §4.6) | ❌ |
| Manage roles, teams, cycles, check file | ❌ | ❌ | ❌ | cycles, check file | ✅ |
| Delete a person's role or a team | ❌ | ❌ | ❌ | ❌ | ❌ (disable only) |
| Delete an app | ❌ | ❌ | ❌ | ❌ | ❌ |

Rules:

- **Reports and finding detail are restricted.** They describe weak spots in an app. People outside the app's owner, backup, team lead and SecOps see only the app's status (without the reason), its review status and whether a self-check was received. Grove Lite is more open than this today (§13 #4).
- **Four fields are open to everyone** by the product owner's decision: app name, team, owner email, what it does. Every change is logged with who made it. A team move asks for confirmation first, because it changes the team ID and which team lead manages the app. Whether a move should also notify both team leads and the owner is open (§13 #14).
- **Nothing is deleted.** Apps are retired, not removed. People with a role and teams are disabled, not removed, and can be enabled again. Reports and findings are kept as the audit trail. Admin can read finding detail (product owner's decision) but cannot change a finding, a fix-by date or a review.
- **Every permission is enforced in RLS**, not only in the UI, and checked at the start of every mutation.
- **Findings are created by the ingest step** (server-side) **or by SecOps by hand.** Nobody else can insert a finding, and no client can rewrite a reported finding's result, impact, evidence or rule.
- **Every change is recorded, automatically and read-only.** Each app and finding carries *created by / on* and *last changed by / on*. Each change to an app detail, a finding (status, fix-by date, DPO decision, comments), a role, a team, a cycle or the check file adds a row to the change record: who (the signed-in person and their role), when (date and time), and what changed, old value to new. Nobody types the name or the time and nobody, including Admin, can edit or remove a row. It shows on the finding page (*Record*), the app's Activity tab and Admin's *Change log*. In the build this is written by database triggers from `auth.uid()`, so it can't be bypassed from the browser.
- **Nothing saves automatically.** Every form that changes data has Save and Cancel: app details, the SecOps review form, a finding's status and DPO decision, user and team edits. One Save writes one change-record row per field that changed.
- **Leaving with unsaved changes asks first.** Moving to another screen or tab, or closing the browser tab, while a form has unsaved changes shows "You have unsaved changes" with *Stay and keep editing* and *Leave without saving*.
- **Disabled means no access.** A disabled person is refused at sign-in and by RLS on every table; a disabled team is refused as the team of a new or moved app, and every write to an app in a disabled team, or to its self-checks, findings, comments and reviews, is refused.
- **Holidays are pointed out, not applied.** Deadlines count Monday to Friday. Where a fix-by date is set or changed, Grove lists the public holidays that fall before it so the date can be adjusted by hand.
- **The personal data map is locked.** It is exactly what the report said. SecOps adds dated corrections beside it; each shows who added it and when.
- **A hand-added finding can be corrected by any SecOps person**, not only the one who added it; the change is recorded with who made it. SecOps sees every finding on every app. Reported findings stay as the report wrote them.
- **A comment belongs to its author.** Only they can edit or delete it; SecOps, team leads and Admin cannot change someone else's comment.

---

## 7. Notifications

Kept small. In-app for everything; email (existing nodemailer route) and Google
Chat only where time matters.

| Event | Who | Channel |
|---|---|---|
| URGENT report ingested | SecOps | Email + Chat, immediately |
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
| C8 | Per-app visibility of findings | Server-side (RLS) check that the reader is owner, backup, team lead or SecOps for **that** app |
| C13 | Access logging | Log who opened a report or the findings of an app |
| C14 | Personal data held | Staff names and emails only; reports carry field names, never values |
| v1 debt | `rooting_reviews` open update policy and two other RLS gaps (TECHNICAL.md §7, #11–13) | Fix or drop when v1 tables are retired — they share the database |

---

## 9. Data model (new tables; v1 tables untouched)

Every table that refers to an app does so by **Grove ID**, so a team move updates
one row in `reg_apps` and nothing else. All new tables are prefixed `reg_` so they sit beside the v1 tables without
collision. `profiles` is shared and unchanged.

| Table | Holds |
|---|---|
| `reg_teams` | Team code (`CSM`, `TC`, `MPS`, `TECH`…), name, team-ID counter (never reissues a number), `disabled` |
| `reg_roles` | `profile_id` or email, role (`secops` · `team_lead` · `admin`), team (for leads). One row per person per role per team, so a person can hold several roles and lead several teams. RLS reads only rows of people who are not disabled |
| `reg_users` | `profile_id` or email, `disabled`, disabled by, disabled on. Covers everyone, with or without a role; checked at sign-in and in RLS |
| `reg_apps` | **Grove ID (primary key)**, current team ID (unique), former team IDs, `ported_on` (the day the app came over from Grove Lite; empty for apps registered in Grove), §3.1 fields, owner/backup references, `legacy_project_id` (optional pointer to a v1 `projects` row, reference only) |
| `reg_cycles` | Name, update-by, review-from, review-to, publish date |
| `reg_self_checks` | App, cycle, file path, check version, run date, run by, mode, suggested verdict, counts, urgent flag, per-check results (jsonb), personal data map (jsonb), mismatches (jsonb), can't-tell (jsonb), plain summary, next steps, ingest status |
| `reg_findings` | Finding number, app, first-seen self-check, last-seen self-check, source (report or added by SecOps, with who and when), came-back flag, report finding id, check, title, result, impact, rule, `dpo`, evidence, fix, reference fix-by date, confirmed fix-by date, confirmed by, status, DPO decision, Legal consulted (name, date, recorded by) |
| `reg_finding_comments` | Finding, author, added on, text, edited on, automatic (yes/no) |
| `reg_reviews` | App, self-check, decided by, date, status, reason |
| `reg_activity` | App, actor, event, detail (jsonb), time |
| `reg_settings` | One row of app-wide settings: which ID reports may use (`grove` · `team` · `both`). Admin only |
| `reg_uploads` | Every upload attempt: who, file name, accepted / rejected, reason — the ingest log |

Storage: one **private** bucket `reg-reports`, path `<Grove ID>/<file name>`, read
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

### To do

| When | Item |
|---|---|
| Before Phase 2 | In the upload preview, let the owner or SecOps say "these are different findings" when Grove has matched a reworded finding wrongly (§13 #18) |
| Phase 1 | Admin screen for the public-holiday list, with Thailand's holidays beside the Philippines' (§13 #10) |
| Phase 1 | Enforce in the database what the prototype only shows: disabled users refused, frozen apps read-only, Admin read-only on findings |

### 10.1 Moving from Grove Lite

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

Still to settle for the import: whether report files are copied into Grove's own storage or left in the Drive folder and linked; how long Grove Lite stays readable afterwards; and who can export from Grove Lite (the Drive connector reads only the first rows of each tab, so the export has to be done by its owner).

### Phases

| Phase | Delivers | Done when |
|---|---|---|
| **0 — Prototype** | Clickable prototype on mock data, all four roles: My apps, Dashboard, Register, App page, upload with preview, Review queue, Findings, DPO view, Admin, Approved list, Guide. **Built** in `src/v2/` | Product owner and SecOps have walked through it and agreed the model |
| **1 — Register** | `reg_` tables + RLS, roles, sheet import, My apps, Apps list, app page and edit form, Register an app, team moves, Approved list | Owners can keep rows current in Grove instead of the sheet |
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
| Tier classification + security fields | **Replaced** by app details + Priority |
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
- No overdue Blocker without a SecOps comment.
- Every app has an owner and a "Still in use?" answer that isn't "Not stated".

---

## 13. Open questions

Decisions the PRD assumes but that need a yes from the product owner, SecOps or
the DPO before Phase 1.

| # | Question | Assumed here |
|---|---|---|
| 1 | ~~When does v2 take over?~~ **Decided:** as soon as Grove is ready, not tied to a cycle boundary. The move from Grove Lite follows the plan in §10.1. | — |
| 2 | ~~Replace Grove Lite or run beside it?~~ **Decided:** v2 replaces Grove Lite. Still open: Grove Lite's owner has to agree the cutover date. | Agree the date during step 1 of §10.1 |
| 3 | Who holds the SecOps and team-lead roles by name? **Deferred:** supplied once the real user data is available (step 3 of §10.1). | Admin enters them on the Users tab before cutover |
| 4 | ~~Who can see findings?~~ **Decided:** restricted (see #5). SecOps should be told before launch, because Grove Lite shows them to all staff today. | — |
| 5 | ~~Who sees the register and findings?~~ **Decided:** everyone sees the full register. Finding detail is for SecOps and Admin (all apps), team leads (their teams' apps) and the owner and backup (their own apps). | — |
| 6 | ~~Idea backlog (Seeds)?~~ **Decided:** retired. | — |
| 7 | ~~What do new apps need before first use?~~ **Decided:** register it. Critical and High apps must run the check before go-live; every other app may run it. | — |
| 8 | ~~Garden vocabulary?~~ **Decided:** dropped. Direct words everywhere (owner, team lead, SecOps, Admin). The product name is **Grove | Team-Built Apps**. | — |
| 9 | Is `sprcoleen` a Sprout-owned GitHub organization, and is hosting on the Sprout Vercel team? **Not known yet; to be confirmed.** | Until confirmed, Grove's own check (§8) would flag either as Fix-by |
| 10 | ~~Public holidays in deadlines?~~ **Decided:** deadlines stay Monday to Friday. Grove shows a note when public holidays fall before a fix-by date, so SecOps can adjust the date by hand; it never moves a date itself. Admin keeps the holiday list (PH; TH to be added). | — |
| 11 | ~~Team leads see their team's findings?~~ **Decided:** yes. | — |
| 12 | ~~Layout?~~ **Decided:** top bar, as in Grove Lite, with the menu as tabs under it. | — |
| 13 | ~~Priority rule on registration?~~ **Decided:** use the rule in §3.1 until Grove Lite's owner confirms theirs. | — |
| 14 | ~~Notify or approve on a team move?~~ **Decided:** neither. The move is recorded in the change record. | — |
| 15 | ~~Which ID do reports use?~~ **Decided:** the Grove ID. Once an app is in Grove, a report must use its Grove ID in the file name and inside the report. A team ID is accepted only on a report run before the app was moved from Grove Lite, so its earlier reports and any check already under way still come in. Admin can switch to team ID only, or to both, as a safety setting (§4.2). Still open: SecOps to update the check file (v1.4) to say Grove ID. | Until v1.4, the prompt Grove gives the owner already carries the Grove ID |
| 16 | **Waiting on Legal and SecOps (product owner, 14 Dec 2026).** Two questions. (a) For Legal: must Legal's own sign-off on a privacy finding be recorded in Grove, or is it enough that SecOps consulted them? The three ways to handle it are in §4.6. (b) For SecOps: should a DPO finding that is only a *Note* really carry a critical "immediately" deadline? | (a) Option B, *Legal consulted*, is built and in force until Legal answers. (b) Yes, as the product owner decided |
| 17 | ~~Corrections to the personal data map?~~ **Decided:** the map stays locked; SecOps adds dated corrections beside it (built). | — |
| 18 | ~~Let someone split wrongly matched findings?~~ **Decided:** yes, before Phase 2. On the to-do list (§10). | — |
| 19 | ~~Upload limit; decision's report?~~ **Decided:** no limit for now. Each review decision records the self-check it was based on (built). | — |
| 20 | ~~Hand-added findings?~~ **Decided:** any SecOps person can edit a finding SecOps added by hand, and an open hand-added Blocker sets the app to "Act now" even with no self-check (built). | — |
| 21 | ~~Can one person lead more than one team, or hold two roles?~~ **Decided:** yes to both (§2, §5.5). | — |
| 22 | ~~Disable an ordinary user?~~ **Decided:** yes; their apps are flagged to the team lead as needing an owner. | — |
| 23 | ~~Disabled teams?~~ **Decided:** not offered for new or moved apps; existing apps are frozen but stay listed and counted, tagged "Frozen", and nothing pauses. | — |
| 24 | ~~Warn before leaving unsaved changes?~~ **Decided:** yes (§6). | — |
