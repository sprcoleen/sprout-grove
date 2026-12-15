import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { REG_FORM, NO_DATA, suggestPriority, emailOf } from "./mock.js";
import { Btn, Card, H1, Muted, Select, Input, Banner, PriorityBadge, AppId, useUnsaved } from "./ui.jsx";

const Q = ({ label, hint, children }) => (
  <div style={{ marginBottom: 18 }}>
    <div style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, color: C.mushroom900, marginBottom: hint ? 2 : 6 }}>{label}</div>
    {hint && <div style={{ fontFamily: FF, fontSize: 12, color: C.mushroom600, marginBottom: 6 }}>{hint}</div>}
    {children}
  </div>
);

// Radio / checkbox pills, as on Grove Lite's form.
function Pills({ options, value, onChange, multi }) {
  const on = (o) => multi ? value.includes(o) : value === o;
  const pick = (o) => {
    if (!multi) return onChange(o);
    if (o === NO_DATA) return onChange(on(o) ? [] : [NO_DATA]);
    const rest = value.filter(v => v !== NO_DATA);
    onChange(on(o) ? rest.filter(v => v !== o) : [...rest, o]);
  };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map(o => (
        <button key={o} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on(o)} onClick={() => pick(o)} style={{ fontFamily: FF, fontSize: 13, fontWeight: on(o) ? 600 : 400, display: "inline-flex", alignItems: "center", gap: 8,
          padding: "7px 12px", borderRadius: DS.radius.md, cursor: "pointer", transition: "all 0.15s", color: C.mushroom900,
          background: on(o) ? C.kangkong50 : C.white, border: `1px solid ${on(o) ? C.kangkong500 : C.mushroom300}` }}>
          <span style={{ width: 14, height: 14, boxSizing: "border-box", borderRadius: multi ? 3 : DS.radius.full, background: C.white,
            border: on(o) ? `4px solid ${C.kangkong500}` : `1px solid ${C.mushroom400}` }} />{o}
        </button>
      ))}
    </div>
  );
}

// Register an app — one form, modelled on Grove Lite. The ID and priority are set for the person.
export function RegisterApp({ ctx }) {
  const teams = ctx.teams.filter(t => !t.disabled).map(t => t.code);
  const [f, setF] = useState({ name: "", team: teams.includes(ctx.me.team) ? ctx.me.team : "", owner: ctx.me.name, ownerEmail: ctx.me.email || emailOf(ctx.me.name), backupEmail: "",
    inUse: "", usedBy: "", runs: "", link: "", backend: "", data: [], ai: "", connects: "" });
  const [tried, setTried] = useState(false);
  useUnsaved(ctx, !!(f.name.trim() || f.backupEmail.trim() || f.link.trim() || f.connects.trim() || REG_FORM.some(q => q.multi ? f[q.key].length : f[q.key])));
  const set = (k) => (v) => setF(x => ({ ...x, [k]: v }));
  const okEmail = (e) => /^[^@\s]+@(sprout\.ph|sproutsolutions\.io)$/i.test(e.trim());
  const missing = [
    !f.name.trim() && "App name", !f.team && "Team", !f.owner.trim() && "Owner name", !okEmail(f.ownerEmail) && "Owner email (a Sprout address)",
    f.backupEmail.trim() && !okEmail(f.backupEmail) && "Backup person's email (a Sprout address)",
    ...REG_FORM.filter(q => q.multi ? !f[q.key].length : !f[q.key]).map(q => q.label),
  ].filter(Boolean);
  const priority = suggestPriority(f);
  const complete = REG_FORM.every(q => q.multi ? f[q.key].length : f[q.key]);
  const submit = () => {
    setTried(true);
    if (missing.length) return;
    const id = ctx.actions.addApp({ ...f, name: f.name.trim(), owner: f.owner.trim(), ownerEmail: f.ownerEmail.trim().toLowerCase(), backup: f.backupEmail.trim().toLowerCase(), data: f.data.join(", "), priority });
    if (id) ctx.go("app", { appId: id }, true);
  };
  const q = (key) => REG_FORM.find(x => x.key === key);
  const pills = (key) => <Q label={q(key).label} hint={q(key).multi ? "Pick all that apply." : null}><Pills options={q(key).options} value={f[key]} onChange={set(key)} multi={q(key).multi} /></Q>;
  return (
    <div style={{ maxWidth: 640 }}>
      <span onClick={() => ctx.go("register")} style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, color: C.mushroom600, cursor: "pointer" }}>← Apps</span>
      <H1 sub="Every app or tool your team built that touches Sprout or client data needs to be on the register. It takes about 3 minutes. The ID and priority are set for you.">Register an app</H1>
      <Card>
        <Q label="App name"><Input value={f.name} onChange={set("name")} /></Q>
        <Q label="Team"><Select value={f.team} onChange={set("team")} options={teams} />{f.team && <Muted style={{ fontSize: 12, display: "block", marginTop: 4 }}>It will get the next <AppId id={f.team} /> number.</Muted>}</Q>
        <Q label="Owner name"><Input value={f.owner} onChange={set("owner")} /></Q>
        <Q label="Owner email"><Input type="email" value={f.ownerEmail} onChange={set("ownerEmail")} /></Q>
        <Q label="Backup person's email" hint="Someone who can run or switch off the app"><Input type="email" value={f.backupEmail} onChange={set("backupEmail")} /></Q>
        {pills("inUse")}{pills("usedBy")}{pills("runs")}
        <Q label="Link" hint="If it has one"><Input value={f.link} onChange={set("link")} placeholder="https://" /></Q>
        {pills("backend")}{pills("data")}{pills("ai")}
        <Q label="Other systems it connects to" hint="For example Zendesk, NetSuite, the Sprout API"><Input value={f.connects} onChange={set("connects")} /></Q>
        {complete && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontFamily: FF, fontSize: 13, background: C.mushroom50, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.md, padding: "9px 12px", marginBottom: 14 }}>
            From your answers this will be <PriorityBadge p={priority} />
            <Muted style={{ fontSize: 12 }}>{priority === "Critical" || priority === "High" ? "It will need a security self-check. SecOps can change the priority." : "No self-check needed. SecOps can change the priority."}</Muted>
          </div>
        )}
        {tried && missing.length > 0 && <div style={{ marginBottom: 12 }}><Banner tone="danger" title="A few answers are still needed">{missing.join(" · ")}</Banner></div>}
        <div style={{ display: "flex", gap: 8 }}><Btn kind="primary" onClick={submit}>Register</Btn><Btn onClick={() => ctx.go(ctx.home)}>Cancel</Btn></div>
      </Card>
    </div>
  );
}
