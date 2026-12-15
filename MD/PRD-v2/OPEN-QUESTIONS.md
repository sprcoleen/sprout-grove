# Grove v2: open questions

Part of the [Grove v2 PRD](PRD-v2.md) (its §13). Numbers never change, so a reference such as "#16" always means the same question.

**5 still open (#3 part answered), 19 decided.** Last updated 2026-12-15.

## Still open

Each needs an answer from someone outside the product team before cutover. None of them blocks the prototype.

| # | Question | Assumed until answered |
|---|---|---|
| 2 | ~~Replace Grove Lite or run beside it?~~ **Decided:** v2 replaces Grove Lite. Still open: Grove Lite's owner has to agree the cutover date. | Agree the date during step 1 of §10.1 |
| 3 | Who holds the SecOps and team-lead roles by name? **Part answered (product owner, 15 Dec 2026): the SecOps lead is Bryan Paul Inocencio, `bpinocencio@sprout.ph`.** Not yet added to `reg_user_roles`. Any other SecOps members, and all the team leads, are still unknown. | Admin enters them on the Users tab before cutover. Someone who has never signed in to Grove v1 can still be added by email |
| 9 | Is `sprcoleen` a Sprout-owned GitHub organization, and is hosting on the Sprout Vercel team? **Not known yet; to be confirmed.** | Until confirmed, Grove's own check (§8) would flag either as Fix-by |
| 15 | ~~Which ID do reports use?~~ **Decided:** the Grove ID. Once an app is in Grove, a report must use its Grove ID in the file name and inside the report. A team ID is accepted only on a report run before the app was moved from Grove Lite, so its earlier reports and any check already under way still come in. Admin can switch to team ID only, or to both, as a safety setting (§4.2). Still open: SecOps to update the check file (v1.4) to say Grove ID. | Until v1.4, the prompt Grove gives the owner already carries the Grove ID |
| 16 | **Waiting on Legal and SecOps (product owner, 14 Dec 2026).** Two questions. (a) For Legal: must Legal's own sign-off on a privacy finding be recorded in Grove, or is it enough that SecOps consulted them? The three ways to handle it are in §4.6. (b) For SecOps: should a DPO finding that is only a *Note* really carry a critical "immediately" deadline? | (a) Option B, *Legal consulted*, is built and in force until Legal answers. (b) Yes, as the product owner decided |

## Decided

Decisions made by the product owner. The detail is in the PRD section each one names.

| # | Decision | |
|---|---|---|
| 1 | ~~When does v2 take over?~~ **Decided:** as soon as Grove is ready, not tied to a cycle boundary. The move from Grove Lite follows the plan in §10.1. | — |
| 4 | ~~Who can see findings?~~ **Decided:** restricted (see #5). SecOps should be told before launch, because Grove Lite shows them to all staff today. | — |
| 5 | ~~Who sees the register and findings?~~ **Decided:** everyone sees the full register. Finding detail is for SecOps and Admin (all apps), team leads (their teams' apps) and the owner and backup (their own apps). | — |
| 6 | ~~Idea backlog (Seeds)?~~ **Decided:** retired. | — |
| 7 | ~~What do new apps need before first use?~~ **Decided:** register it. Critical and High apps must run the check before go-live; every other app may run it. | — |
| 8 | ~~Garden vocabulary?~~ **Decided:** dropped. Direct words everywhere (owner, team lead, SecOps, Admin). The product name is **Grove | Team-Built Apps**. | — |
| 10 | ~~Public holidays in deadlines?~~ **Decided:** deadlines stay Monday to Friday. Grove shows a note when public holidays fall before a fix-by date, so SecOps can adjust the date by hand; it never moves a date itself. Admin keeps the holiday list (PH; TH to be added). | — |
| 11 | ~~Team leads see their team's findings?~~ **Decided:** yes. | — |
| 12 | ~~Layout?~~ **Decided:** top bar, as in Grove Lite, with the menu as tabs under it. | — |
| 13 | ~~Priority rule on registration?~~ **Decided:** use the rule in §3.1 until Grove Lite's owner confirms theirs. | — |
| 14 | ~~Notify or approve on a team move?~~ **Decided:** neither. The move is recorded in the change record. | — |
| 17 | ~~Corrections to the personal data map?~~ **Decided:** the map stays locked; SecOps adds dated corrections beside it (built). | — |
| 18 | ~~Let someone split wrongly matched findings?~~ **Decided:** yes, before Phase 2. On the to-do list (§10). | — |
| 19 | ~~Upload limit; decision's report?~~ **Decided:** no limit for now. Each review decision records the self-check it was based on (built). | — |
| 20 | ~~Hand-added findings?~~ **Decided:** any SecOps person can edit a finding SecOps added by hand, and an open hand-added Blocker sets the app to "Act now" even with no self-check (built). | — |
| 21 | ~~Can one person lead more than one team, or hold two roles?~~ **Decided:** yes to both (§2, §5.5). | — |
| 22 | ~~Disable an ordinary user?~~ **Decided:** yes; their apps are flagged to the team lead as needing an owner. | — |
| 23 | ~~Disabled teams?~~ **Decided:** not offered for new or moved apps; existing apps are frozen but stay listed and counted, tagged "Frozen", and nothing pauses. | — |
| 24 | ~~Warn before leaving unsaved changes?~~ **Decided:** yes (§6). | — |
