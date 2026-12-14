import React, { useMemo, useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PEOPLE, TODAY, CYCLE, initialState, ingest, needsSelfCheck, isOpen, OWNER_STATUSES, fmtDate } from "./mock.js";
import { Badge } from "./ui.jsx";
import { MyApps, Register, AppPage, ApprovedList, Guide } from "./OwnerViews.jsx";
import { ReviewQueue, FindingsView, DpoView, Summary } from "./ReviewViews.jsx";

const NAV = {
  owner:  [["myapps", "My apps"], ["register", "Register"], ["approved", "Approved list"], ["guide", "Guide"]],
  secops: [["queue", "Review queue"], ["register", "Register"], ["findings", "Findings"], ["dpo", "DPO"], ["summary", "Summary"], ["approved", "Approved list"], ["guide", "Guide"]],
  dpo:    [["dpo", "DPO"], ["findings", "Findings"], ["register", "Register"], ["approved", "Approved list"], ["guide", "Guide"]],
};
const ROLE_LABEL = { owner: "App owner", secops: "SecOps", dpo: "DPO" };

export default function GroveV2() {
  const [state, setState] = useState(initialState);
  const [role, setRole] = useState("owner");
  const [nav, setNav] = useState({ view: "myapps" });
  const [toast, setToast] = useState(null);
  const me = PEOPLE[role];

  const ctx = useMemo(() => {
    const { apps, findings, selfChecks } = state;
    const isSecops = role === "secops", isDpo = role === "dpo";
    const isMine = (a) => a.owner === me.name || a.backup === me.name;
    const canDetail = (a) => isSecops || isDpo || isMine(a);
    const canEdit = (a) => isSecops || isMine(a);
    const allSc = (id) => selfChecks.filter(s => s.appId === id);
    const scFor = (id) => allSc(id).slice(-1)[0] || null;
    const fFor = (id) => findings.filter(f => f.appId === id);
    const selfCheckStatus = (a) => !needsSelfCheck(a) ? "Not required" : scFor(a.id) ? "Received" : TODAY > CYCLE.updateBy ? "Missing" : "Not received";
    const say = (text, tone = "success") => { setToast({ text, tone }); setTimeout(() => setToast(null), 3500); };
    const deny = (what) => { say(`You don't have permission to ${what}.`, "danger"); console.warn("[grove-v2] blocked:", what, "as", role); return false; };
    const log = (s, appId, text) => ({ ...s, activity: [...s.activity, { appId, by: me.name, date: TODAY, text }] });
    const appById = (id) => apps.find(a => a.id === id);

    const actions = {
      updateApp(id, patch, text) {
        const a = appById(id);
        const secopsOnly = ["priority", "review", "linkCheck", "secopsNotes"].some(k => k in patch);
        if (secopsOnly ? !isSecops : !canEdit(a)) return deny("change this");
        setState(s => log({ ...s, apps: s.apps.map(x => x.id === id ? { ...x, ...patch } : x) }, id, text || `Changed ${Object.keys(patch).join(", ")}`));
        return true;
      },
      addApp(form) {
        const n = Math.max(0, ...apps.filter(a => a.team === form.team).map(a => parseInt(a.id.split("-")[1], 10))) + 1;
        const id = `${form.team}-${String(n).padStart(2, "0")}`;
        const a = { id, backup: "", priority: "High", review: "Not started", linkCheck: "Not checked", secopsNotes: "", usedBy: "", runs: "", link: "", backend: "", data: "", ai: "", connects: "", inUse: "Yes, live", ...form };
        setState(s => log({ ...s, apps: [...s.apps, a] }, id, "Added to the register"));
        say(`Added as ${id}. SecOps will confirm its priority.`);
        return id;
      },
      upload(a, fileName, report) {
        if (!(isMine(a) || isSecops)) return deny("upload a report for this app");
        setState(s => {
          const out = ingest(report, fileName, s.findings, me.name);
          return log({ ...s, findings: out.findings, selfChecks: [...s.selfChecks.filter(x => x.id !== out.sc.id), out.sc] }, a.id, `Uploaded ${fileName}`);
        });
        return true;
      },
      setFindingStatus(f, status) {
        const a = appById(f.appId);
        const ok = isSecops || (isMine(a) && OWNER_STATUSES.includes(status));
        if (!ok) return deny("set that status");
        setState(s => log({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, status, notes: [...x.notes, { by: me.name, date: TODAY, text: `Status → ${status}` }] } : x) }, f.appId, `${f.fid} set to ${status}`));
        return true;
      },
      addNote(f, text) {
        if (!canEdit(appById(f.appId))) return deny("add a note here");
        setState(s => ({ ...s, findings: s.findings.map(x => x.id === f.id ? { ...x, notes: [...x.notes, { by: me.name, date: TODAY, text }] } : x) }));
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
    return { ...state, role, me, isSecops, isDpo, isMine, canDetail, canEdit, allSc, scFor, fFor, selfCheckStatus, actions, say, appById,
      go: (view, extra = {}) => { setNav({ view, ...extra }); window.scrollTo(0, 0); } };
  }, [state, role, me]);

  const switchRole = (r) => { setRole(r); setNav({ view: NAV[r][0][0] }); };
  const queueCount = state.apps.filter(a => ctx.scFor(a.id) && ["Not started", "In review"].includes(a.review)).length;
  const myOpen = state.findings.filter(f => isOpen(f) && ctx.isMine(ctx.appById(f.appId))).length;
  const counts = { queue: queueCount, myapps: myOpen || null, dpo: state.findings.filter(f => f.dpo && f.dpoDecision === "Pending").length };

  const View = { myapps: MyApps, register: Register, app: AppPage, approved: ApprovedList, guide: Guide, queue: ReviewQueue, findings: FindingsView, dpo: DpoView, summary: Summary }[nav.view] || MyApps;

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
          <div style={{ display: "flex", background: C.mushroom100, borderRadius: DS.radius.md, padding: 2 }}>
            {Object.keys(NAV).map(r => (
              <button key={r} onClick={() => switchRole(r)} style={{ fontFamily: FF, flex: 1, fontSize: 12, fontWeight: 600, padding: "6px 4px", border: "none", borderRadius: DS.radius.sm, cursor: "pointer",
                background: role === r ? C.white : "transparent", color: role === r ? C.kangkong600 : C.mushroom500, boxShadow: role === r ? DS.shadow.sm : "none" }}>{ROLE_LABEL[r].replace("App owner", "Owner")}</button>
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
          <View key={`${role}:${nav.view}:${nav.appId || ""}:${nav.tab || ""}`} ctx={ctx} nav={nav} />
        </div>
      </main>

      {toast && (
        <div role="status" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", fontFamily: FF, fontSize: 13, fontWeight: 500, color: C.white,
          background: toast.tone === "danger" ? C.tomato600 : C.mushroom900, padding: "10px 18px", borderRadius: DS.radius.md, boxShadow: DS.shadow.lg, zIndex: 50 }}>{toast.text}</div>
      )}
    </div>
  );
}
