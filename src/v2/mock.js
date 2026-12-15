// Grove v2 prototype — constants, rules and MOCK data.
// Every app, person and finding below is made up. Nothing here comes from the real register.

export const TODAY = "2026-12-14";
export const CHECK_VERSION = "1.3";
export const CYCLE = { name: "Dec 2026 revalidation", updateBy: "2026-12-11", reviewFrom: "2026-12-14", reviewTo: "2027-01-08", publish: "2027-01-08" };

export const PEOPLE = {
  owner:  { name: "Ana Reyes",  team: "CSM", title: "App owner · CSM" },
  secops: { name: "Marco Tan",  team: "TECH", title: "SecOps" },
  lead:   { name: "Grace Lim",  team: "CSM", title: "Team lead · CSM" },
  admin:  { name: "Sam Rivera", team: "PRD", title: "Admin · Product team" },
};

// ── Register choices (PRD §3.1) ───────────────────────────────────────────────
export const FIELDS = [
  { key: "inUse",   label: "Still in use?",       hint: "Is the app still used, and is it yours?", options: ["Yes, live", "Not live yet", "No, retire it", "Not mine"] },
  { key: "usedBy",  label: "Used by",             hint: "Who opens it or receives its output", options: ["Internal", "Clients", "Partners", "Public"] },
  { key: "runs",    label: "Where it runs",       hint: "Where the app or file lives. For Vercel, say whose account.", options: ["File on a computer", "Sprout Markup", "Google Apps Script (Sprout account)", "Sprout Azure", "Vercel, Sprout account", "Vercel, personal account", "Other cloud, Sprout account", "Other cloud, personal account", "Not sure"] },
  { key: "link",    label: "Link",                hint: "The address people open. Leave blank for files.", text: true },
  { key: "backend", label: "Backend and sign-in", hint: "Does it have a server or database, and how do people sign in?", options: ["No backend", "Backend, Sprout Google sign-in", "Backend, other login", "Backend, no login", "Not sure"] },
  { key: "data",    label: "Data it touches",     hint: "The data it reads, stores or sends", options: ["Employee data (payroll, bank, IDs, tax, health)", "Tickets or support data", "Client business data (clients, finance, sales)", "Staff names and work emails, or internal records", "No real data"] },
  { key: "ai",      label: "Sends data to AI?",   hint: "Whether it sends data to an AI model, and on whose account", options: ["No", "Yes, Sprout account", "Yes, personal account", "Not sure"] },
  { key: "connects",label: "Connects to",         hint: "Systems it signs in to or pulls data from, e.g. NetSuite, HubSpot, Sprout API", text: true },
];
// The Register an app form asks the same questions, in Grove Lite's wording and order.
export const NO_DATA = "No real data";
const opts = (k) => FIELDS.find(f => f.key === k).options;
export const REG_FORM = [
  { key: "inUse",   label: "Is it still in use?", options: ["Yes, live", "Not live yet", "No, retire it"] },
  { key: "usedBy",  label: "Who uses it?", options: opts("usedBy") },
  { key: "runs",    label: "Where does it run?", options: opts("runs") },
  { key: "backend", label: "Does it have a backend, and how do people sign in?", options: opts("backend") },
  { key: "data",    label: "What data does it touch?", options: opts("data"), multi: true },
  { key: "ai",      label: "Does it send data to an AI service?", options: opts("ai") },
];
export const emailOf = (name) => `${name.toLowerCase().replace(/[^a-z ]/g, "").trim().split(/\s+/).join(".")}@sprout.ph`;
// Prototype rule for the priority Grove sets on registration (Grove Lite's exact rule isn't visible; SecOps can change it).
export function suggestPriority(f) {
  const data = Array.isArray(f.data) ? f.data : String(f.data || "").split(", ");
  const real = data.some(d => d && d !== NO_DATA);
  if (f.inUse === "No, retire it") return "Retire / confirm";
  const employee = data.some(d => d.startsWith("Employee data"));
  const outside = ["Clients", "Partners", "Public"].includes(f.usedBy);
  const personal = /personal account/.test(f.runs || "") || f.ai === "Yes, personal account";
  if (real && (employee || f.backend === "Backend, no login" || personal || f.usedBy === "Public")) return "Critical";
  if (real || outside || /^Backend|Not sure/.test(f.backend || "") || /^Yes|Not sure/.test(f.ai || "")) return "High";
  return "Standard";
}
// Every app has a permanent Grove ID that never changes and is never reused; the team ID is the label that follows the app's team.
export const nextGid = (apps) => `GRV-${String(Math.max(0, ...apps.map(a => parseInt((a.gid || "GRV-0").split("-")[1], 10))) + 1).padStart(4, "0")}`;
// The next free ID for a team. Numbers are never reused, including ones an app left behind when it moved teams.
// The same rule as the database (reg_next_team_id, migration 29): the number is padded to the widest one the team has or had,
// never less than two digits. In live mode `teams` carries the database's own counter (nextNum), so the ID shown is the one it will issue.
export function nextAppId(apps, team, teams) {
  const used = apps.flatMap(a => [a.id, ...(a.formerIds || [])]).filter(id => id.startsWith(team + "-")).map(id => id.split("-")[1]);
  const taken = new Set(used.map(x => parseInt(x, 10)));
  let n = teams?.find(t => t.code === team)?.nextNum || Math.max(0, ...taken) + 1;
  while (taken.has(n)) n++;
  return `${team}-${String(n).padStart(Math.max(2, ...used.map(x => x.length)), "0")}`;
}
export const PRIORITIES = ["Critical", "High", "Standard", "Retire / confirm"];
export const REVIEW_STATUSES = ["Not started", "In review", "Approved", "Approved + fix-by", "Fixes required", "Retired"];
export const LINK_CHECKS = ["Not checked", "Login required", "Exposed", "Not reachable"];
export const OWNER_STATUSES = ["Open", "Fixing", "Fixed – awaiting SecOps"];
export const SECOPS_STATUSES = [...OWNER_STATUSES, "Verified", "Risk accepted"];
export const DPO_DECISIONS = ["Pending", "Cleared", "Needs PIA", "Action required"];
export const CLOSED = ["Verified", "Risk accepted", "Not reproduced on re-run"];

export const CHECK_NAMES = {
  C1: "Reachable without sign-in", C2: "Keys, passwords or tokens", C3: "Database readable with the public key",
  C4: "AI: what data goes where", C5: "Outdated or vulnerable libraries", C6: "Company or personal accounts",
  C7: "Risky code patterns", C8: "One user seeing another's data", C9: "Excel macros", C10: "Apps Script settings",
  C11: "Outside hosts the page uses", C12: "No-code tools and AI agents", C13: "Running it", C14: "Personal data map",
  C15: "Privacy notices and AI decisions",
};
export const SLA = { critical: 0, high: 14, medium: 45, low: 60 };
export const SLA_LABEL = { critical: "Immediately", high: "14 working days", medium: "45 working days", low: "60 working days", none: "No deadline" };

// ── Helpers ───────────────────────────────────────────────────────────────────
export const addWorkingDays = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  let left = n;
  while (left > 0) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w !== 0 && w !== 6) left--; }
  return d.toISOString().slice(0, 10);
};
export const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fmtDate =(iso) => iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";
export const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000);
export const isUnconfirmed = (v) => !v || /not confirmed|not stated|not sure/i.test(v);
// Any app still in use can run the check. It is required only for Critical and High apps (needsSelfCheck).
export const canSelfCheck = (app) => !["No, retire it", "Not mine"].includes(app.inUse) && app.review !== "Retired";
// Philippine public holidays (sample list; Admin keeps it current in the build). Deadlines still count Monday to Friday only:
// Grove points out a holiday so SecOps and the owner can adjust a date, it never moves one by itself.
export const HOLIDAYS = { "2026-12-24": "Christmas Eve", "2026-12-25": "Christmas Day", "2026-12-30": "Rizal Day", "2026-12-31": "Last day of the year", "2027-01-01": "New Year's Day", "2027-04-01": "Maundy Thursday", "2027-04-02": "Good Friday", "2027-04-09": "Araw ng Kagitingan" };
export const holidaysBetween = (from, to) => Object.keys(HOLIDAYS).filter(d => d >= from && d <= to && ![0, 6].includes(new Date(d + "T00:00:00Z").getUTCDay())).sort();
export const needsSelfCheck = (app) => (app.priority === "Critical" || app.priority === "High") && !["No, retire it", "Not mine"].includes(app.inUse) && app.review !== "Retired";
export const incompleteFields = (app) => {
  const keys = app.priority === "Standard" || app.priority === "Retire / confirm" ? ["inUse"] : FIELDS.filter(f => !f.text).map(f => f.key);
  return FIELDS.filter(f => keys.includes(f.key) && isUnconfirmed(app[f.key]));
};
export const isOpen = (f) => !CLOSED.includes(f.status) && f.result !== "note";
// A fix-by date only counts once SecOps has confirmed it; until then the SLA date is a reference (as in Grove Lite).
export const isOverdue = (f) => isOpen(f) && f.confirmed && f.deadline && f.deadline < TODAY;
export const CATEGORIES = ["Security", "DPO"];
export const fcat = (f) => f.dpo ? "DPO" : "Security";
export const fnum = (f) => `F-${String(f.num).padStart(4, "0")}`;

// One plain status per app, derived from its latest self-check and open findings (Grove Lite's model).
export const STATUS = {
  act:    { label: "Act now",        color: "#e53e3e" },
  answer: { label: "Needs an answer", color: "#dd6b20" },
  passed: { label: "Check passed",   color: "#2d8c2d" },
  none:   { label: "Not checked",    color: "#b0ac9c" },
  na:     { label: "No check needed", color: "#ccc9bc" },
};
export function appStatus(app, sc, findings) {
  const open = findings.filter(isOpen);
  const n = (r) => open.filter(f => f.result === r).length;
  if (!sc) {
    // A blocker SecOps added by hand counts even when no self-check was uploaded.
    if (n("blocker")) return { key: "act", reason: `${n("blocker")} blocker${n("blocker") === 1 ? "" : "s"} open, added by SecOps` };
    return needsSelfCheck(app) ? { key: "none", reason: "No self-check uploaded" } : { key: "na", reason: "" };
  }
  if (sc.urgent && open.some(f => f.check === "C1" && f.result === "blocker")) return { key: "act", reason: "Data reachable without sign-in" };
  if (n("blocker")) return { key: "act", reason: `${n("blocker")} blocker${n("blocker") === 1 ? "" : "s"} open` };
  if (n("cant_tell")) return { key: "answer", reason: `${n("cant_tell")} to confirm` };
  return { key: "passed", reason: n("fix_by") ? `${n("fix_by")} to fix by a date` : "Nothing open" };
}
const findingKey = (f) => [f.check, f.rule, f.title].join("|").toLowerCase().replace(/\s+/g, " ");

export const FILE_RE = /^SECURITY-CHECK_([A-Z]+-\d+)_([A-Za-z0-9]{1,30})_(\d{4}-\d{2}-\d{2})(_v\d+)?\.md$/;

// Validate an uploaded report (PRD §4.2). Returns { ok, error?, warn?, report? }.
// Which ID a report may use is an Admin setting (Admin → Check file).
export const REPORT_ID_MODES = { grove: "Grove ID only", team: "Team ID only", both: "Grove ID or team ID" };
export function validateUpload(fileName, text, app, currentVersion = CHECK_VERSION, idMode = "grove") {
  const m = FILE_RE.exec(fileName);
  if (!m) return { ok: false, error: `The file name doesn't match the pattern. Expected something like SECURITY-CHECK_${idMode === "team" ? app.id : app.gid}_${app.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 30)}_${TODAY}.md` };
  const blocks = [...text.matchAll(/```json\s*([\s\S]*?)```/g)];
  if (!blocks.length) return { ok: false, error: "Couldn't find the “Data for SecOps” block at the end of the report. Ask Claude to write the report again in the exact format." };
  let report;
  try { report = JSON.parse(blocks[blocks.length - 1][1]); }
  catch (e) { return { ok: false, error: `The “Data for SecOps” block is broken (${e.message}). Ask Claude to fix the JSON block and save the report again.` }; }
  // A report matches its app by the permanent Grove ID, the current team ID, or a team ID the app had before it moved.
  const ids = [app.gid, app.id, ...(app.formerIds || [])];
  if (!ids.includes(report.app_id) || !ids.includes(m[1])) return { ok: false, error: `This report is for ${ids.includes(m[1]) ? report.app_id : m[1]}, not ${app.gid} (${app.id}). Open that app and upload it there.` };
  // idMode "grove": the Grove ID, except that a team ID is accepted on a report run before the app was moved over
  // from Grove Lite (app.portedOn). "team": a team ID only. "both": either.
  const teamIdUsed = [report.app_id, m[1]].find(x => x !== app.gid);
  const fromLite = !!teamIdUsed && !!app.portedOn && !!report.run_date && report.run_date < app.portedOn;
  if (idMode === "grove" && teamIdUsed && !fromLite) return { ok: false, error: `This report uses the team ID ${teamIdUsed}. Now that this app is in Grove, reports must use its Grove ID, ${app.gid}, in the file name and in the report. Run the self-check again from this page: the prompt already has the Grove ID.` };
  if (idMode === "team" && !teamIdUsed) return { ok: false, error: `This report uses the Grove ID ${app.gid}. Grove is set to accept team IDs only, so the file name and the report must use ${app.id}.` };
  // A team ID changes when an app moves teams. Say so whenever a report carries one the app no longer has.
  const oldId = [report.app_id, m[1]].find(x => (app.formerIds || []).includes(x));
  const movedWarn = oldId ? `This report uses ${oldId}, the team ID this app had before it moved to ${app.team}. Its team ID is now ${app.id}. It still matches, because the Grove ID ${app.gid} doesn't change, but use ${idMode === "team" ? app.id : app.gid} next time.` : null;
  if (report.claude_account !== "sprout_confirmed") return { ok: false, error: "The report doesn't confirm it was run on Sprout's Claude workspace. Sign in with your Sprout account and run the check again." };
  if (!report.suggested_verdict || !Array.isArray(report.findings)) return { ok: false, error: "The report is missing its verdict or findings list." };
  let warn = movedWarn || (idMode === "grove" && fromLite ? `This report uses the team ID ${teamIdUsed}. It is accepted because the check was run on ${fmtDate(report.run_date)}, before this app moved to Grove. From now on, use the Grove ID ${app.gid}.` : null);
  if (report.check_version !== currentVersion) warn = (warn ? warn + " " : "") + `This report used check version ${report.check_version}; the current one is ${currentVersion}. SecOps may ask you to run it again.`;
  const c = report.counts || {};
  const n = (r) => report.findings.filter(f => f.result === r).length;
  if (c.blocker !== n("blocker") || c.fix_by !== n("fix_by") || c.cant_tell !== n("cant_tell")) warn = (warn ? warn + " " : "") + "The counts in the report don't match its findings list. Flagged for SecOps.";
  return { ok: true, warn, report: { ...report, app_id: app.id } };
}

// Turn a report's JSON into a self-check record and merge its findings (PRD §9).
const SEV = ["critical", "high", "medium", "low", "none"];
export function ingest(report, fileName, prevFindings, uploadedBy, uploadedOn = TODAY, prevScs = []) {
  const appId = report.app_id;
  const scId = fileName;
  const sc = {
    id: scId, appId, file: fileName, version: report.check_version, runDate: report.run_date, runBy: report.run_by,
    mode: report.mode, checked: report.checked || {}, verdict: report.suggested_verdict, urgent: !!report.urgent_exposure,
    counts: report.counts || {}, checks: report.checks || {}, summary: report.plain_summary || "", nextSteps: report.next_steps || [],
    mismatches: report.register_mismatches || [], cantTell: report.cant_tell || [], pd: report.personal_data || { level: "none" },
    notesAnswers: report.agent_notes_answers || [], uploadedBy, uploadedOn,
  };
  const changes = { late: false, reworded: [], reopened: [], rerated: [] };
  // A report whose run date is older than one already on file is kept as history only: it must not
  // reopen or close findings that a newer check has already settled.
  if (prevScs.some(s => s.appId === appId && s.id !== scId && s.runDate > report.run_date)) {
    return { sc: { ...sc, late: true }, findings: prevFindings, changes: { ...changes, late: true } };
  }
  const auto = (text) => ({ by: "Grove", date: uploadedOn, text, auto: true });
  // Findings SecOps added by hand are never matched, closed or changed by a report.
  const others = prevFindings.filter(f => f.appId !== appId || f.manual);
  const mine = prevFindings.filter(f => f.appId === appId && !f.manual);
  let nextNum = Math.max(0, ...prevFindings.map(f => f.num || 0));
  // Match each reported finding to one already on file: first by exact wording, then, for what is left,
  // by check: same rule, or the only finding dropped and the only one added under that check (a rewording).
  const pairs = new Map(), taken = new Set();
  report.findings.forEach((rf, k) => { const old = mine.find(f => f.key === findingKey(rf) && !taken.has(f.id)); if (old) { pairs.set(k, old); taken.add(old.id); } });
  report.findings.forEach((rf, k) => {
    if (pairs.has(k)) return;
    const left = mine.filter(f => !taken.has(f.id) && f.check === rf.check);
    const sameRule = left.filter(f => f.rule !== "none" && f.rule === (rf.rule || "none"));
    const newUnder = report.findings.filter((x, q) => !pairs.has(q) && x.check === rf.check).length;
    const old = sameRule.length === 1 ? sameRule[0] : left.length === 1 && newUnder === 1 ? left[0] : null;
    if (old) { pairs.set(k, old); taken.add(old.id); }
  });
  const merged = report.findings.map((rf, k) => {
    const key = findingKey(rf);
    const isDpo = !!rf.dpo || /^\[DPO\]/.test(rf.rule || "");
    const reportImpact = (rf.result === "cant_tell" ? rf.impact_if_confirmed : rf.impact) || "none";
    // DPO is a category of finding, handled by SecOps. Every DPO finding is critical, whatever the report rated it.
    const level = isDpo ? "critical" : rf.result === "note" ? "none" : reportImpact === "none" ? "low" : reportImpact;
    const old = pairs.get(k);
    if (!old) return {
      id: `${appId}:${scId}:${rf.id || k}`, key, appId, firstSeen: scId, lastSeen: scId, fid: rf.id, check: rf.check, title: rf.title,
      result: rf.result, impact: level, ifConfirmed: rf.result === "cant_tell", rule: rf.rule || "none", dpo: isDpo, reportImpact,
      evidence: rf.evidence, fix: rf.fix, deadline: level in SLA ? addWorkingDays(report.run_date, SLA[level]) : null,
      status: rf._status || "Open", notes: rf._notes || [], dpoDecision: "Pending", num: ++nextNum, confirmed: false,
      createdBy: uploadedBy, createdOn: uploadedOn, updatedBy: uploadedBy, updatedOn: uploadedOn,
    };
    let f = { ...old, lastSeen: scId, fid: rf.id, evidence: rf.evidence, fix: rf.fix }; const notes = [];
    if (old.key !== key) { changes.reworded.push({ id: old.id, from: old.title, to: rf.title }); notes.push(auto(`Reworded in the report of ${fmtDate(report.run_date)}. Was: “${old.title}”. Treated as the same finding.`)); f = { ...f, key, title: rf.title, rule: rf.rule || "none" }; }
    if (CLOSED.includes(old.status)) {
      if (old.status !== "Not reproduced on re-run") { changes.reopened.push({ id: old.id, was: old.status }); notes.push(auto(`Reported again on ${fmtDate(report.run_date)} after being marked ${old.status}. Reopened for SecOps.`)); f.regression = true; }
      f.status = "Open";
    }
    if (old.result !== rf.result || old.impact !== level) {
      const worse = SEV.indexOf(level) < SEV.indexOf(old.impact) || (rf.result === "blocker" && old.result !== "blocker");
      changes.rerated.push({ id: old.id, worse });
      notes.push(auto(`Rating changed in the report of ${fmtDate(report.run_date)}: ${old.result} / ${old.impact} → ${rf.result} / ${level}.${worse ? " Fix-by date needs SecOps to confirm again." : ""}`));
      f = { ...f, result: rf.result, impact: level, ifConfirmed: rf.result === "cant_tell", dpo: isDpo, reportImpact };
      if (worse) { const ref = level in SLA ? addWorkingDays(report.run_date, SLA[level]) : null; f.deadline = ref && old.deadline ? (ref < old.deadline ? ref : old.deadline) : ref || old.deadline; f.confirmed = false; }
    }
    return { ...f, notes: [...old.notes, ...notes], ...(notes.length || f.status !== old.status ? { updatedBy: uploadedBy, updatedOn: uploadedOn } : {}) };
  });
  const gone = mine.filter(f => !taken.has(f.id)).map(f => CLOSED.includes(f.status) ? f : {
    ...f, status: "Not reproduced on re-run", updatedBy: uploadedBy, updatedOn: uploadedOn,
    notes: [...f.notes, auto(`Not in the report uploaded ${fmtDate(uploadedOn)}. SecOps to confirm it's fixed.`)],
  });
  return { sc, findings: [...others, ...gone, ...merged], changes };
}

// ── Mock apps ─────────────────────────────────────────────────────────────────
const app = (id, name, team, owner, backup, priority, review, linkCheck, a) => ({ id, name, team, owner, backup, priority, review, linkCheck, secopsNotes: "", purpose: "", ...a });
export const APPS = [
  app("CSM-03", "Ticket Reply Helper", "CSM", "Ana Reyes", "Joel Santos", "Critical", "In review", "Login required", {
    purpose: "Drafts replies to support tickets for agents to review and send.",
    inUse: "Yes, live", usedBy: "Internal", runs: "Vercel, Sprout team", link: "https://ticket-helper.example.sprout", backend: "Backend, Sprout Google sign-in",
    data: "Business data (clients, finance, sales)", ai: "Yes, Sprout account", connects: "Zendesk, Jira", secopsNotes: "Confirm the AI provider and account, and how long ticket text is kept." }),
  app("CSM-08", "Client Onboarding Tracker", "CSM", "Ana Reyes", "", "High", "Not started", "Not checked", {
    purpose: "Tracks onboarding steps per client and emails a weekly status.",
    inUse: "Yes, live", usedBy: "Internal and clients", runs: "Google Workspace (Apps Script)", link: "", backend: "Backend, sign-in not confirmed",
    data: "Business data (clients, finance, sales)", ai: "Yes, account not confirmed", connects: "Google Sheets, Gmail", secopsNotes: "Confirm who can open the web app and as whom it runs." }),
  app("CSM-11", "Attendance File Merger", "CSM", "Ana Reyes", "", "Standard", "Not started", "Not checked", {
    purpose: "Merges two attendance exports into one sheet, in the browser.",
    inUse: "Not stated", usedBy: "Internal", runs: "File on a computer", link: "", backend: "No backend", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "" }),
  app("CSM-14", "Allowance Sheet Builder", "CSM", "Joel Santos", "", "High", "Not started", "Not checked", {
    purpose: "Builds the monthly allowance upload sheet from a client's list.",
    inUse: "Not mine", usedBy: "Clients", runs: "Vercel, Sprout team", link: "", backend: "Backend, sign-in not confirmed",
    data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "", secopsNotes: "Owner says it isn't theirs. Team lead to name the owner." }),
  app("MPS-04", "Timesheet Flow", "MPS", "Paolo Lim", "Rica Dizon", "Critical", "Fixes required", "Exposed", {
    purpose: "Collects client employee overtime and attendance disputes for payroll.",
    inUse: "Yes, live", usedBy: "Internal", runs: "Vercel, personal account", link: "https://timesheet-flow.example.app", backend: "Backend, Sprout Google sign-in",
    data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "Google Drive", secopsNotes: "Client employee attendance and dispute data on a public URL. Confirm sign-in and storage." }),
  app("MPS-06", "Ops Hub", "MPS", "Paolo Lim", "", "Critical", "Fixes required", "Login required", {
    purpose: "Team performance and leads dashboard for MPS.",
    inUse: "Yes, live", usedBy: "Internal", runs: "Vercel, personal account", link: "https://ops-hub.example.app", backend: "Backend, Sprout Google sign-in",
    data: "Business data (clients, finance, sales)", ai: "No", connects: "Google Drive" }),
  app("TECH-02", "PDF Splitter", "TECH", "Dana Yu", "Ken Ong", "Critical", "In review", "Login required", {
    purpose: "Splits bulk payslip PDFs into one file per employee for clients.",
    inUse: "Yes, live", usedBy: "Clients", runs: "Sprout Azure", link: "https://pdf-splitter.example.sprout", backend: "Backend, other login",
    data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "Keycloak, Google Drive", secopsNotes: "External use. Confirm what PDFs it handles and where they are stored." }),
  app("TC-021", "Bonus Calculator Macro", "TC", "Miko Cruz", "Bea Ramos", "High", "Approved", "Not checked", {
    purpose: "Excel macro that computes fiscal bonus from a payroll register export.",
    inUse: "Yes, live", usedBy: "Clients", runs: "File on a computer", link: "", backend: "No backend", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "Sprout API (client enters keys each run)" }),
  app("TC-034", "Biologs Uploader", "TC", "Miko Cruz", "", "High", "Not started", "Not checked", {
    purpose: "Uploads time-in and time-out logs from a biometric device to Sprout HR.",
    inUse: "Yes, live", usedBy: "Clients", runs: "File on a computer", link: "", backend: "No backend", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "Sprout HR API", secopsNotes: "Runs at the client. Confirm how credentials are stored and how updates ship." }),
  app("TC-040", "Payroll Report Converter", "TC", "Bea Ramos", "Miko Cruz", "High", "Approved + fix-by", "Not checked", {
    purpose: "Converts a client's payroll report into the upload template.",
    inUse: "Yes, live", usedBy: "Clients", runs: "File on a computer", link: "", backend: "No backend", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "" }),
  app("FIN-01", "Invoice Matcher", "FIN", "Carla Uy", "Noel Sy", "High", "Approved", "Login required", {
    purpose: "Matches supplier invoices to purchase orders and flags differences.",
    inUse: "Yes, live", usedBy: "Internal", runs: "Vercel, Sprout team", link: "https://invoice-matcher.example.sprout", backend: "Backend, Sprout Google sign-in",
    data: "Business data (clients, finance, sales)", ai: "No", connects: "NetSuite" }),
  app("FIN-05", "Old Budget Macro", "FIN", "Carla Uy", "", "Retire / confirm", "Retired", "Not checked", {
    purpose: "Replaced by the finance planning tool in 2025.",
    inUse: "No, retire it", usedBy: "Internal", runs: "File on a computer", link: "", backend: "No backend", data: "Business data (clients, finance, sales)", ai: "No", connects: "" }),
  app("HR-02", "Leave Balance Bot", "HR", "Not stated", "", "Critical", "Not started", "Not checked", {
    purpose: "Chat bot that answers leave balance questions.",
    inUse: "Not live yet", usedBy: "Internal", runs: "Other", link: "", backend: "Backend, Sprout Google sign-in",
    data: "Employee data (payroll, bank, IDs, tax, health)", ai: "Yes, account not confirmed", connects: "Sprout HR API, Google Chat", secopsNotes: "Gate before go-live. Confirm AI provider and account." }),
];

// ── Mock reports, in the check's own machine-readable format (v1.3 §6) ─────────
const rep = (app_id, app_name, run_date, run_by, mode, suggested_verdict, checks, findings, extra = {}) => ({
  check_version: "1.3", app_id, app_name, run_date, run_by, mode, suggested_verdict, checks, findings, claude_account: "sprout_confirmed",
  urgent_exposure: false, checked: { code: mode === "code_and_commands", git_history: mode === "code_and_commands" ? "yes" : "not_a_repo", live_link: mode === "code_and_commands" ? "auto" : "no", other: "" },
  counts: { blocker: findings.filter(f => f.result === "blocker").length, cant_tell: findings.filter(f => f.result === "cant_tell").length, fix_by: findings.filter(f => f.result === "fix_by").length, note: findings.filter(f => f.result === "note").length, dpo: findings.filter(f => f.dpo).length },
  personal_data: { level: "none" }, register_mismatches: [], cant_tell: [], agent_notes_answers: [], plain_summary: "", next_steps: [], ...extra,
});
const webChecks = (o = {}) => ({ C1: "pass", C2: "pass", C3: "not_applicable", C4: "pass", C5: "pass", C6: "pass", C7: "pass", C8: "pass", C11: "pass", C13: "pass", C14: "pass", C15: "pass", ...o });
const macroChecks = (o = {}) => ({ C2: "pass", C4: "pass", C9: "pass", C13: "pass", C14: "pass", ...o });

const CSM03_LOGS = { id: "F2", check: "C14", title: "Ticket requester emails are written to server logs", result: "fix_by", impact: "low", rule: "[DPO] no personal data in logs", dpo: true, evidence: "api/draft.js:41, logger call writes the whole ticket object (fields: requester_email, requester_name, subject)", fix: "Log the ticket ID only." };
const CSM03_AI = { id: "F3", check: "C15", title: "AI-drafted replies are not labelled", result: "note", impact: "none", rule: "[DPO] AI notice", dpo: true, evidence: "src/DraftPanel.jsx, draft shown with no AI label", fix: "Add “AI draft, check before sending” above the draft." };
const CSM03_PD = { level: "personal", whose: ["contacts"], approx_people: "about 2,000 client contacts", categories: ["names", "work emails", "free text in tickets"],
  stores: [{ where: "Supabase table drafts", fields: ["ticket_id", "requester_email", "draft_text"], account: "sprout", region: "Singapore" }],
  recipients: [{ service: "Claude API", fields: ["subject", "ticket body", "requester_name"], account: "sprout", country: "US" }],
  outputs: ["Draft reply text shown to the agent"], deletion: "Drafts kept indefinitely", subject_requests: "by_hand", dpo_reviewed: "dont_know", client_data_purpose: "not applicable" };

export const REPORTS = [
  { file: "SECURITY-CHECK_CSM-03_TicketReplyHelper_2026-12-09.md", by: "Ana Reyes", on: "2026-12-09", report: rep("CSM-03", "Ticket Reply Helper", "2026-12-09", "Ana Reyes", "code_and_commands", "approve_with_fix_by",
    webChecks({ C6: "fix_by", C14: "fix_by", C15: "note" }), [
      { id: "F1", check: "C6", title: "Code is in a personal GitHub account", result: "fix_by", impact: "medium", rule: "code not in the Sprout GitHub organization", dpo: false, evidence: "git remote -v points to a personal account", fix: "Move the repository to the Sprout GitHub organization.", _status: "Fixing", _notes: [{ by: "Ana Reyes", date: "2026-12-10", text: "Asked Platform Ops to create the repo in the Sprout org." }] },
      CSM03_LOGS, CSM03_AI,
    ], {
      plain_summary: "Your app asks people to sign in before it shows anything, and no keys or passwords were found in the code. Three things need attention: the code lives in a personal GitHub account, ticket requesters' emails are being written to logs, and AI drafts aren't labelled as AI. None of these stop approval, but two have a date to fix by.",
      next_steps: ["Ask Platform Ops to move the code to the Sprout GitHub organization.", "Change the logging so it records the ticket ID only, not the requester's email.", "Add a short “AI draft” label above drafted replies."],
      personal_data: CSM03_PD,
      register_mismatches: [{ field: "Data it touches", owner_said: "Business data (clients, finance, sales)", found: "Also holds client contacts' names and emails (personal data)" }],
      agent_notes_answers: [{ note: "Confirm the AI provider and account, and how long ticket text is kept.", answer: "Claude API on a Sprout-owned key (owner confirmed). Draft text is kept indefinitely in the drafts table; no clean-up job found." }],
    }) },
  { file: "SECURITY-CHECK_MPS-04_TimesheetFlow_2026-12-11.md", by: "Paolo Lim", on: "2026-12-11", report: rep("MPS-04", "Timesheet Flow", "2026-12-11", "Paolo Lim", "code_and_commands", "exclude",
    webChecks({ C1: "blocker", C5: "cant_tell", C6: "fix_by", C13: "fix_by" }), [
      { id: "F1", check: "C1", title: "Attendance and dispute records are returned without sign-in", result: "blocker", impact: "critical", rule: "[DPO] data or an API reachable without login", dpo: true, evidence: "GET /api/disputes → 200 with records, no cookies sent (fields: employee_name, employee_id, client, date, hours, reason; about 340 rows)", fix: "Require a signed-in Sprout session on every /api route. Until then, take the app offline." },
      { id: "F2", check: "C6", title: "Hosted on a personal Vercel account; holds sensitive personal data", result: "fix_by", impact: "medium", rule: "[DPO] personal Vercel/hosting account", dpo: true, evidence: "Owner confirmed the Vercel account is a personal Hobby account", fix: "Ask Platform Ops to move hosting to the Sprout Vercel team." },
      { id: "F3", check: "C13", title: "Nothing records who opened or exported the records", result: "fix_by", impact: "low", rule: "[DPO] access to sensitive personal data is logged", dpo: true, evidence: "No logging calls on the read or export routes", fix: "Log the signed-in user's email and the action on read and export." },
      { id: "F4", check: "C5", title: "Library audit could not run", result: "cant_tell", impact_if_confirmed: "medium", rule: "none", dpo: false, evidence: "package-lock.json present; npm not on this machine", fix: "SecOps to run OSV-Scanner on package-lock.json." },
    ], {
      urgent_exposure: true,
      plain_summary: "There is a serious problem: anyone with the link can read attendance and dispute records without signing in. This needs action today. The app is also on a personal hosting account and keeps no record of who looked at the data.",
      next_steps: ["Contact SecOps today, before anything else.", "Contact the Legal & Data Protection Office today: personal data may have been exposed.", "Take the app offline or put every data route behind sign-in.", "Ask Platform Ops to move hosting to the Sprout Vercel team.", "Add logging of who opens or exports records."],
      cant_tell: [{ check: "C5", missing_fact: "Result of a dependency audit on package-lock.json" }],
      personal_data: { level: "sensitive", whose: ["client_employees"], approx_people: "about 340", categories: ["attendance", "overtime", "dispute reasons", "employee IDs"],
        stores: [{ where: "Supabase table disputes", fields: ["employee_name", "employee_id", "client", "date", "hours", "reason"], account: "personal", region: "not shown" }],
        recipients: [{ service: "Google Drive (exports)", fields: ["all dispute fields"], account: "sprout", country: "not shown" }],
        outputs: ["Excel export emailed to the payroll team as a plain attachment"], deletion: "Kept indefinitely", subject_requests: "by_hand", dpo_reviewed: "no",
        client_data_purpose: "Payroll processing for the client; looks like part of the client's service",
        exposure: { kinds: "attendance, overtime and dispute records with employee names and IDs", approx_people: "about 340", since: "2026-10-02", access_logs: "no" } },
      register_mismatches: [{ field: "Backend and sign-in", owner_said: "Backend, Sprout Google sign-in", found: "Pages need sign-in, but the /api routes do not" }],
      agent_notes_answers: [{ note: "Client employee attendance and dispute data on a public URL. Confirm sign-in and storage.", answer: "Sign-in is on the pages only. Data routes answer without it. Stored in a Supabase project on the owner's personal account." }],
    }) },
  { file: "SECURITY-CHECK_MPS-06_OpsHub_2026-12-11.md", by: "Paolo Lim", on: "2026-12-11", report: rep("MPS-06", "Ops Hub", "2026-12-11", "Paolo Lim", "code_and_commands", "exclude",
    webChecks({ C2: "blocker", C6: "fix_by" }), [
      { id: "F1", check: "C2", title: "A Google API key is in the page sent to every visitor", result: "blocker", impact: "high", rule: "a key, password or token in the page, file, macro or repo (including history)", dpo: false, evidence: "dist/assets/index-*.js, Google API key AIza… (39 chars), also in git history since 2026-08-19", fix: "Create a new key and revoke the old one first. Then move the call to the server and remove the key from the code." },
      { id: "F2", check: "C6", title: "Hosted on a personal Vercel account", result: "fix_by", impact: "medium", rule: "personal Vercel/hosting account, but sign-in is in place", dpo: false, evidence: "Owner confirmed a personal Hobby account", fix: "Ask Platform Ops to move hosting to the Sprout Vercel team." },
    ], {
      plain_summary: "The app asks for sign-in, which is good. But a Google key is inside the page every visitor downloads, so anyone who signs in could copy and use it. That has to be replaced before the app can be approved.",
      next_steps: ["Ask SecOps to help create a new Google key and revoke the old one.", "Then remove the key from the code and call Google from the server instead.", "Ask Platform Ops to move hosting to the Sprout Vercel team."],
    }) },
  { file: "SECURITY-CHECK_TECH-02_PdfSplitter_2026-12-10.md", by: "Dana Yu", on: "2026-12-10", report: rep("TECH-02", "PDF Splitter", "2026-12-10", "Dana Yu", "code_and_commands", "secops_review",
    webChecks({ C4: "cant_tell", C14: "fix_by" }), [
      { id: "F1", check: "C4", title: "AI summary feature switches on with a setting; unclear if it is set", result: "cant_tell", impact_if_confirmed: "high", rule: "[DPO] personal data sent to AI on a personal account or a non-approved provider", dpo: true, evidence: "server/summary.js calls an AI endpoint only when SUMMARY_API_KEY and SUMMARY_BASE_URL exist; owner doesn't know if they are set in Azure", fix: "Check the app's settings in Azure. If unused, remove the code." },
      { id: "F2", check: "C14", title: "Uploaded payslip PDFs are never deleted", result: "fix_by", impact: "low", rule: "[DPO] keep personal data only as long as it's needed", dpo: true, evidence: "Blob container uploads has no lifecycle rule; no clean-up job in the code", fix: "Delete uploads and split files after 7 days with a storage lifecycle rule." },
    ], {
      plain_summary: "Sign-in is in place and no keys were found. One thing couldn't be checked: the code can send payslip text to an AI service if two settings exist, and you weren't sure whether they do. SecOps needs to look at that before deciding. Uploaded payslips are also kept forever.",
      next_steps: ["Ask whoever manages the Azure app to check whether SUMMARY_API_KEY and SUMMARY_BASE_URL exist (names only).", "Set uploads to delete themselves after 7 days."],
      cant_tell: [{ check: "C4", missing_fact: "Whether SUMMARY_API_KEY and SUMMARY_BASE_URL are set in the Azure app settings, and to which host" }],
      personal_data: { level: "sensitive", whose: ["client_employees"], approx_people: "several thousand, across clients", categories: ["payslips", "pay amounts", "government numbers"],
        stores: [{ where: "Azure Blob container uploads", fields: ["payslip PDF files"], account: "sprout", region: "Southeast Asia" }],
        recipients: [], outputs: ["One PDF per employee, downloaded by the client user"], deletion: "Kept indefinitely", subject_requests: "by_hand", dpo_reviewed: "dont_know",
        client_data_purpose: "Payslip distribution for the client; part of the client's service" },
      agent_notes_answers: [{ note: "External use. Confirm what PDFs it handles and where they are stored.", answer: "Bulk payslip PDFs uploaded by client HR users. Stored in an Azure Blob container on the Sprout subscription, Southeast Asia region." }],
    }) },
  { file: "SECURITY-CHECK_TC-021_BonusCalculatorMacro_2026-12-08.md", by: "Miko Cruz", on: "2026-12-08", report: rep("TC-021", "Bonus Calculator Macro", "2026-12-08", "Miko Cruz", "chat_files", "no_issues",
    macroChecks({ C9: "note" }), [
      { id: "F1", check: "C9", title: "Calls the Sprout API when the user clicks Run", result: "note", impact: "none", rule: "none", dpo: false, evidence: "Module1.bas, WinHttp request to the Sprout API on button click; keys typed by the user each run and not saved", fix: "No fix needed." },
    ], { plain_summary: "Nothing wrong was found. The macro is signed, doesn't run anything when the file opens, and doesn't keep the client's keys.", next_steps: ["No action is needed."],
      personal_data: { level: "sensitive", whose: ["client_employees"], approx_people: "one client's employees per run", categories: ["payroll"], stores: [{ where: "The workbook on the client's computer", fields: ["employee_id", "name", "basic_pay", "bonus"], account: "client", region: "Philippines" }], recipients: [], outputs: ["Bonus upload template (Excel)"], deletion: "Client keeps or deletes the file", subject_requests: "by_hand", dpo_reviewed: "yes", client_data_purpose: "Bonus computation; part of the client's service" } }) },
  { file: "SECURITY-CHECK_TC-040_PayrollReportConverter_2026-12-07.md", by: "Bea Ramos", on: "2026-12-07", report: rep("TC-040", "Payroll Report Converter", "2026-12-07", "Bea Ramos", "chat_files", "approve_with_fix_by",
    macroChecks({ C9: "fix_by" }), [
      { id: "F1", check: "C9", title: "The macro is not digitally signed", result: "fix_by", impact: "low", rule: "unsigned macro", dpo: false, evidence: "Excel shows no publisher name when enabling macros", fix: "Ask SecOps for the Sprout code-signing certificate and sign the macro.", _status: "Fixed – awaiting SecOps", _notes: [{ by: "Bea Ramos", date: "2026-12-12", text: "Signed with the Sprout certificate; new file sent to the client." }] },
    ], { plain_summary: "The macro does nothing risky. The only thing to fix is that it isn't signed, so Excel can't show who made it.", next_steps: ["Ask SecOps for the Sprout code-signing certificate and sign the macro."] }) },
  { file: "SECURITY-CHECK_FIN-01_InvoiceMatcher_2026-12-05.md", by: "Carla Uy", on: "2026-12-05", report: rep("FIN-01", "Invoice Matcher", "2026-12-05", "Carla Uy", "code_and_commands", "no_issues", webChecks(), [],
    { plain_summary: "Nothing wrong was found. The app needs Sprout sign-in, uses a shared NetSuite integration account, and holds no personal data.", next_steps: ["No action is needed."] }) },
];

// Sample uploads for the demo button on the Self-check tab.
export const SAMPLES = {
  "CSM-08": { file: "SECURITY-CHECK_CSM-08_ClientOnboardingTracker_2026-12-14.md", report: rep("CSM-08", "Client Onboarding Tracker", "2026-12-14", "Ana Reyes", "code_and_commands", "approve_with_fix_by",
    { C1: "pass", C2: "pass", C4: "pass", C6: "pass", C7: "note", C8: "pass", C10: "fix_by", C11: "pass", C13: "note", C14: "pass", C15: "not_applicable" }, [
      { id: "F1", check: "C10", title: "The script asks for full Google Drive access but only reads one folder", result: "fix_by", impact: "medium", rule: "broad Apps Script scopes", dpo: false, evidence: "appsscript.json lists auth/drive; code only calls DriveApp.getFolderById and getFiles", fix: "Replace auth/drive with auth/drive.readonly." },
      { id: "F2", check: "C7", title: "Client names are written to the sheet without escaping a leading =", result: "note", impact: "none", rule: "none", dpo: false, evidence: "Code.gs:88 appendRow with form text", fix: "Prefix values that start with = + - @ with a single quote." },
      { id: "F3", check: "C13", title: "No backup person is named", result: "note", impact: "none", rule: "none", dpo: false, evidence: "Owner answered: none", fix: "Name a backup in the register." },
    ], { plain_summary: "Only people at Sprout can open the tracker, and no keys were found. The script asks Google for more Drive access than it uses; that should be narrowed. There's no AI in the code, so the register answer can be changed to No.",
      next_steps: ["Change the Drive permission in appsscript.json to read-only.", "Name a backup person in the register."],
      register_mismatches: [{ field: "Sends data to AI?", owner_said: "Yes, account not confirmed", found: "No AI calls in the code" }, { field: "Backend and sign-in", owner_said: "Backend, sign-in not confirmed", found: "Apps Script web app, Anyone within Sprout, Execute as: User accessing" }],
      agent_notes_answers: [{ note: "Confirm who can open the web app and as whom it runs.", answer: "Live deployment (read out by the owner): Who has access = Anyone within Sprout; Execute as = User accessing the web app." }] }) },
  "CSM-03": { file: "SECURITY-CHECK_CSM-03_TicketReplyHelper_2026-12-14.md", report: rep("CSM-03", "Ticket Reply Helper", "2026-12-14", "Ana Reyes", "code_and_commands", "approve_with_fix_by",
    webChecks({ C14: "fix_by", C15: "note" }), [{ ...CSM03_LOGS, id: "F1" }, { ...CSM03_AI, id: "F2" }], {
      plain_summary: "The code is now in the Sprout GitHub organization, so that item is gone. Two things remain: requester emails in the logs, and the missing AI label.",
      next_steps: ["Change the logging so it records the ticket ID only.", "Add a short “AI draft” label above drafted replies."], personal_data: CSM03_PD }) },
};

export function initialState() {
  let findings = []; const selfChecks = [];
  for (const r of REPORTS) { const out = ingest(r.report, r.file, findings, r.by, r.on, selfChecks); findings = out.findings; selfChecks.push(out.sc); }
  // SecOps has already confirmed fix-by dates on the apps it has decided.
  findings = findings.map(f => ["MPS-04", "MPS-06", "TC-021", "TC-040", "FIN-01"].includes(f.appId) ? { ...f, confirmed: true } : f);
  const reviews = [
    { appId: "MPS-04", by: "Marco Tan", date: "2026-12-11", status: "Fixes required", reason: "Data routes answer without sign-in. Owner asked to take the app offline today." },
    { appId: "MPS-06", by: "Marco Tan", date: "2026-12-12", status: "Fixes required", reason: "Key confirmed live. Rotate, then re-run the check." },
    { appId: "TC-021", by: "Marco Tan", date: "2026-12-09", status: "Approved", reason: "Spot-checked the exported modules; matches the report." },
    { appId: "TC-040", by: "Marco Tan", date: "2026-12-09", status: "Approved + fix-by", reason: "Approved; sign the macro by the deadline." },
    { appId: "FIN-01", by: "Marco Tan", date: "2026-12-08", status: "Approved", reason: "Link check and repo confirmed." },
  ];
  const activity = [
    ...REPORTS.map(r => ({ appId: r.report.app_id, by: r.by, date: r.on, text: `Uploaded ${r.file}` })),
    ...reviews.map(r => ({ appId: r.appId, by: r.by, date: r.date, text: `Review status set to ${r.status}` })),
  ];
  // People with a role. One person can hold several roles and lead several teams.
  // People without a role (owners, backups) get a row here only once an Admin disables them.
  const roles = [
    { name: "Marco Tan", email: "marco.tan@sprout.ph", roles: ["SecOps"], teams: [] },
    { name: "Iris Go", email: "iris.go@sprout.ph", roles: ["SecOps"], teams: [] },
    { name: "Lia Cruz", email: "lia.cruz@sprout.ph", roles: ["SecOps"], teams: [] },
    { name: "Grace Lim", email: "grace.lim@sprout.ph", roles: ["Team lead"], teams: ["CSM"] },
    { name: "Rica Dizon", email: "rica.dizon@sprout.ph", roles: ["Team lead"], teams: ["MPS"] },
    { name: "Bea Ramos", email: "bea.ramos@sprout.ph", roles: ["Team lead"], teams: ["TC"] },
    { name: "Sam Rivera", email: "sam.rivera@sprout.ph", roles: ["Admin"], teams: [] },
  ];
  const teams = [
    { code: "CSM", name: "Customer Success" }, { code: "MPS", name: "Managed Payroll Services" }, { code: "TC", name: "Technical Consulting" },
    { code: "TECH", name: "Technology" }, { code: "FIN", name: "Finance" }, { code: "HR", name: "People" },
  ];
  const cycles = [CYCLE, { name: "Jun 2027 revalidation", updateBy: "2027-06-11", reviewFrom: "2027-06-14", reviewTo: "2027-07-09", publish: "2027-07-09" }];
  const checkFile = { version: CHECK_VERSION, file: "sprout-app-security-check.md", updatedOn: "2026-11-30", by: "Marco Tan" };
  const uploads = [
    ...REPORTS.map(r => ({ date: r.on, by: r.by, appId: r.report.app_id, file: r.file, ok: true, reason: "" })),
    { date: "2026-12-10", by: "Paolo Lim", appId: "MPS-06", file: "ops hub security check.md", ok: false, reason: "File name doesn't match the pattern" },
    { date: "2026-12-11", by: "Miko Cruz", appId: "TC-034", file: "SECURITY-CHECK_TC-034_BiologsUploader_2026-12-11.md", ok: false, reason: "The “Data for SecOps” block is broken" },
  ].sort((a, b) => a.date.localeCompare(b.date));
  // These apps came over from Grove Lite on the day Grove took over (portedOn). Apps registered in Grove have no portedOn.
  const withGid = APPS.map((a, i) => ({ ...a, gid: `GRV-${String(i + 1).padStart(4, "0")}`, portedOn: TODAY }));
  return { apps: withGid, findings, selfChecks, reviews, activity, roles, teams, cycles, checkFile, uploads, imported: false, settings: { reportIds: "grove" } };
}

// Rows the Admin "import" demo adds, shaped like a register sheet export.
export const IMPORT_ROWS = [
  app("HR-03", "Onboarding Checklist Bot", "HR", "Not stated", "", "High", "Not started", "Not checked", { purpose: "Imported from the register sheet.", inUse: "Not stated", usedBy: "Internal", runs: "Other", link: "", backend: "Backend, sign-in not confirmed", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "Yes, account not confirmed", connects: "" }),
  app("FIN-06", "Expense Receipt Reader", "FIN", "Noel Sy", "", "Critical", "Not started", "Not checked", { purpose: "Imported from the register sheet.", inUse: "Yes, live", usedBy: "Internal", runs: "Vercel, personal account", link: "", backend: "Backend, no login", data: "Business data (clients, finance, sales)", ai: "Yes, personal account", connects: "NetSuite" }),
  app("TC-041", "Leave Converter Macro", "TC", "Miko Cruz", "", "Standard", "Not started", "Not checked", { purpose: "Imported from the register sheet.", inUse: "Yes, live", usedBy: "Clients", runs: "File on a computer", link: "", backend: "No backend", data: "Employee data (payroll, bank, IDs, tax, health)", ai: "No", connects: "" }),
];
