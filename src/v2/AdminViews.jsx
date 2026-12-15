import React, { useState } from "react";
import { C, DS, FF } from "./tokens.js";
import { TODAY, IMPORT_ROWS, fmtDate, isUnconfirmed, emailOf, REPORT_ID_MODES, nextAppId } from "./mock.js";
import { Badge, Btn, Card, H1, H2, Label, Muted, Mono, Select, Input, Tabs, Banner, Table, Row, td, AppId, PriorityBadge, useUnsaved } from "./ui.jsx";
import { ChangeLog } from "./OwnerViews.jsx";

const ROLE_TONE = { SecOps: "info", "Team lead": "success", Admin: "neutral", "System admin": "accent" };
const ROLE_CAN = {
  SecOps: "Sets priority, reviews reports, records decisions, verifies fixes, decides the DPO (privacy) findings, manages cycles and the check file.",
  "Team lead": "Sees and edits every app in their team, including findings; can change who owns an app.",
  Admin: "Manages users, teams, cycles, the check file and imports. Can read reports and findings, but not change them.",
  "System admin": "Everything an Admin can do, and can look through any other role to see Grove as they see it. Only a System admin can give or take away this role.",
};

// Admin screen (PRD §5). Admin manages everything here; SecOps can manage cycles and the check file and read the rest.
export function AdminView({ ctx }) {
  const [tab, setTab] = useState(ctx.isAdmin ? "roles" : "cycles");
  const full = ctx.isAdmin;
  const rejected = ctx.uploads.filter(u => !u.ok).length;
  return (
    <>
      <H1 sub="Who can do what, the teams and their IDs, revalidation dates, the check file, and every upload attempt.">Admin</H1>
      {!full && <Banner tone="info">You're here as <b>SecOps</b>: you can manage cycles and the check file. Users, teams and imports are for Admins; you can read them.</Banner>}
      <Tabs value={tab} onChange={t => ctx.guard(() => setTab(t))} tabs={[{ id: "roles", label: "Users", count: allUsers(ctx).filter(r => !r.disabled).length }, { id: "teams", label: "Teams", count: ctx.teams.filter(t => !t.disabled).length }, { id: "cycles", label: "Cycles" },
        { id: "check", label: "Check file" }, { id: "import", label: "Import" }, { id: "uploads", label: "Upload log", count: rejected || null }, { id: "changes", label: "Change log" }]} />
      {tab === "roles" && <RolesTab ctx={ctx} full={full} />}
      {tab === "teams" && <TeamsTab ctx={ctx} full={full} />}
      {tab === "cycles" && <CyclesTab ctx={ctx} />}
      {tab === "check" && <CheckFileTab ctx={ctx} />}
      {tab === "import" && <ImportTab ctx={ctx} full={full} />}
      {tab === "uploads" && <UploadsTab ctx={ctx} />}
      {tab === "changes" && <><Muted style={{ display: "block", marginBottom: 12 }}>Every change to apps, findings, roles, teams, cycles and the check file. Grove records who and when automatically; nobody can edit or remove a row. Comment text and finding detail are not shown here.</Muted>
        <ChangeLog showApp rows={ctx.activity.slice().reverse()} /></>}
    </>
  );
}

// Everyone Grove knows: people with a role, plus owners and backups named on apps.
function allUsers(ctx) {
  // Live: everyone who has signed in to Grove, plus anyone an Admin has already given a role to.
  if (ctx.directory) return [...ctx.roles, ...ctx.directory.filter(p => !ctx.roles.some(r => r.email === p.email)).sort((a, b) => a.name.localeCompare(b.name)).map(p => ({ ...p, roles: [], teams: [] }))];
  const named = [...new Set(ctx.apps.flatMap(a => [a.owner, a.backup]))].filter(n => n && !/@/.test(n) && !/^not (stated|confirmed)/i.test(n) && !ctx.roles.some(r => r.name === n));
  return [...ctx.roles, ...named.sort().map(n => ({ name: n, email: emailOf(n), roles: [], teams: [] }))];
}
const ROLES = ["SecOps", "Team lead", "Admin", "System admin"];
const Tick = ({ on, label, onClick, disabled }) => (
  <button aria-pressed={on} disabled={disabled} title={disabled ? "Only a System admin can change this role" : undefined}
    onClick={disabled ? undefined : onClick} style={{ fontFamily: FF, fontSize: 12, fontWeight: on ? 600 : 400, padding: "4px 10px", marginRight: 4, marginBottom: 4, borderRadius: DS.radius.full, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, transition: "all 0.15s",
    border: `1px solid ${on ? C.kangkong500 : C.mushroom300}`, background: on ? C.kangkong50 : C.white, color: on ? C.kangkong700 : C.mushroom700 }}>{on ? "✓ " : ""}{label}</button>
);
// Pick any number of roles and, for a team lead, any number of teams.
function RolePicker({ ctx, value, onChange }) {
  const flip = (list, x) => list.includes(x) ? list.filter(y => y !== x) : [...list, x];
  const teams = ctx.teams.filter(t => !t.disabled || value.teams.includes(t.code)).map(t => t.code);
  return (
    <div>
      {/* System admin is only offered to a System admin. An ordinary Admin
          never sees the tick, and the database refuses the write anyway. */}
      <div>{ROLES.filter(r => r !== "System admin" || ctx.isSysAdmin || value.roles.includes(r))
        .map(r => <Tick key={r} label={r} disabled={r === "System admin" && !ctx.isSysAdmin}
          on={value.roles.includes(r)} onClick={() => onChange({ ...value, roles: flip(value.roles, r) })} />)}</div>
      {value.roles.includes("Team lead") && <div style={{ marginTop: 4 }}><Label>Leads these teams</Label>
        {teams.map(t => <Tick key={t} label={t} on={value.teams.includes(t)} onClick={() => onChange({ ...value, teams: flip(value.teams, t) })} />)}</div>}
    </div>
  );
}

function RolesTab({ ctx, full }) {
  const blank = { name: "", email: "", roles: [], teams: [] };
  const [f, setF] = useState(blank);
  const emailOk = /^[^@\s]+@(sprout\.ph|sproutsolutions\.io)$/.test(f.email);
  const [edit, setEdit] = useState(null);   // { email, roles, teams } while one row is being edited. A person is their email, not their name.
  const [q, setQ] = useState("");
  const users = allUsers(ctx);
  const shown = users.filter(u => !q.trim() || (u.name + " " + u.email).toLowerCase().includes(q.trim().toLowerCase()));
  const same = (a, b) => [...a].sort().join("|") === [...b].sort().join("|");
  // Two real people can share a name, so in live mode only the email decides. The prototype's made-up people are one per name.
  const exists = users.some(u => u.email === f.email.toLowerCase() || (!ctx.live && u.name.toLowerCase() === f.name.trim().toLowerCase()));
  useUnsaved(ctx, !!edit || !!(f.name.trim() || f.email));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <div>
        {full && (
          <Card style={{ marginBottom: 14 }}>
            <H2>Add a person</H2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.3fr", gap: 10, marginBottom: 10 }}>
              <div><Label>Name</Label><Input value={f.name} onChange={v => setF({ ...f, name: v })} /></div>
              <div><Label>Sprout email</Label><Input value={f.email} onChange={v => setF({ ...f, email: v.trim() })} placeholder="name@sprout.ph" /></div>
            </div>
            <Label>Roles (pick any, or none)</Label>
            <RolePicker ctx={ctx} value={f} onChange={setF} />
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
              <Btn kind="primary" disabled={!f.name.trim() || !emailOk || exists || !f.roles.length} onClick={() => ctx.actions.saveUser({ name: f.name.trim(), email: f.email }, f) && setF(blank)}>Add</Btn>
              <Btn disabled={!f.name && !f.email && !f.roles.length} onClick={() => setF(blank)}>Cancel</Btn>
              {f.email && !emailOk && <Muted style={{ fontSize: 12, color: C.tomato600 }}>Use a @sprout.ph or @sproutsolutions.io address.</Muted>}
              {exists && <Muted style={{ fontSize: 12, color: C.tomato600 }}>This person is already in the list. Edit their row instead.</Muted>}
            </div>
          </Card>
        )}
        <div style={{ marginBottom: 10 }}><Input value={q} onChange={setQ} placeholder="Search people by name or email" /></div>
        <Table head={["Person", "Roles", "Status", ""]}>
          {shown.map(u => {
            const mine = u.email === ctx.myEmail, editing = edit && edit.email === u.email, dim = { opacity: u.disabled ? 0.55 : 1 };
            return (
            <Row key={u.email}>
              <td style={{ ...td, ...dim }}><div style={{ fontWeight: 600 }}>{u.name}</div><Mono style={{ color: C.mushroom600 }}>{u.email}</Mono></td>
              <td style={td}>{editing ? <RolePicker ctx={ctx} value={edit} onChange={setEdit} /> : <span style={dim}>
                {u.roles.length === 0 && <Muted style={{ fontSize: 12 }}>No role (owner or backup)</Muted>}
                {u.roles.map(r => <span key={r} style={{ marginRight: 4 }}><Badge label={r === "Team lead" ? `Team lead · ${u.teams.join(", ") || "no team"}` : r} tone={ROLE_TONE[r]} /></span>)}</span>}</td>
              <td style={td}><Badge label={u.disabled ? "Disabled" : "Active"} tone={u.disabled ? "neutral" : "success"} /></td>
              <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                {full && !mine && (editing ? <>
                  <Btn small kind="primary" disabled={same(edit.roles, u.roles) && same(edit.roles.includes("Team lead") ? edit.teams : [], u.teams)} onClick={() => ctx.actions.saveUser(u, edit) && setEdit(null)}>Save</Btn>{" "}
                  <Btn small onClick={() => setEdit(null)}>Cancel</Btn>
                </> : <>
                  {!u.disabled && <Btn small kind="ghost" disabled={!!edit} onClick={() => setEdit({ email: u.email, roles: u.roles, teams: u.teams })}>Edit</Btn>}{" "}
                  <Btn small kind="ghost" disabled={!!edit} onClick={() => ctx.actions.setUserActive(u, !!u.disabled)}>{u.disabled ? "Enable" : "Disable"}</Btn>
                </>)}
                {mine && <Muted style={{ fontSize: 12 }}>You</Muted>}
              </td>
            </Row>
          ); })}
        </Table>
        {shown.length === 0 && <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>No one matches that search.</Muted>}
        <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>Nobody is deleted. A disabled person can't open Grove at all, but stays on record with their apps and history, and can be enabled again. A person can hold several roles and lead several teams.</Muted>
      </div>
      <Card>
        <H2>What each role can do</H2>
        {Object.entries(ROLE_CAN).map(([r, text]) => <div key={r} style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}` }}><Badge label={r} tone={ROLE_TONE[r]} /><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: C.mushroom800 }}>{text}</div></div>)}
        <div style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}` }}><Badge label="Owner / backup" />
          <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: C.mushroom800 }}>Not set here. It comes from the <b>Owner</b> and <b>Backup</b> on each app's row.</div></div>
        <div style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}`, fontSize: 13, lineHeight: 1.5, color: C.mushroom800 }}>Someone with more than one role can do everything each of those roles can.</div>
      </Card>
    </div>
  );
}

// Search people already in Grove and pick one or more as team leads.
function LeadPicker({ people, value, q, onQ, onChange }) {
  const hits = q.trim() ? people.filter(n => !value.includes(n) && n.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  return (
    <div style={{ minWidth: 200 }}>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: value.length ? 6 : 0 }}>
        {value.map(n => <span key={n} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: FF, fontSize: 12, fontWeight: 600, background: C.kangkong100, color: C.kangkong700, borderRadius: DS.radius.full, padding: "2px 4px 2px 9px" }}>{n}
          <button aria-label={`Remove ${n}`} onClick={() => onChange(value.filter(x => x !== n))} style={{ border: "none", background: "transparent", color: C.kangkong700, cursor: "pointer", fontSize: 14, lineHeight: 1, padding: "0 4px" }}>×</button></span>)}
      </div>
      <Input value={q} onChange={onQ} placeholder="Search people to add" onEnter={() => hits[0] && onChange([...value, hits[0]])} />
      {q.trim() && <div style={{ border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.md, marginTop: 4, background: C.white, boxShadow: DS.shadow.sm, overflow: "hidden" }}>
        {hits.length === 0 && <div style={{ fontFamily: FF, fontSize: 12, color: C.mushroom600, padding: "7px 10px" }}>No one found.</div>}
        {hits.map(n => <div key={n} role="button" tabIndex={0} onClick={() => onChange([...value, n])} onKeyDown={e => e.key === "Enter" && onChange([...value, n])}
          style={{ fontFamily: FF, fontSize: 13, padding: "7px 10px", cursor: "pointer", borderTop: `1px solid ${C.mushroom100}` }}>{n}</div>)}
      </div>}
      {value.length === 0 && !q.trim() && <Muted style={{ fontSize: 12 }}>No team lead yet.</Muted>}
    </div>
  );
}

function TeamsTab({ ctx, full }) {
  const [f, setF] = useState({ code: "", name: "" });
  const [edit, setEdit] = useState(null);   // { code, name, leads, q } while one row is being edited
  useUnsaved(ctx, !!edit || !!(f.code || f.name.trim()));
  // People already in Grove who are not disabled. A person can lead several teams and hold other roles too.
  const people = allUsers(ctx).filter(u => !u.disabled).map(u => u.name).sort();
  const same = (a, b) => [...a].sort().join("|") === [...b].sort().join("|");
  // The same rule that issues the ID on registering or moving an app, so the column can't disagree with it.
  const nextId = (code) => nextAppId(ctx.apps, code, ctx.teams);
  return (
    <>
      {full && (
        <Card style={{ marginBottom: 14 }}>
          <H2>Add a team</H2>
          <div style={{ display: "grid", gridTemplateColumns: "160px 1fr auto", gap: 10, alignItems: "end" }}>
            <div><Label>Code (starts every app ID)</Label><Input value={f.code} onChange={v => setF({ ...f, code: v.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5) })} placeholder="e.g. SALES" /></div>
            <div><Label>Team name</Label><Input value={f.name} onChange={v => setF({ ...f, name: v })} /></div>
            <Btn kind="primary" disabled={f.code.length < 2 || !f.name.trim()} onClick={() => ctx.actions.addTeam(f) && setF({ code: "", name: "" })}>Add</Btn>
          </div>
          <Muted style={{ fontSize: 12, display: "block", marginTop: 6 }}>A code can't be changed once apps use it: app IDs are never reused or renamed.</Muted>
        </Card>
      )}
      <Table head={["Code", "Team", "Apps", "Team lead", "Next ID", "Status", ""]}>
        {ctx.teams.map(t => {
          const leads = ctx.roles.filter(r => r.roles.includes("Team lead") && r.teams.includes(t.code) && !r.disabled).map(r => r.name);
          const editing = edit && edit.code === t.code, dim = { opacity: t.disabled ? 0.55 : 1 };
          return (
            <Row key={t.code}>
              <td style={{ ...td, ...dim }}><AppId id={t.code} /></td>
              <td style={{ ...td, fontWeight: 600, ...dim }}>{editing ? <Input value={edit.name} onChange={v => setEdit({ ...edit, name: v })} /> : t.name}</td>
              <td style={{ ...td, ...dim }}>{ctx.apps.filter(a => a.team === t.code).length}</td>
              <td style={td}>{editing ? <LeadPicker people={people} value={edit.leads} q={edit.q} onQ={q => setEdit({ ...edit, q })} onChange={v => setEdit({ ...edit, leads: v, q: "" })} />
                : leads.length ? <span style={dim}>{leads.join(", ")}</span> : <Badge label="No team lead" tone="pending" />}</td>
              <td style={{ ...td, ...dim }}><Mono>{nextId(t.code)}</Mono></td>
              <td style={td}><Badge label={t.disabled ? "Disabled" : "Active"} tone={t.disabled ? "neutral" : "success"} /></td>
              <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                {full && (editing ? <>
                  <Btn small kind="primary" disabled={!edit.name.trim() || (edit.name.trim() === t.name && same(edit.leads, leads))} onClick={() => ctx.actions.updateTeam(t.code, { name: edit.name, leads: edit.leads }) && setEdit(null)}>Save</Btn>{" "}
                  <Btn small onClick={() => setEdit(null)}>Cancel</Btn>
                </> : <>
                  {!t.disabled && <Btn small kind="ghost" disabled={!!edit} onClick={() => setEdit({ code: t.code, name: t.name, leads, q: "" })}>Edit</Btn>}{" "}
                  <Btn small kind="ghost" disabled={!!edit} onClick={() => ctx.actions.setTeamActive(t.code, !!t.disabled)}>{t.disabled ? "Enable" : "Disable"}</Btn>
                </>)}
              </td>
            </Row>
          );
        })}
      </Table>
      <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>No team is deleted. A disabled team keeps its apps and IDs, but it is no longer offered when registering or moving an app. A team can have more than one lead, picked by searching people already in Grove; the code can't be changed because app IDs are built from it.</Muted>
    </>
  );
}

function CyclesTab({ ctx }) {
  const blank = { name: "", updateBy: "", reviewFrom: "", reviewTo: "", publish: "" };
  const [f, setF] = useState(blank);
  const ordered = f.updateBy && f.reviewFrom && f.reviewTo && f.publish && f.updateBy <= f.reviewFrom && f.reviewFrom <= f.reviewTo && f.reviewTo <= f.publish;
  const state = (c) => TODAY > c.publish ? ["Finished", "neutral"] : TODAY >= c.updateBy || c === ctx.cycles[0] ? ["Current", "success"] : ["Upcoming", "info"];
  // A plain function, not a component: a component made inside this one is a new type on every render, which rebuilt each date box (and dropped the keyboard focus) on every change.
  const D = (label, k) => <div key={k}><Label>{label}</Label><Input type="date" value={f[k]} onChange={v => setF(x => ({ ...x, [k]: v }))} /></div>;
  return (
    <>
      <Card style={{ marginBottom: 14 }}>
        <H2>Add a revalidation cycle</H2>
        <div style={{ display: "grid", gridTemplateColumns: "1.600fr 1fr 1fr 1fr 1fr auto", gap: 10, alignItems: "end" }}>
          <div><Label>Name</Label><Input value={f.name} onChange={v => setF({ ...f, name: v })} placeholder="e.g. Dec 2027 revalidation" /></div>
          {D("Owners update by", "updateBy")}{D("Review from", "reviewFrom")}{D("Review to", "reviewTo")}{D("List published", "publish")}
          <Btn kind="primary" disabled={!f.name.trim() || !ordered} onClick={() => ctx.actions.addCycle(f) && setF(blank)}>Add</Btn>
        </div>
        <Muted style={{ fontSize: 12, display: "block", marginTop: 6 }}>The four dates must be in order. The “update by” date is what makes a missing self-check show as <b>Missing (past due)</b>.</Muted>
      </Card>
      <Table head={["Cycle", "Owners update by", "Review window", "Approved list published", ""]}>
        {ctx.cycles.map((c, i) => { const [label, tone] = state(c); return (
          <Row key={i}><td style={{ ...td, fontWeight: 600 }}>{c.name}</td><td style={td}>{fmtDate(c.updateBy)}</td><td style={td}>{fmtDate(c.reviewFrom)} – {fmtDate(c.reviewTo)}</td><td style={td}>{fmtDate(c.publish)}</td><td style={td}><Badge label={label} tone={tone} dot /></td></Row>
        ); })}
      </Table>
    </>
  );
}

// Which ID a report may use in its file name and inside the report. Admin sets it; SecOps can read it.
function ReportIds({ ctx }) {
  const cur = ctx.settings.reportIds;
  const [v, setV] = useState(cur);
  useUnsaved(ctx, v !== cur);
  const moved = ctx.apps.filter(a => (a.formerIds || []).length);
  const HELP = {
    grove: "The file name and the report must use the Grove ID, for example GRV-0001. It never changes. A team ID is still accepted on a report that was run before the app moved over from Grove Lite.",
    team: "The file name and the report must use the team ID, for example CSM-03. A report that uses the Grove ID is rejected.",
    both: "Either ID is accepted. Use this while owners are switching from the team ID to the Grove ID.",
  };
  return (
    <Card style={{ gridColumn: "1 / -1" }}>
      <H2 right={<Badge label={REPORT_ID_MODES[cur]} tone="info" size="md" />}>ID accepted on self-check reports</H2>
      <div role="radiogroup" aria-label="ID accepted on self-check reports" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {Object.entries(REPORT_ID_MODES).map(([k, label]) => (
          <div key={k} role="radio" aria-checked={v === k} tabIndex={ctx.isAdmin ? 0 : -1} onClick={() => ctx.isAdmin && setV(k)} onKeyDown={e => (e.key === "Enter" || e.key === " ") && ctx.isAdmin && setV(k)}
            style={{ border: `1px solid ${v === k ? C.kangkong500 : C.mushroom300}`, background: v === k ? C.kangkong50 : C.white, borderRadius: DS.radius.md, padding: "10px 12px", cursor: ctx.isAdmin ? "pointer" : "default", transition: "all 0.15s" }}>
            <div style={{ fontFamily: FF, fontSize: 14, fontWeight: 600, color: v === k ? C.kangkong700 : C.mushroom900 }}>{v === k ? "● " : "○ "}{label}</div>
            <div style={{ fontFamily: FF, fontSize: 12, lineHeight: 1.45, color: C.mushroom700, marginTop: 4 }}>{HELP[k]}</div>
          </div>
        ))}
      </div>
      {v !== "grove" && <div style={{ marginTop: 12 }}><Banner tone="pending" title="A team ID changes when an app moves to another team">
        {moved.length > 0 ? <>{moved.length} app{moved.length === 1 ? " has" : "s have"} already moved: {moved.map(a => `${a.formerIds.join(", ")} is now ${a.id}`).join("; ")}. </> : "No app has moved teams yet. "}
        A report made with an app's old team ID is still matched to it, and the owner is warned. {v === "team" ? "With team IDs only, every owner has to switch to the new team ID after a move, and a report that uses the Grove ID is rejected." : "Ask owners to use the Grove ID, which never changes."}</Banner></div>}
      {ctx.isAdmin ? <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14 }}>
        <Btn kind="primary" disabled={v === cur} onClick={() => ctx.actions.setReportIds(v)}>Save</Btn>
        <Btn disabled={v === cur} onClick={() => setV(cur)}>Cancel</Btn>
        <Muted style={{ fontSize: 12 }}>{v === cur ? "No changes yet." : "Not saved yet."}</Muted>
      </div> : <Muted style={{ fontSize: 12, display: "block", marginTop: 10 }}>Only an Admin can change this.</Muted>}
    </Card>
  );
}

function CheckFileTab({ ctx }) {
  const cf = ctx.checkFile;
  const next = `${cf.version.split(".")[0]}.${+cf.version.split(".")[1] + 1}`;
  const old = ctx.selfChecks.filter(s => s.version !== cf.version).length;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
      <Card>
        <H2 right={<Badge label={`Version ${cf.version}`} tone="success" size="md" />}>Current check file</H2>
        <div style={{ fontSize: 13, lineHeight: 1.8 }}>
          <div><Muted>File:</Muted> <Mono>{cf.file}</Mono></div>
          <div><Muted>Published:</Muted> {fmtDate(cf.updatedOn)} by {cf.by}</div>
          <div><Muted>Reports on this version:</Muted> {ctx.selfChecks.length - old} of {ctx.selfChecks.length}</div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <Btn kind="primary" onClick={() => ctx.actions.setCheckVersion(next)}>Publish version {next} (demo)</Btn>
          <Btn onClick={() => ctx.say("In the real app this downloads the current check file.")}>Download</Btn>
        </div>
      </Card>
      <Card>
        <H2>What publishing a new version does</H2>
        <ul style={{ fontSize: 13, lineHeight: 1.7, paddingLeft: 18, margin: 0, color: C.mushroom800 }}>
          <li>Owners get the new file from the <b>Self-check</b> tab straight away.</li>
          <li>A report made with an older version is still accepted, with a warning for the owner and a flag for SecOps.</li>
          <li>Reports already uploaded keep the version they were run on.</li>
        </ul>
        {old > 0 && <div style={{ marginTop: 12 }}><Banner tone="pending">{old} uploaded report{old === 1 ? " was" : "s were"} run on an older version. SecOps may ask those owners to run the check again.</Banner></div>}
      </Card>
      <ReportIds ctx={ctx} />
    </div>
  );
}

function ImportTab({ ctx, full }) {
  const done = !!ctx.imported, skipped = ctx.imported?.skipped || [];
  return (
    <>
      <Card style={{ marginBottom: 14 }}>
        <H2>Import apps from the register sheet</H2>
        <Muted style={{ display: "block", lineHeight: 1.6 }}>One-time move from the Google Sheet: export the <b>Register</b> tab as CSV and upload it here. Existing IDs are kept. Rows whose ID is already in Grove are skipped, never overwritten. Cells that say “Not stated” or “not confirmed” come in as they are and are flagged for the owner.</Muted>
        <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
          <Btn kind="primary" disabled={!full || done} onClick={() => ctx.actions.importSample()}>{done ? "Sample imported" : "Import a sample CSV (3 rows)"}</Btn>
          {!full && <Muted style={{ fontSize: 12 }}>Admins only.</Muted>}
        </div>
      </Card>
      {done && (
        <>
          <Banner tone={skipped.length ? "pending" : "success"} title={`${IMPORT_ROWS.length} rows read · ${IMPORT_ROWS.length - skipped.length} added · ${skipped.length} skipped`}>
            {skipped.length < IMPORT_ROWS.length ? "The new apps are in the Register now. Their owners will see them under My apps." : "Nothing was added."}
            {skipped.length > 0 && <> Skipped because the ID is already used in Grove: <b>{skipped.join(", ")}</b>. Nothing was overwritten.</>}</Banner>
          <Table head={["ID", "App", "Priority", "Owner", "Still in use?", "Result"]}>
            {IMPORT_ROWS.map(a => {
              const flags = ["owner", "inUse", "backend", "ai"].filter(k => isUnconfirmed(a[k])).length;
              // A skipped row is not in Grove: its ID belongs to another app, so the row does not open anything.
              if (skipped.includes(a.id)) return <Row key={a.id}><td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600, color: C.mushroom600 }}>{a.name}</td><td style={td}><PriorityBadge p={a.priority} /></td>
                <td style={{ ...td, color: C.mushroom600 }}>{a.owner}</td><td style={{ ...td, color: C.mushroom600 }}>{a.inUse}</td><td style={td}><Badge label="Skipped: ID already used" tone="neutral" /></td></Row>;
              return <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id, tab: "answers" })}><td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600 }}>{a.name}</td><td style={td}><PriorityBadge p={a.priority} /></td>
                <td style={{ ...td, color: isUnconfirmed(a.owner) ? C.mango700 : C.mushroom900 }}>{a.owner}</td><td style={td}>{a.inUse}</td><td style={td}>{flags ? <Badge label={`Added · ${flags} to confirm`} tone="pending" /> : <Badge label="Added" tone="success" />}</td></Row>;
            })}
          </Table>
        </>
      )}
    </>
  );
}

function UploadsTab({ ctx }) {
  const [only, setOnly] = useState(false);
  const rows = ctx.uploads.filter(u => !only || !u.ok).slice().reverse();
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <Muted>Every attempt to upload a report, accepted or not. This replaces the sheet's Ingest log.</Muted>
        <Btn small style={{ marginLeft: "auto" }} onClick={() => setOnly(!only)}>{only ? "Show all" : "Show rejected only"}</Btn>
      </div>
      <Table head={["When", "Who", "App", "File", "Result", "Why"]} empty={rows.length ? null : "Nothing to show."}>
        {rows.map((u, i) => (
          <Row key={i}><td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDate(u.date)}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{u.by}</td><td style={td}><AppId id={u.appId} /></td>
            <td style={td}><Mono style={{ fontSize: 11 }}>{u.file}</Mono></td><td style={td}><Badge label={u.ok ? "Accepted" : "Rejected"} tone={u.ok ? "success" : "danger"} /></td><td style={{ ...td, fontSize: 12, color: C.mushroom700 }}>{u.reason}</td></Row>
        ))}
      </Table>
    </>
  );
}
