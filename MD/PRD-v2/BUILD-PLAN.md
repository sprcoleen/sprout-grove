# Grove v2: build plan

Part of the [Grove v2 PRD](PRD-v2.md) (its §10). Section numbers such as §9 refer to the PRD; question numbers such as #16 refer to [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md).

Last updated 2026-12-15.

## Where things stand

- **Phase 0, the prototype, is built** in `src/v2/` on made-up data. The branch `reimagine/grove-v2` is pushed and deployed to a Vercel preview bound to the live database (15 Dec 2026). The `reg_` tables exist; sign-in and upload in live mode are still being tested.
- **Where v2 runs.** Vercel team `sproutsolutions`, project `sprout-grove`.
  **v2 is at `/v2`.** On 15 Dec 2026 the product owner promoted the branch build to production, so
  `https://grove.sprout.solutions/v2` is live v2 and `https://grove.sprout.solutions/` is still v1.
  There is also a preview per push at
  `https://sprout-grove-git-reimagine-grove-v2-sproutsolutions.vercel.app/v2` (branch URL, stable;
  the per-deployment URL changes every push).
  Older URLs still work: `?v=2` is the prototype, `?v=2&live=1` is live. `?v=1` forces v1 anywhere.
  - **Production serves v1 from `/`** because `VITE_V2_DEFAULT` is unset there — confirmed by reading
    `v2Default:""` out of the shipped bundle. Only `/v2` reaches v2, so v1 users are unaffected, and
    the lazy import means they never even fetch the v2 chunks.
  - **Supabase redirect allowlist.** Sign-in asks Google to return to `${window.location.origin}/v2`.
    The origin must be in Authentication → URL Configuration → Redirect URLs
    (`https://grove.sprout.solutions/**`), or Supabase falls back to the Site URL and sign-in lands
    on v1.
  - **Vercel deployment protection** still gates the *preview* URL to Vercel team members, so SecOps
    cannot open it. The production `/v2` URL is not gated.
- **The product model is settled** as far as the product owner can settle it. Five questions wait on other people (#2, #3, #9, #15, #16).
- **Phase 0 is not closed.** Its exit is a walkthrough with SecOps, which has not happened.

## Decided for Phase 1 (product owner, 14 Dec 2026)

- ~~**Work stays local.** Nothing is pushed; SecOps sees the prototype by screen-share.~~ **Superseded (product owner, 15 Dec 2026): v2 is deployed to a Vercel preview** built from the branch `reimagine/grove-v2`, bound to the live Supabase database, so SecOps and the product owner can test on a real URL instead of a screen-share. `master` is still never pushed, so Grove v1 production is never rebuilt.
- **The live Supabase database is used**, with the new `reg_` tables beside the v1 ones, and the same Google sign-in and users as Grove v1.
- **Grove v1 must not break.** The rules that keep it safe:
  1. v2 migrations only add objects whose names start with `reg_`. They never alter, drop or write to a v1 table, and never replace a v1 function.
  2. v2 only *reads* one v1 table, `profiles` (names, and `is_admin` so today's Grove admins are Admins in v2). v2 never creates or updates a profile row; v1 keeps doing that.
  3. v2 code lives in `src/v2/` and is reached only through `?v=2`. The one v1 file touched is `src/main.jsx`, which picks which app to show. It loads v2 with a **dynamic import**, so Vite splits `src/v2/` into its own chunk and a v1 page load never fetches, parses or runs any of it. An import-time error in v2 cannot take v1 down.
  4. Each migration runs in one transaction, can be run twice, and has a rollback file that removes only what it made.
  5. **`master` is never pushed**, so Grove v1 production is never rebuilt. v2 is deployed only as a Vercel **preview** from the branch, which is a separate deployment with its own bundle and URL.

## Phase 1 progress

| Piece | State |
|---|---|
| Migration `supabase/migrations/27-reg-phase1.sql`: teams, users, roles, apps, cycles, settings, change record, with access rules | Written. Tested in a throwaway in-memory database (34 checks: who can read and change what, frozen teams, disabled users, team moves, the change record, v1 untouched, rollback). **Run on the live database on 14 Dec 2026.** Checked afterwards: the seven `reg_` tables exist with row security on, 15 `reg_` functions, 18 policies, nothing granted to signed-out visitors. v1 counted the same before and after: 11 tables, 40 policies, 4 functions, 97 profiles, 3 admins. |
| Migration `supabase/migrations/28-reg-team-id-guard.sql`: team IDs can no longer be used up from a browser, and a number an imported app already has is skipped (QA bugs 008 and 009) | Written by the QA agent, 16 checks in the throwaway database. **Run on the live database on 14 Dec 2026** and checked afterwards; v1 counted the same before and after. Rollback: `supabase/tools/28-reg-team-id-guard-rollback.sql` |
| Team ID width | `supabase/migrations/29-reg-team-id-width.sql` (rollback in `supabase/tools/`) | 17 checks in the throwaway database. **Run on the live database on 14 Dec 2026** and checked afterwards; v1 counted the same before and after. New IDs keep the team's width (`TC-040` → `TC-041`) and number 100 is no longer cut short (BUG-013, BUG-015) |
| QA agent `.claude/agents/qa.md`, bug log `qa/BUGS.md`, database tests `node qa/db/run.mjs` | First run 14 Dec 2026: 14 bugs logged. After the follow-up the same day: 15 logged, 15 fixed |
| Rollback `supabase/tools/27-reg-phase1-rollback.sql` | Written and tested the same way |
| Live mode at `/v2`: real Google sign-in, reads the `reg_` tables | Built. Sign-in screen checked. Not yet checked with a real sign-in: nobody has signed in to live mode since the tables were made |
| Prototype at `?v=2` on made-up data | Unchanged, still works |
| Saving from live mode: register an app, edit details, team moves, Admin users, teams, cycles and the report-ID setting | Built. The screen updates at once, the change is sent to the database, then everything is read back; if the database refuses, a "Not saved" message shows and the screen is put back. Tested two ways: the statements against the access rules in a throwaway database (22 checks), and the screens in a dry-run that sends nothing (`?v=2&live=dry`, development only). **Not yet tried with a real sign-in against the live database.** |
| Self-checks, findings, review decisions, the check file version and the import, in live mode | Not live. The buttons answer "This part isn't live yet". |
| Import of the register (the sheet's Register tab, 245 apps as read on 15 Dec 2026) | **Trial load, run on the live database on 15 Dec 2026.** Checked afterwards: 245 apps (`GRV-0001` to `GRV-0245`), counts by priority, review status and team equal the sheet, no ID skipped, 13 teams with their counters past the highest ID, row security still on for every `reg_` table, v1 counted the same (97 profiles, 113 projects). 40 apps got an owner email by name match. The same day, five names the product owner confirmed as variants of matched people (Math Quiazon, Belle, Rex Estacio, Nvicente, CSM-Sarah Ramos) were given that person's email in the SQL editor: 138 more apps. **178 apps now have an owner email; 67 have none yet**, so those show under nobody's My apps until the emails are filled in. `supabase/tools/register-import/build.mjs` turns a CSV of the tab into `import.sql`, `rollback.sql`, a summary and a baseline, all in `data/register-import/<date>/` (not committed: real names). Rehearsed with `rehearse.mjs` in the throwaway database, 24 checks: counts match the sheet, every cell equals the baseline, running twice adds nothing, new apps take the next free ID, rollback. It is a trial load because SecOps is still working in the sheet until 8 Jan 2027; a re-sync (`build.mjs --since <baseline.json>`) brings over what changed in the sheet without overwriting anything changed in Grove. See [MOVE-FROM-GROVE-LITE.md](MOVE-FROM-GROVE-LITE.md). |
| Migration `supabase/migrations/31-reg-findings.sql`: `reg_self_checks`, `reg_findings`, `reg_finding_comments`, read side only | Written and rehearsed. **Run on the live database on 15 Dec 2026.** Checked afterwards: three tables with row security on, one read policy each, nothing granted to signed-out visitors, no insert for signed-in browsers; v1 counted the same (97 profiles, 113 projects). Detail is readable by the app's owner and backup, its team lead, SecOps and Admin; everyone else gets only each app's status through `reg_app_outline()`. No browser can write to these tables yet. They are not written to `reg_activity`, because that record is readable by everyone and a finding's row holds its evidence. Rollback: `supabase/tools/31-reg-findings-rollback.sql` |
| Import of self-checks and findings from Grove Lite (the sheet's Security checks, Findings and Ingest log, as read on 15 Dec 2026) | **Run on the live database on 15 Dec 2026**: 55 self-checks on 51 apps, 297 findings (108 DPO, 289 open), numbered F-0001 to F-0297, every count equal to the sheet's copy. By status that gives 22 apps Act now, 14 Needs an answer, 15 Check passed. `supabase/tools/register-import/build-findings.mjs` writes `findings-import.sql`, a rollback, a summary and a baseline: 55 self-checks on 51 apps and 297 findings (108 DPO, 189 Security). Rehearsed with `rehearse-findings.mjs`, 38 checks: counts, every finding and self-check equal to the baseline, who can read what, nothing writable from a browser, a refresh keeps finding numbers and refuses once a finding has been worked on, both rollbacks. Left out and listed in the summary: 11 findings and 2 reports whose app is not on the register, and 8 reports Grove Lite could not read. |
| Live mode reads self-checks and findings | Built (`src/v2/live.js`); empty and harmless until migration 31 is run. Working a finding, confirming a fix-by date, DPO decisions and uploads still answer "This part isn't live yet". |
| Self-checks, findings, decisions tables | Phase 2 and 3 |

Things to know about the migration:

- **Grove IDs can skip a number.** A registration the database refuses still uses up its number. IDs are never reused, so this is harmless.
- **Admins.** Anyone who is an admin in Grove v1 is an Admin in v2. More can be added in v2 without touching v1.
- **SecOps and team leads start empty.** An Admin adds them once the names are known (#3).
- **Everyone gets "My apps" in live mode**, whatever roles they hold, because anyone can own an app.
- **People are picked from Grove's existing users** (everyone who has signed in to Grove v1). Someone who has never signed in can still be given a role by email on the Users tab.
- **A v1 admin cannot be un-made an Admin in v2.** It comes from v1 and is changed there.
- **Nobody can change their own roles**, including adding themselves as a team lead. Another Admin has to.
- **Priority at registration is worked out in the browser** from the answers, and the database accepts it. Someone bypassing the screens could register with a lower priority; SecOps can correct it. To do: work it out in the database.
- **Names in the change record are sign-in emails** in live mode, not display names yet.
- **Sign-in redirect.** Live mode sends Google back to `${window.location.origin}/v2` (`src/v2/live.js`). A path, not a query string, because neither survives a round trip: Supabase only returns to a URL on its allowlist and otherwise falls back silently to the Site URL, and Vercel's deployment protection drops the query string through its own login. Both land on `/`, which is v1 — that is why sign-in appeared to "redirect to v1" on 15 Dec 2026. **The origin still has to be in Supabase → Authentication → URL Configuration → Redirect URLs** (`https://grove.sprout.solutions/**` covers it), or the fallback happens anyway.

## What comes next

In order. Steps 1 and 2 can run at the same time; step 3 can start before they finish.

| # | Step | Who | Done when |
|---|---|---|---|
| 1 | **Walk SecOps through the prototype**, and Legal for the privacy part. Ask #15 (check file says Grove ID), #16 (Legal's sign-off; DPO notes as critical), #9 (GitHub organization and hosting), and tell them findings will be restricted (#4). | Product owner, SecOps, Legal | SecOps agrees the model; #15 and #16 have answers |
| 2 | **Get the real inputs.** A sample export from Grove Lite (register, self-checks, findings, decisions), the list of SecOps and team lead names (#3), and a cutover window agreed with Grove Lite's owner (#2). | Product owner, Grove Lite's owner | The export sample and the names are in hand |
| 3 | **Phase 1 groundwork that needs no answers.** Write the `reg_` table migrations and access rules from §9. Lift sign-in out of the v1 `App.jsx` so v2 can use it. Replace the prototype's made-up data with a data layer that reads the tables. | Build | The prototype runs on real tables in a test database, with real sign-in |
| 4 | **Rehearse the import** with the export sample, following [MOVE-FROM-GROVE-LITE.md](MOVE-FROM-GROVE-LITE.md) steps 4 and 5. | Build, SecOps | Counts match Grove Lite and ten apps check out by hand |
| 5 | **Phase 1 to Phase 4**, as in the table below. | Build | Each phase's "done when" |
| 6 | **Cutover**, steps 6 to 8 of the move plan. | Everyone | Grove Lite is read-only and owners use Grove |

## Build approach

- **Frontend:** React + Vite, same repo, same Sprout design tokens. v2 is written as **separate modules** under `src/v2/` (views, components, `lib/`), not added to the 11,000-line `App.jsx`. Auth bootstrap and tokens are lifted out of `App.jsx` and shared.
- **Backend:** same Supabase project, new `reg_` tables via numbered migrations (run by hand in the SQL editor, as today).
- **Hosting:** same Vercel project. v2 is developed behind a route (`?v=2`) on this branch and replaces v1 on cut-over; v1 stays reachable read-only at a secondary path for reference.
- **Carried-over constraints:** no direct `localStorage`/`sessionStorage`; SVG flags only; `country` immutable; permission check before every mutation and in RLS; no secrets in git.

## Phases


| Phase | Delivers | Done when |
|---|---|---|
| **0 — Prototype** | Clickable prototype on mock data, all four roles: My apps, Dashboard, Register, App page, upload with preview, Review queue, Findings, DPO view, Admin, Approved list, Guide. **Built** in `src/v2/` | Product owner and SecOps have walked through it and agreed the model |
| **1 — Register** | `reg_` tables + RLS, roles, sheet import, My apps, Apps list, app page and edit form, Register an app, team moves, Approved list | Owners can keep rows current in Grove instead of the sheet |
| **2 — Self-check** | Check download + prefilled prompt, upload, preview before saving, server-side ingest, findings with reference fix-by dates, app status, owner status updates, upload log | A real v1.3 report uploads and renders correctly; a bad one is rejected with a clear reason |
| **3 — Review** | Review queue, confirm fix-by, decisions, verify / accept risk, DPO view and decisions, URGENT handling, Dashboard | SecOps can run a whole revalidation cycle without the sheet or Grove Lite |
| **4 — Cut-over** | Notifications, cycles, Guide, Grove's own self-check, v1 retired to read-only | Grove is on its own approved list |

## To do

Items agreed but not yet built or scheduled.


| When | Item |
|---|---|
| Before Phase 2 | In the upload preview, let the owner or SecOps say "these are different findings" when Grove has matched a reworded finding wrongly (§13 #18) |
| Phase 1 | Admin screen for the public-holiday list, with Thailand's holidays beside the Philippines' (§13 #10) |
| Phase 1 | Enforce in the database what the prototype only shows: disabled users refused, frozen apps read-only, Admin read-only on findings |
