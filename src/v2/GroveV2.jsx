import React, { useMemo, useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PEOPLE, TODAY, CYCLE, initialState, ingest, needsSelfCheck, isOpen, OWNER_STATUSES, fmtDate, IMPORT_ROWS, appStatus, fnum, emailOf, nextAppId, nextGid } from "./mock.js";
import { RegisterApp } from "./RegisterApp.jsx";
import { Dashboard } from "./Dashboard.jsx";
import { AdminView } from "./AdminViews.jsx";
import { Badge } from "./ui.jsx";
import { MyApps, ApprovedList, Guide } from "./OwnerViews.jsx";
import { AppPage } from "./AppPage.jsx";
import { Register, FindingsView, FindingPage } from "./Lists.jsx";
import { ReviewQueue, DpoView } from "./ReviewViews.jsx";

const NAV = {
  owner:  [["myapps", "My apps"], ["dashboard", "Dashboard"], ["register", "Apps"], ["findings", "Findings"], ["approved", "Approved list"], ["guide", "Guide"]],
  lead:   [["myapps", "My team's apps"], ["findings", "Findings"], ["dashboard", "Dashboard"], ["register", "Apps"], ["approved", "Approved list"], ["guide", "Guide"]],
  secops: [["queue", "Review queue"], ["register", "Apps"], ["findings", "Findings"], ["dpo", "DPO"], ["dashboard", "Dashboard"], ["approved", "Approved list"], ["admin", "Admin"], ["guide", "Guide"]],
  dpo:    [["dpo", "DPO"], ["dashboard", "Dashboard"], ["findings", "Findings"], ["register", "Apps"], ["approved", "Approved list"], ["guide", "Guide"]],
  admin:  [["admin", "Admin"], ["register", "Apps"], ["dashboard", "Dashboard"], ["approved", "Approved list"], ["guide", "Guide"]],
};
const ROLE_LABEL = { owner: "Owner", lead: "Team lead", secops: "SecOps", dpo: "DPO", admin: "Admin" };

export default function GroveV2() {
  const [state, setState] = useState(initialState);
  const [role, setRole] = useState("owner");
  const [nav, setNav] = useState({ view: "myapps" });
  const [toast, setToast] = useState(null);
  const me = PEOPLE[role];

  const ctx = useMemo(() => {
    const { apps, findings, selfChecks } = state;
    const isSecops = role === "secops", isDpo = role === "dpo", isLead = role === "lead", isAdmin = role === "admin";
    const isMine = (a) => a.owner === me.name || a.backup === me.name || [a.ownerEmail, a.backup].includes(emailOf(me.name));
    // "manages" = owner, backup, or the lead of the app's team (PRD §6).
    const manages = (a) => isMine(a) || (isLead && a.team === me.team);
    const canDetail = (a) => isSecops || isDpo || manages(a);   // Admin is deliberately left out
    const canEdit = (a) => isSecops || isAdmin || manages(a);
    const allSc = (id) => selfChecks.filter(s => s.appId === id);
    const scFor = (id) => allSc(id).slice(-1)[0] || null;
    const fFor = (id) => findings.filter(f => f.appId === id);
    const statusOf = (a) => appStatus(a, scFor(a.id), fFor(a.id));
    const selfCheckStatus = (a) => !needsSelfCheck(a) ? "Not required" : scFor(a.id) ? "Received" : TODAY > CYCLE.updateBy ? "Missing" : "Not received";
    const say = (text, tone = "success") => { setToast({ text, tone }); setTimeout(() => setToast(null), 3500); };
    const deny = (what) => { say(`You don't have permission to ${what}.`, "danger"); console.warn("[grove-v2] blocked:", what, "as", role); return false; };
    const log = (s, appId, text) => ({ ...s, activity: [...s.activity, { appId, by: me.name, date: TODAY, text }] });
    const appById = (id) => apps.find(a => a.id === id);

    const actions = {
      updateApp(id, patch, text) {
        const a = appById(id);
        const secopsOnly = ["priority", "review", "linkCheck", "secopsNotes"].some(k => k in patch);
        // App name, team, owner email and "what it does" are open to every signed-in person (product owner's decision).
        const open = Object.keys(patch).every(k => ["name", "ownerEmail", "purpose"].includes(k));
        if ("team" in patch || "id" in patch) return deny("change the team this way");
        if (!a || (secopsOnly ? !isSecops : !(open || canEdit(a)))) return deny("change this");
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === id ? { ...x, ...patch } : x) }, id, text || `Changed ${Object.keys(patch).join(", ")}`));
        return true;
      },
      // Moving an app to another team gives it that team's next ID. Open to every signed-in person (product owner's decision).
      changeTeam(oldId, team) {
        const a = appById(oldId);
        if (!a || !state.teams.some(t => t.code === team) || team === a.team) return deny("move this app to that team");
        const id = nextAppId(apps, team);
        const re = (x) => x.appId === oldId ? { ...x, appId: id } : x;
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === oldId ? { ...x, id, team, formerIds: [...(x.formerIds || []), oldId] } : x),
          findings: s.findings.map(re), selfChecks: s.selfChecks.map(re), reviews: s.reviews.map(re), activity: s.activity.map(re), uploads: s.uploads.map(re) },
          id, `Moved from ${a.team} to ${team}. Team ID changed from ${oldId} to ${id}; Grove ID ${a.gid} unchanged`));
        say(`Moved to ${team}. The team ID is now ${id} (was ${oldId}). Grove ID ${a.gid} is unchanged.`);
        return id;
      },
      addApp(form) {
        const id = nextAppId(apps, form.team);
        const a = { id, backup: "", priority: "High", review: "Not started", linkCheck: "Not checked", secopsNotes: "", usedBy: "", runs: "", link: "", backend: "", data: "", ai: "", connects: "", inUse: "Yes, live", purpose: "", ...form, gid: nextGid(apps) };
        setState(s => log({ ...s, apps: [...s.apps, a] }, id, `Registered by ${me.name} · priority set to ${a.priority}`));
        say(`Registered as ${id} · ${a.priority}. SecOps can change the priority.`);
        return id;
      },
      upload(a, fileName, report) {
        if (!(manages(a) || isSecops)) return deny("upload a report for this app");
        setState(s => {
          const out = ingest({ ...report, app_id: a.id }, fileName, s.findings, me.name);
          return log({ ...s, findings: out.findings, selfChecks: [...s.selfChecks.filter(x => x.id !== out.sc.id), out.sc],
            uploads: [...s.uploads, { date: TODAY, by: me.name, appId: a.id, file: fileName, ok: true, reason: "" }] }, a.id, `Uploaded ${fileName}`);
        });
        return true;
      },
      logRejected(a, fileName, reason) { setState(s => ({ ...s, uploads: [...s.uploads, { date: TODAY, by: me.name, appId: a.id, file: fileName, ok: false, reason }] })); },
      // Admin screen (PRD §5): roles, teams and import are Admin-only; cycles and the check file are Admin or SecOps.
      addRole(r) { if (!isAdmin) return deny("manage roles"); setState(s => ({ ...s, roles: [...s.roles, r] })); say(`${r.name} is now ${r.role}${r.team ? " for " + r.team : ""}.`); return true; },
      removeRole(r) { if (!isAdmin) return deny("manage roles"); setState(s => ({ ...s, roles: s.roles.filter(x => x !== r) })); return true; },
      addTeam(t) { if (!isAdmin) return deny("manage teams"); if (state.teams.some(x => x.code === t.code)) { say(`${t.code} is already a team.`, "danger"); return false; } setState(s => ({ ...s, teams: [...s.teams, t] })); say(`Team ${t.code} added.`); return true; },
      addCycle(c) { if (!(isAdmin || isSecops)) return deny("manage cycles"); setState(s => ({ ...s, cycles: [...s.cycles, c] })); say(`${c.name} added.`); return true; },
      setCheckVersion(version) { if (!(isAdmin || isSecops)) return deny("change the check file"); setState(s => ({ ...s, checkFile: { ...s.checkFile, version, updatedOn: TODAY, by: me.name } })); say(`Check file is now version ${version}. Owners download this one from today.`); return true; },
      importSample() { if (!isAdmin) return deny("import apps"); setState(s => ({ ...s, imported: true, apps: IMPORT_ROWS.filter(r => !s.apps.some(a => a.id === r.id)).reduce((all, r) => [...all, { ...r, gid: nextGid(all) }], s.apps), teams: s.teams })); return true; },
      setFindingStatus(f, status) {
        const a = appById(f.appId);
        const ok = isSecops || (manages(a) && OWNER_STATUSES.includes(status));
        if (!ok) return deny("set that status");
        setState(s => log({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, status, notes: [...x.notes, { by: me.name, date: TODAY, text: `Status → ${status}` }] } : x) }, f.appId, `${f.fid} set to ${status}`));
        return true;
      },
      addNote(f, text) {
        if (!(canEdit(appById(f.appId)) && canDetail(appById(f.appId)))) return deny("add a note here");
        setState(s => ({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, notes: [...x.notes, { by: me.name, date: TODAY, text }] } : x) }));
        return true;
      },
      confirmFixBy(f, deadline) {
        if (!isSecops) return deny("confirm a fix-by date");
        setState(s => log({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, deadline, confirmed: true, notes: [...x.notes, { by: me.name, date: TODAY, text: `Fix-by confirmed: ${fmtDate(deadline)}` }] } : x) }, f.appId, `${fnum(f)} fix-by confirmed for ${fmtDate(deadline)}`));
        return true;
      },
      setDpoDecision(f, dpoDecision) {
        if (!isDpo) return deny("record a DPO decision");
        setState(s => log({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, dpoDecision } : x) }, f.appId, `DPO decision on ${f.fid}: ${dpoDecision}`));
        return true;
      },
      decide(a, status, reason) {
        if (!isSecops) return deny("record a review decision");
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === a.id ? { ...x, review: status } : x), reviews: [...s.reviews, { appId: a.id, by: me.name, date: TODAY, status, reason }] }, a.id, `Review status set to ${status}`));
        say(`${a.id} is now “${status}”. The owner has been notified.`);
        return true;
      },
    };
    return { ...state, role, me, home: NAV[role][0][0], isSecops, isDpo, isLead, isAdmin, isMine, manages, canDetail, canEdit, allSc, scFor, fFor, selfCheckStatus, statusOf, actions, say, appById,
      go: (view, extra = {}) => { setNav({ view, ...extra }); window.scrollTo(0, 0); } };
  }, [state, role, me]);

  const switchRole = (r) => { setRole(r); setNav({ view: NAV[r][0][0] }); };
  const queueCount = state.apps.filter(a => ctx.scFor(a.id) && ["Not started", "In review"].includes(a.review)).length;
  const myOpen = state.findings.filter(f => isOpen(f) && ctx.manages(ctx.appById(f.appId))).length;
  const counts = { queue: queueCount, myapps: myOpen || null, dpo: state.findings.filter(f => f.dpo && f.dpoDecision === "Pending").length };

  const View = { myapps: MyApps, register: Register, app: AppPage, approved: ApprovedList, guide: Guide, admin: AdminView, queue: ReviewQueue, findings: FindingsView, dpo: DpoView, dashboard: Dashboard, newapp: RegisterApp, finding: FindingPage }[nav.view] || MyApps;

  return (
    <div style={{ fontFamily: FF, display: "flex", minHeight: "100vh", background: C.mushroom50, color: C.mushroom900 }}>
      <aside style={{ width: 232, flexShrink: 0, background: C.white, borderRight: `1px solid ${C.mushroom200}`, display: "flex", flexDirection: "column", position: "sticky", top: 0, height: "100vh" }}>
        <div style={{ padding: "20px 18px 14px", display: "flex", alignItems: "center", gap: 10 }}>
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill={C.kangkong500} /><path d="M14 22V12m0 0c0-3 2-5 6-5 0 4-2 6-6 5Zm0 3c0-2.500-1.500-4-5-4 0 3.500 1.500 5 5 4Z" stroke={C.white} strokeWidth="1.800" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.1 }}>Grove</div>
            <div style={{ fontSize: 11, color: C.mushroom500 }}>Team-built app register</div>
          </div>
        </div>
        <nav style={{ padding: "6px 10px", flex: 1 }}>
          {NAV[role].map(([id, label]) => {
            const active = nav.view === id;
            return (
              <button key={id} onClick={() => ctx.go(id)} style={{ fontFamily: FF, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", textAlign: "left", fontSize: 14,
                fontWeight: active ? 600 : 400, padding: "9px 12px", marginBottom: 2, borderRadius: DS.radius.md, border: "none", cursor: "pointer",
                background: active ? C.kangkong50 : "transparent", color: active ? C.kangkong700 : C.mushroom700, transition: "all 0.15s" }}>
                {label}
                {counts[id] ? <span style={{ fontSize: 11, fontWeight: 600, background: active ? C.kangkong500 : C.mushroom200, color: active ? C.white : C.mushroom700, borderRadius: DS.radius.full, padding: "1px 8px" }}>{counts[id]}</span> : null}
              </button>
            );
          })}
        </nav>
        <div style={{ padding: 14, borderTop: `1px solid ${C.mushroom200}` }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: C.mushroom500, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Prototype · view as</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 2, background: C.mushroom100, borderRadius: DS.radius.md, padding: 2 }}>
            {Object.keys(NAV).map(r => (
              <button key={r} onClick={() => switchRole(r)} style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, padding: "6px 2px", whiteSpace: "nowrap", border: "none", borderRadius: DS.radius.sm, cursor: "pointer",
                background: role === r ? C.white : "transparent", color: role === r ? C.kangkong600 : C.mushroom500, boxShadow: role === r ? DS.shadow.sm : "none" }}>{ROLE_LABEL[r]}</button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: DS.radius.full, background: C.kangkong100, color: C.kangkong700, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}>{me.name.split(" ").map(w => w[0]).join("")}</div>
            <div><div style={{ fontSize: 13, fontWeight: 600 }}>{me.name}</div><div style={{ fontSize: 11, color: C.mushroom500 }}>{me.title}</div></div>
          </div>
        </div>
      </aside>

      <main style={{ flex: 1, minWidth: 0, padding: "28px 36px 60px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 8 }}>
            <Badge label="Prototype · made-up data · nothing is saved" tone="neutral" />
            <Badge label={`${CYCLE.name}: review ${fmtDate(CYCLE.reviewFrom)} – ${fmtDate(CYCLE.reviewTo)}`} tone="info" />
          </div>
          <View key={`${role}:${nav.view}:${nav.appId || ""}:${nav.tab || ""}:${nav.findingId || ""}`} ctx={ctx} nav={nav} />
        </div>
      </main>

      {toast && (
        <div role="status" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", fontFamily: FF, fontSize: 13, fontWeight: 500, color: C.white,
          background: toast.tone === "danger" ? C.tomato600 : C.mushroom900, padding: "10px 18px", borderRadius: DS.radius.md, boxShadow: DS.shadow.lg, zIndex: 50 }}>{toast.text}</div>
      )}
    </div>
  );
}
