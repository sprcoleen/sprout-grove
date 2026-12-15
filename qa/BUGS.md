# Grove v2 bug log

Kept by the QA agent (`.claude/agents/qa.md`). Newest first. A bug stays here after it is fixed.

**Format**

```
## BUG-001 · short title
- Status: Open | Fixed | Needs decision | Needs migration run | Won't fix
- Severity: Blocker | High | Medium | Low
- Found: date · where (file or screen, role)
- Steps: how to see it
- Expected: … (PRD section if there is one)
- Actual: …
- Fix: what was changed and where, or why it was left
- Re-tested: how, and the result
```

## Known limits (not bugs)

- Live mode has never been tried with a real sign-in. QA cannot do this: it needs a person's Google account.
- In the dry-run (`?v=2&live=dry`) a refused save is not undone on screen, because the dry-run has no database to read back from.

## Bugs

First full QA run: 14 Dec 2026, branch `reimagine/grove-v2`. 14 logged: 7 fixed, 2 need a migration run, 2 need a decision, 3 open.

Follow-up, 14 Dec 2026: migration 28 run live (BUG-008, 009 fixed). BUG-010, 011, 012, 014 fixed. BUG-013 and new BUG-015 are fixed by migration 29, run on the live database the same day. 15 logged, 15 fixed.

## BUG-015 · The 100th app in a team would get a cut-short ID and fail to register
- Status: Fixed (migration 29 run on the live database, 14 Dec 2026)
- Live check: after the run the function is the new version and browser roles still cannot call it; v1 counted the same before and after (11 tables, 40 policies, 4 functions, 97 profiles, 3 admins).
- Severity: Medium (no effect until a team's counter reaches 100)
- Found: 14 Dec 2026 · throwaway database, while testing migration 29; `reg_next_team_id` in migrations 27 and 28
- Steps: Set a team's counter to 100 and register an app.
- Expected: `CSM-100`.
- Actual: `lpad(n, 2, '0')` cuts a longer number short, so the ID came out as `CSM-10`. On a real team that ID is already taken, so the registration fails with a duplicate-key error. The version on the live database today (migration 28) has this.
- Fix: Migration 29 never pads narrower than the number itself. Run on the live database 14 Dec 2026.
- Re-tested: `qa/db/mig29.checks.mjs`: "past 99 a two-digit team simply grows" → `CSM-100`.

## BUG-014 · Live mode's Users tab tells people apart by name, not email
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · reading `src/v2/AdminViews.jsx` (`RolesTab`) and `saveUser` / `setUserActive` in `src/v2/GroveV2.jsx`
- Steps: Not reproducible without a real sign-in. In live mode the list comes from `profiles`, where two people can share a display name (or one has none, and the name falls back to the part of the email before the @, which `@sprout.ph` and `@sproutsolutions.io` accounts can share).
- Expected: A person is their sign-in email (migration 27 header; `access()` already matches by email in live mode).
- Actual: Rows are keyed by `u.name`, "You" is `u.name === ctx.me.name`, the row being edited is found by name, and the on-screen update in `saveUser` / `setUserActive` finds the person by name. With two same-named people the wrong row can show as "You" (no Edit or Disable), open for editing, or change on screen. The call sent to the database uses the email, so the database gets the right person and the read-back corrects the screen.
- Fix: A person is now their email everywhere on the Users tab: rows are keyed by email, "You" and the row being edited are found by email, and `saveUser` / `setUserActive` in `GroveV2.jsx` find the person by email (`sameP`, `isMe`). In live mode "already in the list" looks at the email only, so two people can share a name. Left as it was: team leads are still picked by name, and live mode refuses with "Can't tell which account…" when a name matches more than one email.
- Re-tested: Prototype as Admin: own row shows "You"; adding SecOps to one person changed only that row; disabling and enabling one SecOps person left the others alone. Dry-run: Users tab lists three people, own row is "You". Two real people sharing a name still needs a real sign-in to try.

## BUG-013 · Team ID numbers are padded differently by the prototype and the database, and live mode guesses the next one
- Status: Fixed (migration 29 run on the live database, 14 Dec 2026)
- Live check: after the run the function is the new version and browser roles still cannot call it; v1 counted the same before and after (11 tables, 40 policies, 4 functions, 97 profiles, 3 admins).
- Severity: Low
- Found: 14 Dec 2026 · `nextAppId` in `src/v2/mock.js` against `reg_next_team_id` in `supabase/migrations/27-reg-phase1.sql`; Admin → Teams, and the team-move notice in Edit details
- Steps: Prototype, Admin → Import → import the sample: the TC row comes in as `TC-041` (existing TC IDs have three digits). The database always pads to two digits, so on the live database the app after `TC-040` would be `TC-41`.
- Expected: One rule. PRD §3.1 shows both `CSM-07` and `TC-014` and does not say which width a new ID takes.
- Actual: Prototype keeps the team's widest existing width; the database uses two digits. Also, in live mode the "Next ID" column and the "team ID changes from … to …" notice are worked out in the browser from the apps on screen, not from the team's counter (`reg_teams.next_num` is not loaded), so they can be wrong after a refused registration or once imported IDs exist. The saved ID is always the database's, and the page follows it ("Saved. The team ID is …").
- Fix: Decided: a new ID keeps the widest width the team has or had, never less than two digits (`TC-040` → `TC-041`, `CSM-07` → `CSM-08`). The prototype already did this; the database now does too, in new add-only migration `supabase/migrations/29-reg-team-id-width.sql` (rollback: `supabase/tools/29-reg-team-id-width-rollback.sql`), which replaces only `reg_next_team_id`. Also: live mode now loads each team's counter (`nextNum`) and `nextAppId` starts from it, so "Next ID" and the team-move notice show what the database will issue.
- Re-tested: `node qa/db/run.mjs` → new suite `qa/db/mig29.checks.mjs`, 17 passed, 0 failed (three-digit team stays three-digit, new team starts at two, another team's wider IDs do not count, a former ID's width counts, used numbers still skipped, browsers still cannot call it, 29 runs twice, both rollbacks work). Prototype: Teams shows `TC-041`, and `TC-042` after the import.

## BUG-012 · Prototype's `addApp` does not check the team
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · reading `actions.addApp` in `src/v2/GroveV2.jsx`
- Steps: Not reachable from the screens: the Register form only offers teams that are not disabled.
- Expected: PRD §6: a disabled team is refused as the team of a new or moved app, and every mutation starts with its check. `changeTeam` does this; the database does it for both (tested).
- Actual: `addApp` registers into whatever team code it is given, including a disabled or unknown one.
- Fix: `addApp` in `GroveV2.jsx` now refuses unless the team exists and is not disabled, the same check `changeTeam` and the database make.
- Re-tested: Read only (no screen can reach it). Registering through the screens still works: build passes and the dry-run registered an app in the earlier run.

## BUG-011 · Import's summary is fixed text
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · prototype, Admin → Import (`ImportTab` in `src/v2/AdminViews.jsx`)
- Steps: As Owner move CSM-11 to FIN (it becomes FIN-06). As Admin, Import → "Import a sample CSV". The sample has a row with ID FIN-06.
- Expected: The screen's own text: rows whose ID is already in Grove are skipped, and the summary says so (2 added, 1 skipped).
- Actual: The FIN-06 row is skipped correctly, but the banner still reads "3 rows read · 3 added · 0 skipped", and clicking the FIN-06 row in the result table opens the other app.
- Fix: `importSample` now works out which rows are skipped (an ID any app has, or had before it moved) and keeps the list; the banner, the table's Result column and the change record use it. A skipped row no longer opens another app.
- Re-tested: Prototype: moved CSM-11 to FIN (became FIN-06), then imported as Admin. Banner: "3 rows read · 2 added · 1 skipped … Skipped because the ID is already used in Grove: FIN-06". The FIN-06 row says "Skipped: ID already used" and clicking it does nothing. Change log: "Imported 2 of 3 apps from a CSV · skipped FIN-06 (ID already used)".

## BUG-010 · Admin has no Review queue, but the PRD lists it for Admin
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · prototype, view as Admin; `NAV.admin` in `src/v2/GroveV2.jsx`
- Steps: View as Admin and read the menu: Admin, Apps, Findings, Dashboard, Approved list, Guide.
- Expected: PRD §5: "Review queue: SecOps, Admin".
- Actual: Only SecOps gets Review queue (and DPO).
- Fix: Decided to follow PRD §5: Admin now has Review queue in the menu (`NAV.admin`). It is read-only for Admin: the heading says only SecOps decides, and the app page already offers Admin no decision controls.
- Re-tested: Prototype as Admin: Review queue is in the menu and opens; opening an app from it shows no status boxes or decision buttons. Dry-run: same menu.

## BUG-009 · A team ID brought in by an import later blocks all registration into that team
- Status: Fixed (migration 28 run on the live database, 14 Dec 2026)
- Live check: after the run, signed-out and signed-in browser roles can no longer call `reg_next_team_id`; the function is the new version; v1 counted the same before and after (11 tables, 40 policies, 4 functions, 97 profiles, 3 admins).
- Severity: High (before the Grove Lite import; no effect until imported IDs exist)
- Found: 14 Dec 2026 · throwaway database, `reg_next_team_id` and `reg_apps_before_insert` in `supabase/migrations/27-reg-phase1.sql`
- Steps: Insert an app as the SQL editor with its own team ID, as the import will (`team_id = 'TC-002'`). Register apps into TC as a normal user until the team's counter reaches 2.
- Expected: PRD §3.1: team IDs are never reused; the next free number is issued.
- Actual: The counter does not know about the imported ID. The registration that reaches it fails with `duplicate key value violates unique constraint "reg_apps_team_id_key"`. The failed attempt also undoes the counter's step, so every later registration, and every move into that team, fails the same way until someone fixes the counter by hand. Separately, because IDs are compared as text, `TC-002` and `TC-02` could both exist.
- Fix: New add-only migration `supabase/migrations/28-reg-team-id-guard.sql` (rollback: `supabase/tools/28-reg-team-id-guard-rollback.sql`). It replaces only `reg_next_team_id` so that a number any app has, or had before it moved, is skipped (compared as numbers). **Needs the product owner to run it** in the SQL editor, before the import. Not run on anything but the throwaway database.
- Re-tested: `node qa/db/run.mjs` → new suite `qa/db/mig28.checks.mjs`, 16 passed, 0 failed (imported ID skipped, the next one works, a former ID is not reissued, import can still supply its own ID, 28 runs twice, both rollbacks work). The 27-only suites still pass (35 and 22).

## BUG-008 · Anyone, signed in or not, can use up team ID numbers
- Status: Fixed (migration 28 run on the live database, 14 Dec 2026)
- Live check: after the run, signed-out and signed-in browser roles can no longer call `reg_next_team_id`; the function is the new version; v1 counted the same before and after (11 tables, 40 policies, 4 functions, 97 profiles, 3 admins).
- Severity: Medium
- Found: 14 Dec 2026 · throwaway database, `reg_next_team_id` in `supabase/migrations/27-reg-phase1.sql`
- Steps: As a signed-out visitor (`anon`), or with a non-Sprout account, run `select reg_next_team_id('CSM')`. Supabase exposes public functions to the browser as `/rpc/…`, and the anon key is in the page.
- Expected: Only registering or moving an app takes a number. Signed-out visitors "get nothing at all" (migration 27's own comment).
- Actual: The call returns `CSM-01`, `CSM-02`, … and moves the team's counter each time. The function runs with the owner's rights and never checks who is calling. Nobody can read or change data this way, but anyone can make a team's IDs jump (CSM-9041) or, by repeating it, run the counter out.
- Fix: Same migration 28: `revoke execute on function reg_next_team_id(text) from public, anon, authenticated`. The triggers that issue IDs run with the owner's rights, so they still work. **Needs the product owner to run it.**
- Re-tested: `qa/db/mig28.checks.mjs`: signed-out, outside-domain and staff callers are all refused and the counter does not move; registering and moving still issue IDs; a disabled team is still refused.

## BUG-007 · Admin → Teams "Next ID" disagreed with the ID actually issued
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · prototype, Admin → Teams (`TeamsTab` in `src/v2/AdminViews.jsx`)
- Steps: View as Admin → Teams. TC's apps are TC-021, TC-034, TC-040.
- Expected: The ID the next TC app will get, `TC-041` (what `nextAppId` issues). A number an app left behind when it moved is not offered again (PRD §3.1).
- Actual: Showed `TC-41`. The column had its own sum that padded to two digits and ignored former IDs, so after the highest-numbered app moved out it showed a number that is never reissued.
- Fix: `TeamsTab` now calls `nextAppId(ctx.apps, code)`, the same function that issues the ID.
- Re-tested: Prototype, Admin → Teams shows `TC-041`. Dry-run: after the only CSM app (CSM-01) moved to MPS, CSM shows `CSM-02`, not CSM-01 again.

## BUG-006 · Typing a date in "Add a revalidation cycle" rebuilt the box on every change
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · prototype and dry-run, Admin → Cycles (`CyclesTab` in `src/v2/AdminViews.jsx`), as Admin or SecOps
- Steps: Change one of the four date boxes and compare the input element before and after.
- Expected: The box stays put, so the date can be typed on the keyboard.
- Actual: The date box was a component defined inside `CyclesTab`, so React threw it away and built a new one after each change; the element in hand was no longer in the page. Keyboard focus is lost part-way through typing a date. It also saved with a stale copy of the form (`setF({ ...f })`).
- Fix: `D` is now a plain function returning the box (keyed), and it updates the form from the latest state.
- Re-tested: After two changes the first date box is the same element and still has focus; four dates and the name set together all keep their values; a cycle with dates out of order cannot be added, one in order can and the dry-run prints the right `addCycle` call (prototype and dry-run, as Admin).

## BUG-005 · A message could vanish early because an older message's timer hid it
- Status: Fixed
- Severity: Low
- Found: 14 Dec 2026 · dry-run, Admin → Teams, team code `ERR` (`say` in `src/v2/GroveV2.jsx`); affects every message in prototype and live mode
- Steps: Do something that shows a message, then within 3.5 seconds do something else that shows one, such as a save the database refuses.
- Expected: Each message stays about 3.5 seconds. "Not saved: …" is the only sign that a live save was refused, so it must be readable.
- Actual: Every message started its own timer and none was cancelled, so the newer message disappeared when the older one's timer ran out. Half a second after adding team `ERR`, "Not saved: made-up failure" was already gone.
- Fix: `say` keeps one timer (`toastTimer`) and restarts it for each message.
- Re-tested: Dry-run: a message, then 3.1 s later the `ERR` team. "Not saved: made-up failure" was showing at 0.3 s, 1.8 s and 3.1 s after it appeared and gone at 3.8 s.

## BUG-004 · The edit form showed an exposed app's link to people who must not see it
- Status: Fixed
- Severity: Medium
- Found: 14 Dec 2026 · prototype, view as Owner, app MPS-04 (not theirs; status Act now), Edit details (`AnswersTab` in `src/v2/OwnerViews.jsx`)
- Steps: View as Owner → Apps → MPS-04. The facts grid says "Link: Hidden while its data may be reachable without sign-in". Click Edit details.
- Expected: PRD §5.4: the link is hidden from people who can't see the app's findings while its status is Act now.
- Actual: The locked Link box in the form showed the full address.
- Fix: `AnswersTab` shows the same "Hidden while…" line in place of the Link box for those viewers. Owner, backup, team lead, SecOps and Admin still get the box.
- Re-tested: As Owner on MPS-04 the form has no address in it and the open fields still save; as Owner on their own CSM-03, and as SecOps on MPS-04, the Link box is there.

## BUG-003 · The reason for a SecOps decision was shown to everyone
- Status: Fixed
- Severity: Medium
- Found: 14 Dec 2026 · prototype, view as Owner, app MPS-04 (`Overview` in `src/v2/AppPage.jsx`)
- Steps: View as Owner → Apps → MPS-04 (someone else's app).
- Expected: PRD §6: people outside the owner, backup, team lead and SecOps see only the app's status without the reason, its review status, and whether a self-check was received. PRD §5.4: they get the header, facts grid and owner card, not the decision card.
- Actual: "Latest SecOps decision" showed with its reason, here "Data routes answer without sign-in. Owner asked to take the app offline today." That tells any signed-in person the app is exposed, which is exactly what the hidden status reason and hidden link are there to keep back.
- Fix: The card now shows only to people who can see the app's findings. The review status itself stays in the facts grid for everyone.
- Re-tested: As Owner on MPS-04 the card is gone and "Review status: Fixes required" still shows; as Admin on MPS-04 the card shows.

## BUG-002 · Admin could comment on a finding, and was told a refused status change was saved
- Status: Fixed
- Severity: High
- Found: 14 Dec 2026 · prototype, view as Admin, any finding page (`FindingCard` in `src/v2/OwnerViews.jsx`; `addNote`, `editNote`, `deleteNote` in `src/v2/GroveV2.jsx`)
- Steps: View as Admin → Findings → open F-0002. (a) Type a comment and click Add. (b) Change Status to Fixing and click Save. (c) Click another menu item.
- Expected: PRD §6: Admin can read finding detail but cannot change a finding. "Set a finding's status; add a comment": Admin ❌.
- Actual: (a) The comment was added and written to the change record as Admin. (b) The status box and Save were offered; the action refused it, but the screen then said "Changes saved." and the status stayed Open. (c) The form still counted as unsaved, so leaving the page raised "You have unsaved changes".
- Fix: New `canWork(app)` in `GroveV2.jsx`: owner, backup, team lead or SecOps, and the app not frozen. `addNote`, `editNote` and `deleteNote` check it; `FindingCard` uses it for the status box, Save and the comment box; `saveF` stops, without "Changes saved.", when the status change is refused.
- Re-tested: As Admin a finding page has no boxes or buttons and shows the status as a label; leaving raises no warning. As SecOps the status box, DPO decision, Confirm fix-by and comment box are there; as Owner the status box and comment box are there, and adding, editing and deleting their own comment works.

## BUG-001 · `npm test` failed: it picked up the database check files
- Status: Fixed
- Severity: Medium
- Found: 14 Dec 2026 · `npm test` (first automatic check)
- Steps: Run `npm test`.
- Expected: All pass; these are Grove v1's regression tests.
- Actual: 98 tests passed but 2 suites failed: vitest collected `qa/db/rules.test.mjs` and `qa/db/saves.test.mjs` because of their names. They are plain node scripts that need `PGLITE_DIR` from `qa/db/run.mjs`, so they died on `Cannot find module …\undefined\node_modules\@electric-sql\pglite\…`.
- Fix: Renamed them `rules.checks.mjs` and `saves.checks.mjs` and updated `qa/db/run.mjs`. No check inside them was changed. `vite.config.js` was left alone (it is outside `src/v2` and `qa`).
- Re-tested: `npm test` → 3 files, 98 tests, all passed. `node qa/db/run.mjs` → 35 and 22 passed, 0 failed.
