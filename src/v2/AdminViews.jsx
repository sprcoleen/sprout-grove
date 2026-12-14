import React, { useState } from "react";
import { C } from "./tokens.js";
import { TODAY, IMPORT_ROWS, fmtDate, isUnconfirmed } from "./mock.js";
import { Badge, Btn, Card, H1, H2, Label, Muted, Mono, Select, Input, Tabs, Banner, Table, Row, td, AppId, PriorityBadge } from "./ui.jsx";

const ROLE_TONE = { SecOps: "info", DPO: "accent", "Team lead": "success", Admin: "neutral" };
const ROLE_CAN = {
  SecOps: "Sets priority, reviews reports, records decisions, verifies fixes, manages cycles and the check file.",
  DPO: "Sees [DPO] findings and personal data maps; records a decision on each.",
  "Team lead": "Sees and edits every app in their team, including findings; can change who owns an app.",
  Admin: "Manages roles, teams, cycles, the check file and imports. Cannot see reports or finding detail.",
};

// Admin screen (PRD §5). Admin manages everything here; SecOps can manage cycles and the check file and read the rest.
export function AdminView({ ctx }) {
  const [tab, setTab] = useState(ctx.isAdmin ? "roles" : "cycles");
  const full = ctx.isAdmin;
  const rejected = ctx.uploads.filter(u => !u.ok).length;
  return (
    <>
      <H1 sub="Who can do what, the teams and their IDs, revalidation dates, the check file, and every upload attempt.">Admin</H1>
      {!full && <Banner tone="info">You're here as <b>SecOps</b>: you can manage cycles and the check file. Roles, teams and imports are for Admins; you can read them.</Banner>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "roles", label: "Roles", count: ctx.roles.length }, { id: "teams", label: "Teams", count: ctx.teams.length }, { id: "cycles", label: "Cycles" },
        { id: "check", label: "Check file" }, { id: "import", label: "Import" }, { id: "uploads", label: "Upload log", count: rejected || null }]} />
      {tab === "roles" && <RolesTab ctx={ctx} full={full} />}
      {tab === "teams" && <TeamsTab ctx={ctx} full={full} />}
      {tab === "cycles" && <CyclesTab ctx={ctx} />}
      {tab === "check" && <CheckFileTab ctx={ctx} />}
      {tab === "import" && <ImportTab ctx={ctx} full={full} />}
      {tab === "uploads" && <UploadsTab ctx={ctx} />}
    </>
  );
}

function RolesTab({ ctx, full }) {
  const blank = { name: "", email: "", role: "Team lead", team: ctx.teams[0]?.code || "" };
  const [f, setF] = useState(blank);
  const emailOk = /^[^@\s]+@(sprout\.ph|sproutsolutions\.io)$/.test(f.email);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <div>
        {full && (
          <Card style={{ marginBottom: 14 }}>
            <H2>Give someone a role</H2>
            <div style={{ display: "grid", gridTemplateColumns: "1.200fr 1.500fr 1fr 0.800fr auto", gap: 10, alignItems: "end" }}>
              <div><Label>Name</Label><Input value={f.name} onChange={v => setF({ ...f, name: v })} /></div>
              <div><Label>Sprout email</Label><Input value={f.email} onChange={v => setF({ ...f, email: v.trim() })} placeholder="name@sprout.ph" /></div>
              <div><Label>Role</Label><Select value={f.role} options={Object.keys(ROLE_CAN)} onChange={v => setF({ ...f, role: v })} /></div>
              <div><Label>Team</Label><Select value={f.role === "Team lead" ? f.team : "—"} disabled={f.role !== "Team lead"} options={f.role === "Team lead" ? ctx.teams.map(t => t.code) : ["—"]} onChange={v => setF({ ...f, team: v })} /></div>
              <Btn kind="primary" disabled={!f.name.trim() || !emailOk} onClick={() => ctx.actions.addRole({ ...f, team: f.role === "Team lead" ? f.team : "" }) && setF(blank)}>Add</Btn>
            </div>
            {f.email && !emailOk && <Muted style={{ fontSize: 12, color: C.tomato600, display: "block", marginTop: 6 }}>Use a @sprout.ph or @sproutsolutions.io address.</Muted>}
          </Card>
        )}
        <Table head={["Person", "Email", "Role", "Team", ""]}>
          {ctx.roles.map((r, i) => (
            <Row key={i}>
              <td style={{ ...td, fontWeight: 600 }}>{r.name}</td><td style={td}><Mono>{r.email}</Mono></td>
              <td style={td}><Badge label={r.role} tone={ROLE_TONE[r.role]} /></td><td style={td}>{r.team || <Muted style={{ fontSize: 12 }}>All</Muted>}</td>
              <td style={{ ...td, textAlign: "right" }}>{full && r.name !== ctx.me.name && <Btn small kind="ghost" onClick={() => ctx.actions.removeRole(r)}>Remove</Btn>}</td>
            </Row>
          ))}
        </Table>
      </div>
      <Card>
        <H2>What each role can do</H2>
        {Object.entries(ROLE_CAN).map(([r, text]) => <div key={r} style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}` }}><Badge label={r} tone={ROLE_TONE[r]} /><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: C.mushroom800 }}>{text}</div></div>)}
        <div style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}` }}><Badge label="Owner / backup" />
          <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: C.mushroom800 }}>Not set here. It comes from the <b>Owner</b> and <b>Backup</b> on each app's row.</div></div>
      </Card>
    </div>
  );
}

function TeamsTab({ ctx, full }) {
  const [f, setF] = useState({ code: "", name: "" });
  const nextId = (code) => `${code}-${String(Math.max(0, ...ctx.apps.filter(a => a.team === code).map(a => parseInt(a.id.split("-")[1], 10))) + 1).padStart(2, "0")}`;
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
      <Table head={["Code", "Team", "Apps", "Team lead", "Next ID"]}>
        {ctx.teams.map(t => {
          const leads = ctx.roles.filter(r => r.role === "Team lead" && r.team === t.code).map(r => r.name);
          return (
            <Row key={t.code}>
              <td style={td}><AppId id={t.code} /></td><td style={{ ...td, fontWeight: 600 }}>{t.name}</td><td style={td}>{ctx.apps.filter(a => a.team === t.code).length}</td>
              <td style={td}>{leads.length ? leads.join(", ") : <Badge label="No team lead" tone="pending" />}</td><td style={td}><Mono>{nextId(t.code)}</Mono></td>
            </Row>
          );
        })}
      </Table>
    </>
  );
}

function CyclesTab({ ctx }) {
  const blank = { name: "", updateBy: "", reviewFrom: "", reviewTo: "", publish: "" };
  const [f, setF] = useState(blank);
  const ordered = f.updateBy && f.reviewFrom && f.reviewTo && f.publish && f.updateBy <= f.reviewFrom && f.reviewFrom <= f.reviewTo && f.reviewTo <= f.publish;
  const state = (c) => TODAY > c.publish ? ["Finished", "neutral"] : TODAY >= c.updateBy || c === ctx.cycles[0] ? ["Current", "success"] : ["Upcoming", "info"];
  const D = ({ label, k }) => <div><Label>{label}</Label><Input type="date" value={f[k]} onChange={v => setF({ ...f, [k]: v })} /></div>;
  return (
    <>
      <Card style={{ marginBottom: 14 }}>
        <H2>Add a revalidation cycle</H2>
        <div style={{ display: "grid", gridTemplateColumns: "1.600fr 1fr 1fr 1fr 1fr auto", gap: 10, alignItems: "end" }}>
          <div><Label>Name</Label><Input value={f.name} onChange={v => setF({ ...f, name: v })} placeholder="e.g. Dec 2027 revalidation" /></div>
          <D label="Owners update by" k="updateBy" /><D label="Review from" k="reviewFrom" /><D label="Review to" k="reviewTo" /><D label="List published" k="publish" />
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
    </div>
  );
}

function ImportTab({ ctx, full }) {
  const done = ctx.imported;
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
          <Banner tone="success" title={`${IMPORT_ROWS.length} rows read · ${IMPORT_ROWS.length} added · 0 skipped`}>The new apps are in the Register now. Their owners will see them under My apps.</Banner>
          <Table head={["ID", "App", "Priority", "Owner", "Still in use?", "Needs the owner's attention"]}>
            {IMPORT_ROWS.map(a => {
              const flags = ["owner", "inUse", "backend", "ai"].filter(k => isUnconfirmed(a[k])).length;
              return <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id, tab: "answers" })}><td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600 }}>{a.name}</td><td style={td}><PriorityBadge p={a.priority} /></td>
                <td style={{ ...td, color: isUnconfirmed(a.owner) ? C.mango700 : C.mushroom900 }}>{a.owner}</td><td style={td}>{a.inUse}</td><td style={td}>{flags ? <Badge label={`${flags} to confirm`} tone="pending" /> : <Muted style={{ fontSize: 12 }}>Nothing</Muted>}</td></Row>;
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
