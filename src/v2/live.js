// Grove v2 live mode: reads the real reg_ tables with the person's own Grove sign-in.
// It shares the Supabase client and session with Grove v1 and never writes to a v1 table.
import { supabase } from "../lib/supabase.js";
import { CYCLE, CHECK_VERSION } from "./mock.js";

const DOMAINS = ["sprout.ph", "sproutsolutions.io"];
const ROLE_LABEL = { secops: "SecOps", team_lead: "Team lead", admin: "Admin", system_admin: "System admin" };
export const allowedEmail = (email) => DOMAINS.includes((email || "").split("@")[1]);

export const signIn = () => supabase.auth.signInWithOAuth({
  provider: "google",
  options: { redirectTo: `${window.location.origin}/v2`, scopes: "profile email" },
});
export const signOut = () => supabase.auth.signOut();
export const getSession = async () => (await supabase.auth.getSession()).data.session;
export const onAuthChange = (fn) => supabase.auth.onAuthStateChange((_e, s) => fn(s)).data.subscription;

const missing = (e) => !!e && (["42P01", "42883", "PGRST205", "PGRST202"].includes(e.code) || /does not exist|schema cache/i.test(e.message || ""));

// Returns { status: "ready", me, state } | { status: "setup" } | { status: "disabled" } | { status: "error", message }
export async function loadLive(session) {
  const email = session.user.email.toLowerCase();
  const active = await supabase.rpc("reg_active");
  if (missing(active.error)) return { status: "setup" };
  if (active.error) return { status: "error", message: active.error.message };
  if (active.data !== true) return { status: "disabled" };

  const [teams, users, roles, apps, cycles, settings, activity, profiles, checks, finds, comments, outline] = await Promise.all([
    supabase.from("reg_teams").select("*").order("code"),
    supabase.from("reg_users").select("*"),
    supabase.from("reg_roles").select("*"),
    supabase.from("reg_apps").select("*").order("gid"),
    supabase.from("reg_cycles").select("*").order("review_from"),
    supabase.from("reg_settings").select("*").maybeSingle(),
    supabase.from("reg_activity").select("*").order("at", { ascending: false }).limit(500),
    supabase.from("profiles").select("email, display_name, is_admin"),   // read only: names, and who is already a Grove admin
    // Self-checks and findings (migration 31). The database returns only the apps this person may see in detail.
    supabase.from("reg_self_checks").select("*").order("run_date").order("id"),
    supabase.from("reg_findings").select("*").order("id"),
    supabase.from("reg_finding_comments").select("*").order("at").order("id"),
    supabase.rpc("reg_app_outline"),
  ]);
  const failed = [teams, users, roles, apps, cycles, settings, activity].find(r => r.error);
  if (failed) return missing(failed.error) ? { status: "setup" } : { status: "error", message: failed.error.message };
  // Until migration 31 has been run these four are simply empty, and the register works as before.
  const later = [checks, finds, comments, outline].find(r => r.error && !missing(r.error));
  if (later) return { status: "error", message: later.error.message };
  const rowsOf = (r) => r.error ? [] : r.data || [];

  const profileBy = Object.fromEntries((profiles.data || []).map(p => [(p.email || "").toLowerCase(), p]));
  const nameOf = (e) => (users.data.find(u => u.email === e)?.name) || profileBy[e]?.display_name || e.split("@")[0];

  // One entry per person: several roles, several teams.
  const people = {};
  const person = (e) => (people[e] ||= { name: nameOf(e), email: e, roles: [], teams: [], disabled: false });
  for (const u of users.data) person(u.email).disabled = u.disabled;
  for (const r of roles.data) {
    const p = person(r.email);
    if (!p.roles.includes(ROLE_LABEL[r.role])) p.roles.push(ROLE_LABEL[r.role]);
    if (r.team && !p.teams.includes(r.team)) p.teams.push(r.team);
  }
  // Grove v1 admins are Admins here too. That comes from v1 and can only be changed there.
  for (const p of profiles.data || []) if (p.is_admin && p.email) { const x = person(p.email.toLowerCase()); x.v1Admin = true; if (!x.roles.includes("Admin")) x.roles.push("Admin"); }

  const meta = session.user.user_metadata || {};
  const me = { email, name: meta.full_name || meta.name || nameOf(email), team: "" };
  if (people[email]) people[email].name = me.name;

  const appRows = apps.data.map(a => ({
    gid: a.gid, id: a.team_id, team: a.team, formerIds: a.former_ids || [], name: a.name, purpose: a.purpose,
    owner: a.owner_name, ownerEmail: a.owner_email, backup: a.backup, inUse: a.in_use, usedBy: a.used_by, runs: a.runs, link: a.link,
    backend: a.backend, data: a.data, ai: a.ai, connects: a.connects, priority: a.priority, review: a.review, linkCheck: a.link_check,
    secopsNotes: a.secops_notes, portedOn: a.ported_on, createdBy: a.created_by, createdOn: (a.created_at || "").slice(0, 10),
    updatedBy: a.updated_by, updatedOn: (a.updated_at || "").slice(0, 10),
  }));
  const teamIdOf = Object.fromEntries(appRows.map(a => [a.gid, a.id]));

  const day = (t) => (t || "").slice(0, 10);
  const selfChecks = rowsOf(checks).filter(s => teamIdOf[s.app]).map(s => ({
    id: String(s.id), appId: teamIdOf[s.app], file: s.file, version: s.check_version, runDate: s.run_date, runBy: s.run_by, mode: s.mode,
    checked: s.checked || {}, verdict: s.verdict, urgent: s.urgent, counts: s.counts || {}, checks: s.checks || {}, summary: s.summary,
    nextSteps: s.next_steps || [], mismatches: s.mismatches || [], cantTell: s.cant_tell || [], pd: s.personal_data || { level: "none" },
    notesAnswers: s.notes_answers || [], uploadedBy: s.uploaded_by, uploadedOn: s.uploaded_on, late: s.late, fromLite: s.source === "grove_lite",
  }));
  const notesOf = {};
  for (const c of rowsOf(comments)) (notesOf[c.finding] ||= []).push({ id: c.id, by: c.author, date: day(c.at), text: c.body, auto: c.auto, ...(c.edited_at ? { edited: day(c.edited_at) } : {}) });
  const findings = rowsOf(finds).filter(f => teamIdOf[f.app]).map(f => ({
    id: "f" + f.id, num: f.id, key: f.key, appId: teamIdOf[f.app], firstSeen: f.first_seen == null ? null : String(f.first_seen), lastSeen: f.last_seen == null ? null : String(f.last_seen),
    manual: f.manual, fid: f.fid, check: f.check_code, title: f.title, result: f.result, impact: f.impact, ifConfirmed: f.if_confirmed, reportImpact: f.report_impact,
    rule: f.rule, dpo: f.dpo, evidence: f.evidence, fix: f.fix, deadline: f.deadline, confirmed: f.confirmed, status: f.status, dpoDecision: f.dpo_decision,
    legalConsulted: f.legal_consulted || undefined, regression: f.regression, notes: notesOf[f.id] || [], fromLite: f.source === "grove_lite",
    createdBy: f.created_by, createdOn: day(f.created_at), updatedBy: f.updated_by, updatedOn: day(f.updated_at),
  }));
  // For apps whose detail this person may not see: only whether a check exists and the status, never the reason.
  const outlineOf = Object.fromEntries(rowsOf(outline).filter(o => teamIdOf[o.app]).map(o => [teamIdOf[o.app], { hasCheck: o.has_check, status: o.status }]));

  const state = {
    apps: appRows, findings, selfChecks, outline: outlineOf, reviews: [], uploads: [], imported: false,
    roles: Object.values(people),
    // Everyone who has ever signed in to Grove: the list team leads and roles are picked from.
    directory: (profiles.data || []).filter(p => p.email).map(p => ({ name: p.display_name || p.email.split("@")[0], email: p.email.toLowerCase() })),
    teams: teams.data.map(t => ({ code: t.code, name: t.name, disabled: t.disabled, nextNum: t.next_num })),
    cycles: cycles.data.length ? cycles.data.map(c => ({ name: c.name, updateBy: c.update_by, reviewFrom: c.review_from, reviewTo: c.review_to, publish: c.publish })) : [CYCLE],
    checkFile: { version: CHECK_VERSION, file: "sprout-app-security-check.md", updatedOn: "", by: "" },
    settings: { reportIds: settings.data?.report_ids || "grove" },
    activity: activity.data.slice().reverse().map(r => ({
      appId: r.tbl === "reg_apps" ? teamIdOf[r.row_key] || null : null, by: r.actor, role: r.actor_roles,
      date: r.at.slice(0, 10), time: r.at.slice(11, 16),
      text: r.event === "update" ? "" : `${r.tbl.replace("reg_", "")} ${r.row_key || ""}: ${r.event}`,
      ...(r.event === "update" ? { field: r.field, label: `${r.row_key} ${r.field}`, from: r.old_value ?? "", to: r.new_value ?? "" } : {}),
    })),
  };
  return { status: "ready", me, state };
}

// ── Saving ──────────────────────────────────────────────────────────────────
// Every function returns { data } or { error }. The database decides who may do what (migration 27);
// these only send the request. Writes run one at a time, in the order they were asked for.
const fail = (e) => ({ error: e?.message || String(e) });
const row = async (q) => {
  const { data, error } = await q.select();
  if (error) return fail(error);
  return data?.length ? { data: data[0] } : { error: "the database refused the change" };
};
const roleKey = (role, team) => `${role}|${team || ""}`;
const known = (people) => supabase.from("reg_users").upsert(people.map(p => ({ email: p.email.toLowerCase(), name: p.name })), { onConflict: "email", ignoreDuplicates: true });

const writes = {
  addApp: (cols) => row(supabase.from("reg_apps").insert(cols)),
  updateApp: (gid, cols) => row(supabase.from("reg_apps").update(cols).eq("gid", gid)),
  changeTeam: (gid, team) => row(supabase.from("reg_apps").update({ team }).eq("gid", gid)),
  addTeam: (t) => row(supabase.from("reg_teams").insert({ code: t.code, name: t.name })),
  setTeamActive: (code, active) => row(supabase.from("reg_teams").update({ disabled: !active }).eq("code", code)),
  addCycle: (c) => row(supabase.from("reg_cycles").insert({ name: c.name, update_by: c.updateBy, review_from: c.reviewFrom, review_to: c.reviewTo, publish: c.publish })),
  setReportIds: (mode) => row(supabase.from("reg_settings").update({ report_ids: mode }).eq("id", true)),
  setUserActive: (p, active) => row(supabase.from("reg_users").upsert({ email: p.email.toLowerCase(), name: p.name, disabled: !active }, { onConflict: "email" })),
  // Makes the person's role rows match what was ticked: adds the missing ones, removes the rest.
  async saveUser(p, roles, teams, skipAdmin) {
    const email = p.email.toLowerCase();
    const u = await known([p]); if (u.error) return fail(u.error);
    const cur = await supabase.from("reg_roles").select("id, role, team").eq("email", email); if (cur.error) return fail(cur.error);
    const want = [
      ...(roles.includes("System admin") ? [["system_admin", null]] : []),
      ...(roles.includes("Admin") && !skipAdmin ? [["admin", null]] : []),
      ...(roles.includes("SecOps") ? [["secops", null]] : []),
      ...(roles.includes("Team lead") ? teams.map(t => ["team_lead", t]) : []),
    ];
    const add = want.filter(([r, t]) => !cur.data.some(x => roleKey(x.role, x.team) === roleKey(r, t))).map(([role, team]) => ({ email, role, team }));
    const del = cur.data.filter(x => !want.some(([r, t]) => roleKey(r, t) === roleKey(x.role, x.team))).map(x => x.id);
    if (add.length) { const r = await supabase.from("reg_roles").insert(add); if (r.error) return fail(r.error); }
    if (del.length) { const r = await supabase.from("reg_roles").delete().in("id", del).select("id"); if (r.error) return fail(r.error); if (r.data.length !== del.length) return { error: "some roles could not be removed" }; }
    return { data: true };
  },
  // leads = [{ name, email }] or null to leave them alone. keep = emails of disabled leads, which stay as they are.
  async updateTeam(code, name, leads, keep = []) {
    if (name) { const r = await row(supabase.from("reg_teams").update({ name }).eq("code", code)); if (r.error) return r; }
    if (leads) {
      const emails = leads.map(l => l.email.toLowerCase());
      const cur = await supabase.from("reg_roles").select("id, email").eq("role", "team_lead").eq("team", code); if (cur.error) return fail(cur.error);
      const add = leads.filter(l => !cur.data.some(x => x.email === l.email.toLowerCase()));
      const del = cur.data.filter(x => !emails.includes(x.email) && !keep.includes(x.email)).map(x => x.id);
      if (add.length) {
        const u = await known(add); if (u.error) return fail(u.error);
        const r = await supabase.from("reg_roles").insert(add.map(l => ({ email: l.email.toLowerCase(), role: "team_lead", team: code }))); if (r.error) return fail(r.error);
      }
      if (del.length) { const r = await supabase.from("reg_roles").delete().in("id", del).select("id"); if (r.error) return fail(r.error); if (r.data.length !== del.length) return { error: "some leads could not be removed" }; }
    }
    return { data: true };
  },
};
let chain = Promise.resolve();
export const save = Object.fromEntries(Object.entries(writes).map(([k, fn]) => [k, (...a) => (chain = chain.then(() => fn(...a), () => fn(...a)).catch(fail))]));

// Development only (?v=2&live=dry): an empty register with you as Admin and nothing sent anywhere.
// Each save is printed to the console, so the screens can be clicked through without a database.
export function dryLive() {
  const me = { email: "dry.admin@sprout.ph", name: "Dry Admin", team: "" };
  const directory = [me, { name: "Pat Cruz", email: "pat.cruz@sprout.ph" }, { name: "Lee Santos", email: "lee.santos@sprout.ph" }];
  return {
    me, signOut: () => {}, reload: async () => null,
    state: { apps: [], findings: [], selfChecks: [], outline: {}, reviews: [], uploads: [], imported: false, activity: [], directory,
      // Mirrors how cbasis actually holds it: Admin inherited from v1, plus the
      // System admin row, so the dry run exercises the view-as path.
      roles: [{ ...me, roles: ["Admin", "System admin"], teams: [], v1Admin: true }], teams: [{ code: "CSM", name: "Customer Success" }, { code: "MPS", name: "Managed Payroll" }],
      cycles: [CYCLE], checkFile: { version: CHECK_VERSION, file: "sprout-app-security-check.md", updatedOn: "", by: "" }, settings: { reportIds: "grove" } },
    save: Object.fromEntries(Object.keys(writes).map(k => [k, async (...a) => {
      console.log("[grove-dry] " + k + " " + JSON.stringify(a));
      if (k === "addTeam" && a[0].code === "ERR") return { error: "made-up failure" };
      return { data: {} };
    }])),
  };
}
