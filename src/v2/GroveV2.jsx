import React, { useEffect, useMemo, useRef, useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { REPORT_ID_MODES, PEOPLE, TODAY, CYCLE, initialState, ingest, needsSelfCheck, isOpen, OWNER_STATUSES, fmtDate, IMPORT_ROWS, appStatus, fnum, emailOf, nextAppId, nextGid, SLA, addWorkingDays } from "./mock.js";
import { RegisterApp } from "./RegisterApp.jsx";
import { Dashboard } from "./Dashboard.jsx";
import { AdminView } from "./AdminViews.jsx";
import { Btn, CycleStrip, GroveBackground } from "./ui.jsx";
import { Motion, rise } from "./motion.jsx";
import { MyApps, ApprovedList, Guide } from "./OwnerViews.jsx";
import { AppPage } from "./AppPage.jsx";
import { Register, FindingsView, FindingPage } from "./Lists.jsx";
import { ReviewQueue, DpoView } from "./ReviewViews.jsx";

const NAV = {
  owner:  [["myapps", "My apps"], ["dashboard", "Dashboard"], ["register", "Apps"], ["findings", "Findings"], ["approved", "Approved list"], ["guide", "Guide"]],
  lead:   [["myapps", "My team's apps"], ["findings", "Findings"], ["dashboard", "Dashboard"], ["register", "Apps"], ["approved", "Approved list"], ["guide", "Guide"]],
  secops: [["queue", "Review queue"], ["register", "Apps"], ["findings", "Findings"], ["dpo", "DPO"], ["dashboard", "Dashboard"], ["approved", "Approved list"], ["admin", "Admin"], ["guide", "Guide"]],
  admin:  [["admin", "Admin"], ["queue", "Review queue"], ["register", "Apps"], ["findings", "Findings"], ["dashboard", "Dashboard"], ["approved", "Approved list"], ["guide", "Guide"]],
};
// A System admin can do everything an Admin can, so they get the same menu.
NAV.sysadmin = NAV.admin;
// How the menu is grouped. This is presentation only — the order inside NAV
// still decides which view a role opens on (access() returns nav[0] as home),
// so changing a group here can never change where someone lands.
// "help" is pulled out to the right of the bar, the way a help link usually is.
const NAV_GROUP = {
  myapps: "work", queue: "work", findings: "work", dpo: "work",
  register: "reg", approved: "reg", dashboard: "reg",
  admin: "manage", guide: "help",
};
const NAV_GROUPS = [["reg", "The register"], ["work", "Your work"], ["manage", "Manage"]];
const ROLE_LABEL = { owner: "Owner", lead: "Team lead", secops: "SecOps", admin: "Admin", sysadmin: "System admin" };
const ROLE_KEY = { SecOps: "secops", "Team lead": "lead", Admin: "admin", "System admin": "sysadmin" };
// The roles a person can be given, in the order they are shown.
const ROLE_NAMES = ["SecOps", "Team lead", "Admin", "System admin"];

// One menu item, on the green header. The hover state is held here rather than
// in CSS because the rest of v2 styles inline and :hover has no inline form.
function NavItem({ label, count, active, onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ fontFamily: FF, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", fontSize: 13.5,
        fontWeight: active ? 600 : 400, padding: "7px 11px 8px", border: "none", borderRadius: `${DS.radius.sm} ${DS.radius.sm} 0 0`,
        borderBottom: `2px solid ${active ? C.white : "transparent"}`, cursor: "pointer", transition: "background 0.15s, color 0.15s",
        background: active ? "rgba(255,255,255,0.17)" : hover ? "rgba(255,255,255,0.09)" : "transparent",
        color: active ? C.white : "rgba(255,255,255,0.84)" }}>
      {label}
      {count ? <span style={{ fontSize: 11, fontWeight: 600, borderRadius: DS.radius.full, padding: "1px 8px",
        background: active ? C.white : "rgba(255,255,255,0.22)", color: active ? C.kangkong700 : C.white }}>{count}</span> : null}
    </button>
  );
}
// The pill switcher in the header. Used twice: by the prototype to change
// persona, and in live mode by an Admin to look through another role.
function RoleSwitch({ label, options, value, onPick }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: C.kangkong200, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>{label}</span>
      <div style={{ display: "flex", gap: 2, background: "rgba(255,255,255,0.14)", borderRadius: DS.radius.md, padding: 2 }}>
        {options.map(([k, l]) => (
          <button key={k} onClick={() => onPick(k)} aria-pressed={value === k}
            style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, padding: "5px 10px", whiteSpace: "nowrap", border: "none", borderRadius: DS.radius.sm, cursor: "pointer", transition: "all 0.15s",
              background: value === k ? C.white : "transparent", color: value === k ? C.kangkong700 : "rgba(255,255,255,0.8)", boxShadow: value === k ? DS.shadow.sm : "none" }}>{l}</button>
        ))}
      </div>
    </div>
  );
}

// What a person can do comes from the roles the Users list gives them, not from the "view as" button.
// A person with several roles gets every menu item those roles have. A disabled person gets nothing.
// In live mode the person is whoever signed in, matched by email; in the prototype it is the "view as" persona.
// "View as" in live mode. A preview, never a grant:
//  · only a real Admin is offered it (they can already read everything);
//  · every action is refused while it is on, so it cannot be a route to a
//    change the Users list would not allow;
//  · it shows nothing new — the client only holds what the signed-in person's
//    own RLS returned, so previewing cannot reveal another person's data.
// The Users list and the database policies stay the only things that decide
// what anyone may actually do.
const PREVIEW_AS = { owner: [], lead: ["Team lead"], secops: ["SecOps"], admin: ["Admin"], sysadmin: ["System admin"] };

function access(state, r, live, previewAs) {
  const person = live ? live.me : PEOPLE[r];
  const row = state.roles.find(x => live ? x.email === person.email : x.name === person.name);
  const blocked = !!row?.disabled;
  const real = blocked || !row ? [] : row.roles;
  // While previewing, the menu and the page affordances follow the role being
  // looked at. `real` is kept beside it: that is what decides who is offered
  // the switcher at all, and it is never widened by it.
  const held = previewAs ? (PREVIEW_AS[previewAs] || []) : real;
  const teams = held.includes("Team lead") ? (row?.teams || []) : [];
  const keys = held.map(x => ROLE_KEY[x]);
  const pick = previewAs || r;
  const order = [...(keys.includes(pick) ? [pick] : []), ...["secops", "lead", "admin"].filter(k => k !== pick && keys.includes(k))];
  const seen = new Set();
  const nav = blocked ? [] : [...(order.length ? order : ["owner"]).flatMap(k => NAV[k]), ...(live ? [NAV.owner[0]] : [])].filter(([id]) => !seen.has(id) && seen.add(id));
  const title = blocked ? "Disabled" : held.length ? held.map(x => x === "Team lead" ? `Team lead · ${teams.join(", ") || "no team"}` : x).join(" · ") : live ? "Sprout staff" : `App owner · ${person.team}`;
  return { person, blocked, held, real, teams, nav, title };
}

export default function GroveV2({ live = null }) {
  const [state, setState] = useState(() => live ? live.state : initialState());
  const [role, setRole] = useState("owner");
  // Live only: which role an Admin is looking through. null means themselves.
  const [viewAs, setViewAs] = useState(null);
  const [nav, setNav] = useState(() => ({ view: live ? access(live.state, "owner", live).nav[0]?.[0] || "myapps" : "myapps" }));
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  // Who this person really is, asked before any preview is applied. If the
  // Users list stops calling them an Admin, canPreview goes false and the
  // preview drops away on the next render rather than persisting in state.
  const canPreview = !!live && access(state, role, live, null).real.includes("System admin");
  const previewing = canPreview && !!viewAs;
  const acc = access(state, role, live, previewing ? viewAs : null);
  const me = useMemo(() => ({ ...acc.person, teams: acc.teams, title: acc.title }), [acc.person, acc.teams.join("|"), acc.title]);
  // Forms with unsaved changes register here. Leaving one asks first (see guard).
  const dirty = useRef(new Set());
  const [leave, setLeave] = useState(null);
  useEffect(() => {
    const warn = (e) => { if (dirty.current.size) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const ctx = useMemo(() => {
    const { apps, findings, selfChecks } = state;
    const isSecops = acc.held.includes("SecOps"), isLead = acc.held.includes("Team lead");
    // A System admin can do everything an Admin can — in the database too, via
    // reg_is_admin(). Never test for "Admin" alone when deciding what is allowed.
    const isSysAdmin = acc.held.includes("System admin");
    const isAdmin = isSysAdmin || acc.held.includes("Admin");
    const userDisabled = (name) => state.roles.some(r => r.disabled && (r.name === name || r.email === name));
    const myEmail = (me.email || emailOf(me.name)).toLowerCase();
    // A person is their sign-in email. Names are for display only: two people can share one.
    const emailKey = (p) => (p.email || emailOf(p.name)).toLowerCase();
    const sameP = (a, b) => emailKey(a) === emailKey(b), isMe = (p) => emailKey(p) === myEmail;
    const isMine = (a) => a.owner === me.name || a.backup === me.name || [a.ownerEmail, a.backup].map(x => (x || "").toLowerCase()).includes(myEmail);
    // "manages" = owner, backup, or the lead of the app's team (PRD §6).
    const manages = (a) => isMine(a) || (isLead && me.teams.includes(a.team));
    // Everyone who leads the same team as me, me included. A team can have several leads, all with the same access.
    const coLeads = me.teams.map(t => ({ team: t, names: state.roles.filter(r => r.roles.includes("Team lead") && r.teams.includes(t) && !r.disabled).map(r => r.name) })).filter(x => x.names.length > 1);
    const canDetail = (a) => isSecops || isAdmin || manages(a);   // Admin can read findings, but not change them
    // An app in a disabled team is frozen: everyone can read it, nobody can change it, its findings or its review.
    const frozen = (a) => !!a && state.teams.some(t => t.code === a.team && t.disabled);
    const canEdit = (a) => !frozen(a) && (isSecops || isAdmin || manages(a));
    // Working a finding (its status and comments) is for the owner, backup, team lead and SecOps. Admin reads findings but changes nothing on them (PRD §6).
    const canWork = (a) => !!a && !frozen(a) && (isSecops || manages(a));
    // Oldest first by the date the check was run, so "latest" is the newest run, not the newest upload.
    const allSc = (id) => selfChecks.filter(s => s.appId === id).sort((a, b) => a.runDate < b.runDate ? -1 : a.runDate > b.runDate ? 1 : 0);
    const scFor = (id) => allSc(id).slice(-1)[0] || null;
    const fFor = (id) => findings.filter(f => f.appId === id);
    // Live mode: the database hands over findings only for apps this person may see in detail. For the rest it gives
    // an outline (a check exists, and the status), so the status shown to everyone is right without revealing why.
    const outlineOf = (a) => !scFor(a.id) && !fFor(a.id).length ? state.outline?.[a.id] : null;
    const statusOf = (a) => { const o = outlineOf(a); return o ? { key: o.status || (needsSelfCheck(a) ? "none" : "na"), reason: "" } : appStatus(a, scFor(a.id), fFor(a.id)); };
    const hasCheck = (a) => !!scFor(a.id) || !!outlineOf(a)?.hasCheck;
    const selfCheckStatus = (a) => !needsSelfCheck(a) ? (hasCheck(a) ? "Received" : "Not required") : hasCheck(a) ? "Received" : TODAY > CYCLE.updateBy ? "Missing" : "Not received";
    // One timer for the toast: a new message restarts it, so an older message's timer can't hide a newer one early.
    const say = (text, tone = "success") => { setToast({ text, tone }); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 3500); };
    const denyFrozen = (a) => { say(`${a.id} is frozen because team ${a.team} is disabled. An Admin has to enable the team first.`, "danger"); return false; };
    const deny = (what) => { say(`You don't have permission to ${what}.`, "danger"); console.warn("[grove-v2] blocked:", what, "as", role); return false; };
    // The change record. Who and when are never typed in: they come from the signed-in person and the clock.
    // Nothing in the app can edit or remove an entry.
    const now = () => new Date().toTimeString().slice(0, 5);
    const stamp = () => ({ updatedBy: me.name, updatedOn: TODAY, updatedAt: now() });
    const born = () => ({ createdBy: me.name, createdOn: TODAY, createdAt: now(), ...stamp() });
    const log = (s, appId, text, extra = {}) => {
      const e = { appId, by: me.name, role: acc.held.join(" + ") || "Owner", date: TODAY, time: now(), text, ...extra };
      const say2 = (x) => `${x.label}: “${x.from || "blank"}” → “${x.to || "blank"}”`;
      const last = s.activity[s.activity.length - 1];
      // Typing in a field saves on every keystroke: keep one entry per field, from the first value to the last.
      if (e.field && last && last.field === e.field && last.appId === appId && last.findingId === e.findingId && last.by === e.by && last.date === e.date) {
        const merged = { ...e, from: last.from }; merged.text = say2(merged);
        return { ...s, activity: merged.from === merged.to ? s.activity.slice(0, -1) : [...s.activity.slice(0, -1), merged] };
      }
      if (e.field) e.text = say2(e);
      return { ...s, activity: [...s.activity, e] };
    };
    const APP_LABEL = { name: "App name", ownerEmail: "Owner email", purpose: "What it does", owner: "Owner", backup: "Backup", inUse: "Still in use?", usedBy: "Used by", runs: "Where it runs", link: "Link",
      backend: "Backend and sign-in", data: "Data it touches", ai: "Sends data to AI?", connects: "Connects to", priority: "Priority", linkCheck: "Link check", review: "Review status", secopsNotes: "Notes for the next self-check" };
    // Change one finding and record who did it and when.
    const touch = (s, f, patch, text, extra = {}) => log({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, ...(typeof patch === "function" ? patch(x) : patch), ...stamp() } : x) }, f.appId, text, { findingId: f.id, ...extra });
    const appById = (id) => apps.find(a => a.id === id);

    const actions = {
      updateApp(id, patch, text) {
        const a = appById(id);
        if (frozen(a)) return denyFrozen(a);
        const secopsOnly = ["priority", "review", "linkCheck", "secopsNotes"].some(k => k in patch);
        // App name, team, owner email and "what it does" are open to every signed-in person (product owner's decision).
        const open = Object.keys(patch).every(k => ["name", "ownerEmail", "purpose"].includes(k));
        if ("team" in patch || "id" in patch) return deny("change the team this way");
        if (!a || (secopsOnly ? !isSecops : !(open || canEdit(a)))) return deny("change this");
        const changed = Object.keys(patch).filter(k => (a[k] ?? "") !== (patch[k] ?? ""));
        if (!changed.length) return true;
        setState(s => changed.reduce((st, k) => log(st, id, "", { field: k, label: APP_LABEL[k] || k, from: String(a[k] ?? ""), to: String(patch[k] ?? "") }),
          { ...s, apps: s.apps.map(x => x.id === id ? { ...x, ...patch, ...stamp() } : x) }));
        return true;
      },
      // Moving an app to another team gives it that team's next ID. Open to every signed-in person (product owner's decision).
      changeTeam(oldId, team) {
        const a = appById(oldId);
        if (frozen(a)) return denyFrozen(a);
        if (!a || !state.teams.some(t => t.code === team && !t.disabled) || team === a.team) return deny("move this app to that team");
        const id = nextAppId(apps, team, state.teams);
        const re = (x) => x.appId === oldId ? { ...x, appId: id } : x;
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === oldId ? { ...x, id, team, formerIds: [...(x.formerIds || []), oldId], ...stamp() } : x),
          findings: s.findings.map(re), selfChecks: s.selfChecks.map(re), reviews: s.reviews.map(re), activity: s.activity.map(re), uploads: s.uploads.map(re) },
          id, `Moved from ${a.team} to ${team}. Team ID changed from ${oldId} to ${id}; Grove ID ${a.gid} unchanged`));
        say(`Moved to ${team}. The team ID is now ${id} (was ${oldId}). Grove ID ${a.gid} is unchanged.`);
        return id;
      },
      addApp(form) {
        // Same check the database makes: the team must exist and not be disabled.
        if (!state.teams.some(t => t.code === form.team && !t.disabled)) return deny("register an app in that team");
        const id = nextAppId(apps, form.team, state.teams);
        const a = { id, backup: "", priority: "High", review: "Not started", linkCheck: "Not checked", secopsNotes: "", usedBy: "", runs: "", link: "", backend: "", data: "", ai: "", connects: "", inUse: "Yes, live", purpose: "", ...form, gid: nextGid(apps), ...born() };
        setState(s => log({ ...s, apps: [...s.apps, a] }, id, `Registered by ${me.name} · priority set to ${a.priority}`));
        say(`Registered as ${id} · ${a.priority}. SecOps can change the priority.`);
        return id;
      },
      upload(a, fileName, report) {
if (frozen(a)) return denyFrozen(a);
        if (!(manages(a) || isSecops)) return deny("upload a report for this app");
        setState(s => {
          const out = ingest({ ...report, app_id: a.id }, fileName, s.findings, me.name, TODAY, s.selfChecks);
          return log({ ...s, findings: out.findings, selfChecks: [...s.selfChecks.filter(x => x.id !== out.sc.id), out.sc],
            uploads: [...s.uploads, { date: TODAY, by: me.name, appId: a.id, file: fileName, ok: true, reason: "" }] }, a.id, `Uploaded ${fileName}`);
        });
        return true;
      },
      logRejected(a, fileName, reason) { setState(s => ({ ...s, uploads: [...s.uploads, { date: TODAY, by: me.name, appId: a.id, file: fileName, ok: false, reason }] })); },
      // Admin screen (PRD §5): roles, teams and import are Admin-only; cycles and the check file are Admin or SecOps.
// Users are never deleted: their roles are changed, or they are disabled and can be enabled again.
      // person = { name, email }. A person with no roles is an ordinary user (owner or backup).
      saveUser(person, patch) {
        if (!isAdmin) return deny("manage users");
        if (isMe(person)) return deny("change your own roles");
        const old = state.roles.find(r => sameP(r, person)) || { name: person.name, email: person.email, roles: [], teams: [] };
        const roles = ROLE_NAMES.filter(x => patch.roles.includes(x));
        const wasSys = old.roles.includes("System admin"), wantsSys = roles.includes("System admin");
        if (wasSys !== wantsSys && !isSysAdmin) return deny("give or take away the System admin role");
        const next = { ...old, roles, teams: roles.includes("Team lead") ? patch.teams : [] };
        const show = (x) => x.roles.map(r => r === "Team lead" ? `Team lead (${x.teams.join(", ") || "no team"})` : r).join(", ") || "no role";
        if (show(next) === show(old)) return true;
        setState(s => log({ ...s, roles: s.roles.some(r => sameP(r, person)) ? s.roles.map(r => sameP(r, person) ? next : r) : [...s.roles, next] }, null, "",
          { field: "userRoles:" + emailKey(person), label: `Roles for ${person.name}`, from: show(old), to: show(next) }));
        say(`${person.name}: ${show(next)}.`); return true;
      },
      setUserActive(person, active) {
        if (!isAdmin) return deny("manage users");
        if (isMe(person)) return deny("disable yourself");
        setState(s => log({ ...s, roles: s.roles.some(r => sameP(r, person)) ? s.roles.map(r => sameP(r, person) ? { ...r, disabled: !active } : r)
          : [...s.roles, { name: person.name, email: person.email, roles: [], teams: [], disabled: !active }] }, null, `${person.name} ${active ? "enabled" : "disabled"}`));
        say(active ? `${person.name} is active again.` : `${person.name} is disabled and can no longer open Grove. Their record and history are kept.`); return true;
      },
      // Teams are never deleted either: Admin edits the name and the leads, or disables the team.
      // Leads are picked from people already in Grove. A team can have several leads, and a person can lead several teams.
      updateTeam(code, patch) {
        if (!isAdmin) return deny("manage teams");
        const t = state.teams.find(x => x.code === code); if (!t) return false;
        const leadsOf = (rs) => rs.filter(r => r.roles.includes("Team lead") && r.teams.includes(code) && !r.disabled).map(r => r.name);
        const old = leadsOf(state.roles);
        const leads = patch.leads || old;
        const leadsChanged = [...leads].sort().join("|") !== [...old].sort().join("|");
        const nameChanged = "name" in patch && patch.name.trim() && patch.name.trim() !== t.name;
        if (!leadsChanged && !nameChanged) return true;
        setState(s => {
          let st = s;
          if (nameChanged) st = log({ ...st, teams: st.teams.map(x => x.code === code ? { ...x, name: patch.name.trim() } : x) }, null, "", { field: "teamName:" + code, label: `Team ${code} name`, from: t.name, to: patch.name.trim() });
          if (leadsChanged) {
            // Taking a lead off this team leaves their other teams and other roles alone.
            let roles = st.roles.map(r => {
              if (r.disabled || !r.teams.includes(code) || leads.includes(r.name)) return r;
              const teams = r.teams.filter(x => x !== code);
              return { ...r, teams, roles: teams.length ? r.roles : r.roles.filter(x => x !== "Team lead") };
            });
            for (const n of leads) roles = roles.some(r => r.name === n)
              ? roles.map(r => r.name === n ? { ...r, roles: r.roles.includes("Team lead") ? r.roles : [...r.roles, "Team lead"], teams: r.teams.includes(code) ? r.teams : [...r.teams, code] } : r)
              : [...roles, { name: n, email: emailOf(n), roles: ["Team lead"], teams: [code] }];
            st = log({ ...st, roles }, null, "", { field: "teamLead:" + code, label: `Team ${code} leads`, from: old.join(", ") || "none", to: leads.join(", ") || "none" });
          }
          return st;
        });
        say(`Team ${code} updated.`); return true;
      },
      setTeamActive(code, active) {
        if (!isAdmin) return deny("manage teams");
        setState(s => log({ ...s, teams: s.teams.map(x => x.code === code ? { ...x, disabled: !active } : x) }, null, `Team ${code} ${active ? "enabled" : "disabled"}`));
        say(active ? `Team ${code} is active again. Its apps can be changed again.` : `Team ${code} is disabled. Its apps are kept but frozen, and no new apps can join it.`); return true;
      },
      addTeam(t) { if (!isAdmin) return deny("manage teams"); if (state.teams.some(x => x.code === t.code)) { say(`${t.code} is already a team.`, "danger"); return false; } setState(s => log({ ...s, teams: [...s.teams, t] }, null, `Team added: ${t.code}`)); say(`Team ${t.code} added.`); return true; },
      addCycle(c) { if (!(isAdmin || isSecops)) return deny("manage cycles"); setState(s => log({ ...s, cycles: [...s.cycles, c] }, null, `Cycle added: ${c.name}`)); say(`${c.name} added.`); return true; },
// Which ID a self-check report may carry. Admin only; recorded like every other change.
      setReportIds(mode) {
        if (!isAdmin) return deny("change which ID reports may use");
        if (!REPORT_ID_MODES[mode] || mode === state.settings.reportIds) return true;
        setState(s => log({ ...s, settings: { ...s.settings, reportIds: mode } }, null, "", { field: "reportIds", label: "ID accepted on reports", from: REPORT_ID_MODES[s.settings.reportIds], to: REPORT_ID_MODES[mode] }));
        say(`Reports now accept: ${REPORT_ID_MODES[mode]}.`); return true;
      },
      setCheckVersion(version) { if (!(isAdmin || isSecops)) return deny("change the check file"); setState(s => log({ ...s, checkFile: { ...s.checkFile, version, updatedOn: TODAY, by: me.name } }, null, "", { field: "checkVersion", label: "Check file version", from: s.checkFile.version, to: version })); say(`Check file is now version ${version}. Owners download this one from today.`); return true; },
      // A row whose ID an app has, or had before it moved teams, is skipped and reported; nothing is overwritten.
      importSample() {
        if (!isAdmin) return deny("import apps");
        setState(s => {
          const usedIds = new Set(s.apps.flatMap(a => [a.id, ...(a.formerIds || [])]));
          const skipped = IMPORT_ROWS.filter(r => usedIds.has(r.id)).map(r => r.id), fresh = IMPORT_ROWS.filter(r => !usedIds.has(r.id));
          return log({ ...s, imported: { skipped }, apps: fresh.reduce((all, r) => [...all, { ...r, gid: nextGid(all), portedOn: TODAY, ...born() }], s.apps) }, null,
            `Imported ${fresh.length} of ${IMPORT_ROWS.length} apps from a CSV${skipped.length ? ` · skipped ${skipped.join(", ")} (ID already used)` : ""}`);
        });
        return true;
      },
      setFindingStatus(f, status) {
        const a = appById(f.appId);
        if (frozen(a)) return denyFrozen(a);
        const ok = isSecops || (manages(a) && OWNER_STATUSES.includes(status));
        if (!ok) return deny("set that status");
        if (status === f.status) return true;
        setState(s => touch(s, f, x => ({ status, notes: [...x.notes, { by: me.name, date: TODAY, text: `Status → ${status}`, auto: true }] }), "", { field: "status", label: `${fnum(f)} status`, from: f.status, to: status }));
        return true;
      },
      // A comment can be edited or deleted only by the person who wrote it. Automatic entries (status changes, confirmed dates) can't be edited.
      editNote(f, i, text) {
        const c = f.notes[i];
if (frozen(appById(f.appId))) return denyFrozen(appById(f.appId));
        if (!c || c.auto || c.by !== me.name || !canWork(appById(f.appId))) return deny("edit this comment");
        if (!text.trim()) return false;
        setState(s => touch(s, f, x => ({ notes: x.notes.map((n, k) => k === i ? { ...n, text: text.trim(), edited: TODAY } : n) }), `Edited their own comment on ${fnum(f)}`));
        return true;
      },
      deleteNote(f, i) {
        const c = f.notes[i];
if (frozen(appById(f.appId))) return denyFrozen(appById(f.appId));
        if (!c || c.auto || c.by !== me.name || !canWork(appById(f.appId))) return deny("delete this comment");
        setState(s => touch(s, f, x => ({ notes: x.notes.filter((_, k) => k !== i) }), `Deleted their own comment on ${fnum(f)}`));
        return true;
      },
      addNote(f, text) {
        if (frozen(appById(f.appId))) return denyFrozen(appById(f.appId));
        if (!canWork(appById(f.appId))) return deny("comment here");
        setState(s => touch(s, f, x => ({ notes: [...x.notes, { by: me.name, date: TODAY, text }] }), `Commented on ${fnum(f)}`));
        return true;
      },
      // SecOps can add a finding by hand (something they found themselves, outside a self-check).
      addFinding(a, form) {
if (frozen(a)) return denyFrozen(a);
        if (!isSecops) return deny("add a finding");
        if (!form.title.trim() || !form.check || !form.result) return false;
        const dpo = form.category === "DPO", note = form.result === "note";
        const impact = dpo ? "critical" : note ? "none" : form.impact;
        const num = Math.max(0, ...findings.map(f => f.num || 0)) + 1;
        const deadline = note ? null : form.deadline || (impact in SLA ? addWorkingDays(TODAY, SLA[impact]) : null);
        const f = { id: `${a.id}:manual:${num}`, key: `manual|${num}`, appId: a.id, manual: true, addedBy: me.name, addedOn: TODAY, firstSeen: null, lastSeen: null,
          fid: `F-${String(num).padStart(4, "0")}`, check: form.check, title: form.title.trim(), result: form.result, impact, ifConfirmed: form.result === "cant_tell",
          rule: form.rule.trim() || "none", dpo, reportImpact: impact, evidence: form.evidence.trim(), fix: form.fix.trim(), deadline, confirmed: !!deadline,
          status: "Open", notes: [], dpoDecision: "Pending", num, ...born() };
        setState(s => log({ ...s, findings: [...s.findings, f] }, a.id, `${f.fid} added by SecOps, by hand`, { findingId: f.id }));
        say(`${f.fid} added.`);
        return f.id;
      },
      // Any SecOps person can correct a finding that SecOps added by hand. Reported findings stay as the report wrote them.
      updateFinding(f, form) {
        const a = appById(f.appId);
        if (frozen(a)) return denyFrozen(a);
        if (!isSecops || !f.manual) return deny("edit this finding");
        if (!form.title.trim()) return false;
        const dpo = form.category === "DPO", note = form.result === "note";
        const impact = dpo ? "critical" : note ? "none" : form.impact;
        const next = { check: form.check, title: form.title.trim(), result: form.result, impact, reportImpact: impact, dpo, ifConfirmed: form.result === "cant_tell",
          rule: form.rule.trim() || "none", evidence: form.evidence.trim(), fix: form.fix.trim(), deadline: note ? null : form.deadline || f.deadline };
        const changed = Object.keys(next).filter(k => next[k] !== f[k] && !["reportImpact", "ifConfirmed"].includes(k));
        if (!changed.length) return true;
        setState(s => touch(s, f, () => next, `${fnum(f)} edited: ${changed.join(", ")}`));
        say(`${fnum(f)} updated.`); return true;
      },
      // The personal data map is the report's and stays locked. SecOps adds dated corrections beside it.
      addMapNote(sc, text) {
        const a = appById(sc.appId);
        if (frozen(a)) return denyFrozen(a);
        if (!isSecops) return deny("add a correction to the personal data map");
        if (!text.trim()) return false;
        setState(s => log({ ...s, selfChecks: s.selfChecks.map(x => x.id === sc.id ? { ...x, pdNotes: [...(x.pdNotes || []), { by: me.name, date: TODAY, text: text.trim() }] } : x) }, a.id, "Correction added to the personal data map"));
        say("Correction added."); return true;
      },
      confirmFixBy(f, deadline) {
if (frozen(appById(f.appId))) return denyFrozen(appById(f.appId));
        if (!isSecops) return deny("confirm a fix-by date");
        setState(s => touch(s, f, x => ({ deadline, confirmed: true, notes: [...x.notes, { by: me.name, date: TODAY, text: `Fix-by confirmed: ${fmtDate(deadline)}`, auto: true }] }), "", { field: "deadline", label: `${fnum(f)} fix-by date`, from: f.confirmed ? fmtDate(f.deadline) : `${fmtDate(f.deadline)} (reference)`, to: `${fmtDate(deadline)} (confirmed)` }));
        return true;
      },
      // Clearing a DPO finding needs Legal to have been consulted: SecOps names the Legal person, and Grove keeps it on the finding.
      setDpoDecision(f, dpoDecision, legalName = "") {
if (frozen(appById(f.appId))) return denyFrozen(appById(f.appId));
        if (!isSecops) return deny("record a DPO decision");
        if (dpoDecision === f.dpoDecision) return true;
        if (dpoDecision === "Cleared" && !legalName.trim()) { say("Name the person in Legal you consulted before clearing a DPO finding.", "danger"); return false; }
        const legal = dpoDecision === "Cleared" ? { name: legalName.trim(), date: TODAY, by: me.name } : null;
        if (legal) setState(s => touch(s, f, x => ({ legalConsulted: legal, notes: [...x.notes, { by: me.name, date: TODAY, auto: true, text: `Legal consulted: ${legal.name}. Recorded by ${me.name}.` }] }), `${fnum(f)}: Legal consulted (${legal.name})`));
        setState(s => touch(s, f, { dpoDecision }, "", { field: "dpoDecision", label: `${fnum(f)} DPO decision`, from: f.dpoDecision, to: dpoDecision }));
        return true;
      },
      decide(a, status, reason) {
if (frozen(a)) return denyFrozen(a);
        if (!isSecops) return deny("record a review decision");
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === a.id ? { ...x, review: status, ...stamp() } : x), reviews: [...s.reviews, { appId: a.id, by: me.name, date: TODAY, status, reason, scId: scFor(a.id)?.id || null, scRun: scFor(a.id)?.runDate || null }] }, a.id, `Review status: “${a.review}” → “${status}”`));
        say(`${a.id} is now “${status}”. The owner has been notified.`);
        return true;
      },
    };
    // Runs fn now, or asks first when a form on screen has unsaved changes.
    const guard = (fn, force) => { if (dirty.current.size && !force) setLeave(() => fn); else fn(); };
    const unsaved = (id, on) => { on ? dirty.current.add(id) : dirty.current.delete(id); };
    const live0 = live ? liveActions() : actions;
    // While previewing, nothing writes. One wrapper over the whole actions
    // object rather than a check inside each one, so an action added later is
    // covered without anybody having to remember this.
    const acts = previewing
      ? new Proxy({}, {
          get: (_t, k) => {
            // Leave symbols and "then" alone: a thenable actions object would
            // make anything that awaits it hang.
            if (typeof k === "symbol" || k === "then") return undefined;
            return () => {
              say(`You're looking at Grove as ${ROLE_LABEL[viewAs]}. Switch back to You to make changes.`, "danger");
              console.warn("[grove-v2] blocked while previewing:", String(k), "as", viewAs);
              return false;
            };
          },
        })
      : live0;
    // Live mode. Each register action first runs the prototype's own version (permission checks, instant screen update),
    // then sends the change to the database and reads everything back. If the database says no, the screen is put back.
    function liveActions() {
      const L = live.save;
      const persist = (p, after) => p.then(r => { if (r.error) say(`Not saved: ${r.error}`, "danger"); return live.reload().then(st => { if (st) setState(st); if (!r.error && after) after(r.data); }); })
        .catch(e => say(`Not saved: ${e.message}`, "danger"));
      const COL = { owner: "owner_name", ownerEmail: "owner_email", inUse: "in_use", usedBy: "used_by", linkCheck: "link_check", secopsNotes: "secops_notes" };
      const KEYS = ["name", "purpose", "owner", "ownerEmail", "backup", "inUse", "usedBy", "runs", "link", "backend", "data", "ai", "connects", "priority", "review", "linkCheck", "secopsNotes"];
      const cols = (o, keys = KEYS) => Object.fromEntries(keys.filter(k => k in o).map(k => [COL[k] || k, o[k] ?? ""]));
      // The database issues the real team ID. If it differs from the one shown, move the open page to the real one.
      const follow = (shown) => (r) => { if (r?.team_id && r.team_id !== shown) { setNav(n => n.appId === shown ? { ...n, appId: r.team_id } : n); say(`Saved. The team ID is ${r.team_id}.`); } };
      const everyone = [...state.roles, ...(state.directory || [])];
      const notLive = () => { say("This part isn't live yet. Self-checks, findings and review decisions come in the next phases.", "danger"); return false; };
      return new Proxy({
        logRejected() {},
        addApp(form) {
          const id = actions.addApp(form);
          if (id) persist(L.addApp({ team: form.team, ...cols(form, KEYS.slice(0, 14)) }), follow(id));
          return id;
        },
        updateApp(id, patch, text) {
          const a = appById(id);
          const changed = a ? Object.keys(patch).filter(k => (a[k] ?? "") !== (patch[k] ?? "")) : [];
          const ok = actions.updateApp(id, patch, text);
          if (ok && changed.length) persist(L.updateApp(a.gid, cols(patch, changed)));
          return ok;
        },
        changeTeam(oldId, team) {
          const a = appById(oldId);
          const id = actions.changeTeam(oldId, team);
          if (id) persist(L.changeTeam(a.gid, team), follow(id));
          return id;
        },
        saveUser(person, patch) {
          const old = state.roles.find(r => r.email === person.email);
          if (old?.v1Admin && !patch.roles.includes("Admin")) { say(`${person.name} is an admin in the current Grove, which makes them an Admin here. That can only be changed there.`, "danger"); return false; }
          const ok = actions.saveUser(person, patch);
          if (ok) persist(L.saveUser(person, patch.roles, patch.roles.includes("Team lead") ? patch.teams : [], !!old?.v1Admin));
          return ok;
        },
        setUserActive(person, active) { const ok = actions.setUserActive(person, active); if (ok) persist(L.setUserActive(person, active)); return ok; },
        updateTeam(code, patch) {
          let leads = null;
          if (patch.leads) {
            leads = patch.leads.map(n => everyone.filter(p => p.name === n));
            const bad = patch.leads.find((n, i) => new Set(leads[i].map(p => p.email)).size !== 1);
            if (bad) { say(`Can't tell which account "${bad}" is. Ask them to sign in to Grove once, then try again.`, "danger"); return false; }
            leads = leads.map(l => ({ name: l[0].name, email: l[0].email }));
            // The database does not let anyone change their own roles, so say it plainly here.
            const mine = leads.some(l => l.email === me.email) !== me.teams.includes(code);
            if (mine) { say("You can't add or remove yourself as a team lead. Ask another Admin to do it.", "danger"); return false; }
          }
          const t = state.teams.find(x => x.code === code);
          const name = "name" in patch && patch.name.trim() && patch.name.trim() !== t?.name ? patch.name.trim() : null;
          const keep = state.roles.filter(r => r.disabled && r.teams.includes(code)).map(r => r.email);
          const ok = actions.updateTeam(code, patch);
          if (ok && (name || leads)) persist(L.updateTeam(code, name, leads, keep));
          return ok;
        },
        setTeamActive(code, active) { const ok = actions.setTeamActive(code, active); if (ok) persist(L.setTeamActive(code, active)); return ok; },
        addTeam(t) { const ok = actions.addTeam(t); if (ok) persist(L.addTeam(t)); return ok; },
        addCycle(c) { const ok = actions.addCycle(c); if (ok) persist(L.addCycle(c)); return ok; },
        setReportIds(mode) { const was = state.settings.reportIds; const ok = actions.setReportIds(mode); if (ok && mode !== was) persist(L.setReportIds(mode)); return ok; },
      }, { get: (t, k) => t[k] || notLive });
    }
    return { ...state, live: !!live, role, previewing, isSysAdmin, me, myEmail, home: acc.nav[0]?.[0] || "myapps", guard, unsaved, userDisabled, frozen, isSecops, isLead, isAdmin, isMine, manages, coLeads, canDetail, canEdit, canWork, allSc, scFor, fFor, selfCheckStatus, statusOf, actions: acts, say, appById,
      go: (view, extra = {}, force) => guard(() => { dirty.current.clear(); setNav({ view, ...extra }); window.scrollTo(0, 0); }, force) };
  }, [state, role, viewAs, previewing, me, acc.held.join("|"), acc.blocked]);

  const switchRole = (r) => ctx.guard(() => { dirty.current.clear(); setRole(r); setNav({ view: access(state, r, live).nav[0]?.[0] || "myapps" }); });
  // Live: look through another role, or "v = null" to go back to being yourself.
  const switchView = (v) => ctx.guard(() => { dirty.current.clear(); setViewAs(v); setNav({ view: access(state, role, live, v).nav[0]?.[0] || "myapps" }); });
  const queueCount = state.apps.filter(a => ctx.scFor(a.id) && ["Not started", "In review"].includes(a.review)).length;
  const myOpen = state.findings.filter(f => isOpen(f) && ctx.manages(ctx.appById(f.appId))).length;
  const counts = { queue: queueCount, myapps: myOpen || null, dpo: state.findings.filter(f => f.dpo && f.dpoDecision === "Pending").length };

  const View = { myapps: MyApps, register: Register, app: AppPage, approved: ApprovedList, guide: Guide, admin: AdminView, queue: ReviewQueue, findings: FindingsView, dpo: DpoView, dashboard: Dashboard, newapp: RegisterApp, finding: FindingPage }[nav.view] || MyApps;
  // A nav id nobody has grouped yet still shows up, under "Your work", rather
  // than quietly vanishing from the menu.
  const groupOf = (id) => NAV_GROUP[id] || "work";
  const navGroups = NAV_GROUPS.map(([key, title]) => ({ key, title, items: acc.nav.filter(([id]) => groupOf(id) === key) })).filter(g => g.items.length);
  const navHelp = acc.nav.filter(([id]) => groupOf(id) === "help");

  return (
    <div className="gv2" style={{ fontFamily: FF, minHeight: "100vh", background: C.mushroom50, color: C.mushroom900 }}>
      <Motion />
      <GroveBackground />
      <header style={{ position: "sticky", top: 0, zIndex: 30, color: C.white, boxShadow: DS.shadow.md,
        // One flat green across the whole header — the same kangkong600 the
        // sprout in the logo is drawn in. No gradient, and no darker band
        // behind the menu: the active item's own highlight does that work.
        background: C.kangkong600 }}>
        {/* Full width, not the centred 1252 column the page content uses: the
            brand belongs in the corner of the window, not indented to meet a
            table edge. */}
        <div style={{ padding: "13px 24px 3px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginRight: "auto" }}>
            <svg width="38" height="38" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill={C.white} /><path d="M14 22V12m0 0c0-3 2-5 6-5 0 4-2 6-6 5Zm0 3c0-2.500-1.500-4-5-4 0 3.500 1.500 5 5 4Z" stroke={C.kangkong600} strokeWidth="1.800" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div>
              <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.2, color: C.white }}>Grove</div>
              <div style={{ fontSize: 11.5, letterSpacing: 0.2, color: C.kangkong200 }}>Team-Built Apps</div>
            </div>
          </div>
          {canPreview && <RoleSwitch label="View as" value={viewAs || "me"}
            options={[["me", "You"], ...Object.keys(NAV).map(r => [r, ROLE_LABEL[r]])]}
            onPick={(v) => switchView(v === "me" ? null : v)} />}
          {previewing && <span style={{ fontSize: 11, fontWeight: 700, color: C.kangkong700, background: C.white, borderRadius: DS.radius.full, padding: "3px 10px", whiteSpace: "nowrap" }}>Read-only</span>}
          {live && <Btn small kind="onDark" onClick={() => ctx.guard(() => live.signOut())}>Sign out</Btn>}
          {!live && <RoleSwitch label="Prototype · view as" value={role}
            options={Object.keys(PEOPLE).map(r => [r, ROLE_LABEL[r]])} onPick={switchRole} />}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, borderRadius: DS.radius.full, background: C.white, color: C.kangkong700, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}>{me.name.split(" ").map(w => w[0]).join("")}</div>
            <div><div style={{ fontSize: 13, fontWeight: 600, color: C.white }}>{me.name}</div><div style={{ fontSize: 11, color: C.kangkong200 }}>{me.title}</div></div>
          </div>
        </div>
        <nav aria-label="Main">
          {/* The menu sits in the same centred column as the page content, so
              it lines up with the cards and tables below rather than with the
              brand. The brand stays out at the window's edge. */}
          <div style={{ maxWidth: 1252, margin: "0 auto", padding: "0 28px", display: "flex", alignItems: "flex-end", gap: 10, overflowX: "auto" }}>
            {navGroups.map((g, i) => (
              <React.Fragment key={g.key}>
                {i > 0 && <span aria-hidden="true" style={{ flexShrink: 0, width: 1, alignSelf: "stretch", margin: "14px 2px 8px", background: "rgba(255,255,255,0.22)" }} />}
                <div role="group" aria-label={g.title} style={{ display: "flex", flexDirection: "column", paddingTop: 5 }}>
                  <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.9, textTransform: "uppercase", color: "rgba(255,255,255,0.52)", padding: "0 11px 1px", whiteSpace: "nowrap" }}>{g.title}</span>
                  <span style={{ display: "flex", gap: 2 }}>
                    {g.items.map(([id, label]) => <NavItem key={id} label={label} count={counts[id]} active={nav.view === id} onClick={() => ctx.go(id)} />)}
                  </span>
                </div>
              </React.Fragment>
            ))}
            {navHelp.length > 0 && (
              <div style={{ display: "flex", gap: 2, marginLeft: "auto", paddingLeft: 10 }}>
                {navHelp.map(([id, label]) => <NavItem key={id} label={label} count={counts[id]} active={nav.view === id} onClick={() => ctx.go(id)} />)}
              </div>
            )}
          </div>
        </nav>
      </header>

      <main style={{ position: "relative", zIndex: 1, minWidth: 0, padding: "20px 36px 60px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <CycleStrip live={!!live} />
          {acc.blocked ? (
            <div style={{ maxWidth: 520, margin: "80px auto", background: C.white, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.lg, padding: 28, boxShadow: DS.shadow.sm }}>
              <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Your account is disabled</div>
              <div style={{ fontSize: 14, lineHeight: 1.55, color: C.mushroom700 }}>You can't open Grove with this account. Nothing of yours was deleted: your apps, comments and history are kept. If you think this is a mistake, ask a Grove Admin to enable your account.</div>
            </div>
          ) : (
            // Keyed on the page, so moving between pages replays the entrance
            // instead of swapping the content underneath you with no transition.
            <div key={`${role}:${nav.view}:${nav.appId || ""}:${nav.tab || ""}:${nav.findingId || ""}`} style={rise()}>
              <View ctx={ctx} nav={nav} />
            </div>
          )}
        </div>
      </main>

      {leave && (
        <div role="dialog" aria-modal="true" aria-label="Unsaved changes" style={{ position: "fixed", inset: 0, background: "rgba(32,30,24,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60 }}>
          <div style={{ width: 420, background: C.white, borderRadius: DS.radius.lg, padding: 24, boxShadow: DS.shadow.xl }}>
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>You have unsaved changes</div>
            <div style={{ fontSize: 14, lineHeight: 1.5, color: C.mushroom700, marginBottom: 18 }}>If you leave now, the changes you haven't saved will be lost.</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <Btn onClick={() => { const fn = leave; setLeave(null); dirty.current.clear(); fn(); }}>Leave without saving</Btn>
              <Btn kind="primary" onClick={() => setLeave(null)}>Stay and keep editing</Btn>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", fontFamily: FF, fontSize: 13, fontWeight: 500, color: C.white,
          background: toast.tone === "danger" ? C.tomato600 : C.mushroom900, padding: "10px 18px", borderRadius: DS.radius.md, boxShadow: DS.shadow.lg, zIndex: 50 }}>{toast.text}</div>
      )}
    </div>
  );
}
