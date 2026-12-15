import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PRIORITIES, STATUS, CHECK_NAMES, SLA_LABEL, fmtDate, isOpen, isOverdue, fnum, fcat, CATEGORIES } from "./mock.js";
import { Badge, Btn, Card, H1, Muted, Mono, Select, Input, Table, Row, td, StatusBadge, Deadline, AppStatus, DL, H2, TeamChip, PriorityBadge } from "./ui.jsx";
import { FindingCard, ChangeLog } from "./OwnerViews.jsx";
import { AddFinding } from "./AppPage.jsx";

// The two register-wide lists, laid out as in Grove Lite: a filter card, a count, then one table.
const SEV = ["critical", "high", "medium", "low", "none"];
const SEV_LABEL = { critical: "Critical", high: "High", medium: "Medium", low: "Low", none: "Note" };
const RESULT = { blocker: "Blocker", fix_by: "Fix-by", cant_tell: "Can't tell", note: "Note" };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const shortDate = (iso) => iso ? fmtDate(iso).replace(/ \d{4}$/, "") : "—";

const Filter = ({ label, width, children }) => (
  <div style={{ width }}><div style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, color: C.mushroom700, marginBottom: 4 }}>{label}</div>{children}</div>
);
const Tick = ({ label, on, set }) => (
  <label style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", paddingBottom: 8 }}>
    <input type="checkbox" checked={on} onChange={e => set(e.target.checked)} style={{ accentColor: C.kangkong500 }} />{label}
  </label>
);
const FilterCard = ({ children }) => <Card style={{ marginBottom: 12 }}><div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>{children}</div></Card>;
export const Tag = ({ children }) => <span style={{ fontFamily: FF, fontSize: 10, fontWeight: 600, color: C.mushroom700, border: `1px solid ${C.mushroom300}`, borderRadius: DS.radius.sm, padding: "0 5px", whiteSpace: "nowrap" }}>{children}</span>;
const uniq = (xs) => [...new Set(xs)].sort();

function exportCsv(name, head, rows) {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob([[head, ...rows].map(r => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
const ExportBtn = ({ onClick }) => <Btn onClick={onClick}>↓ Export list</Btn>;

export const SeverityCell = ({ f }) => f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : (
  <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 3 }}>
    <Badge label={SEV_LABEL[f.impact]} tone={{ critical: "danger", high: "warn", medium: "pending" }[f.impact] || "neutral"} />
    {f.ifConfirmed && <Tag>to confirm</Tag>}
  </span>
);

// ── Apps ──────────────────────────────────────────────────────────────────────
export function Register({ ctx }) {
  const init = { team: "All teams", owner: "All owners", prio: "All", status: "All", q: "" };
  const [v, setV] = useState(init);
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x }));
  const order = ["act", "answer", "passed", "none", "na"];
  const all = ctx.apps.map(a => ({ a, s: ctx.statusOf(a), sc: ctx.scFor(a.id), open: ctx.fFor(a.id).filter(isOpen).length, detail: ctx.canDetail(a) }));
  const rows = all.filter(({ a, s }) => (v.team === "All teams" || a.team === v.team) && (v.owner === "All owners" || a.owner === v.owner) && (v.prio === "All" || a.priority === v.prio) &&
    (v.status === "All" || STATUS[s.key].label === v.status) && (!v.q || `${a.id} ${a.gid} ${a.name} ${(a.formerIds || []).join(" ")}`.toLowerCase().includes(v.q.toLowerCase())))
    .sort((x, y) => order.indexOf(x.s.key) - order.indexOf(y.s.key) || PRIORITIES.indexOf(x.a.priority) - PRIORITIES.indexOf(y.a.priority) || x.a.id.localeCompare(y.a.id));
  const doExport = () => exportCsv("grove-apps.csv", ["Grove ID", "Team ID", "App", "Team", "Owner", "Priority", "Status", "Last check", "Open findings"],
    rows.map(({ a, s, sc, open, detail }) => [a.gid, a.id, a.name, a.team, a.owner, a.priority, STATUS[s.key].label, sc ? sc.runDate : "", detail ? open : ""]));
  return (
    <>
      <H1 sub="Every team-built app on the register. Open one to see its checks and upload a new one."
        right={<span style={{ display: "inline-flex", gap: 8 }}><ExportBtn onClick={doExport} /><Btn kind="primary" onClick={() => ctx.go("newapp")}>+ Register an app</Btn></span>}>Apps</H1>
      <FilterCard>
        <Filter label="Team" width={130}><Select value={v.team} onChange={set("team")} options={["All teams", ...uniq(ctx.apps.map(a => a.team))]} /></Filter>
        <Filter label="Owner" width={220}><Select value={v.owner} onChange={set("owner")} options={["All owners", ...uniq(ctx.apps.map(a => a.owner))]} /></Filter>
        <Filter label="Priority" width={150}><Select value={v.prio} onChange={set("prio")} options={["All", ...PRIORITIES]} /></Filter>
        <Filter label="Status" width={170}><Select value={v.status} onChange={set("status")} options={["All", ...order.map(k => STATUS[k].label)]} /></Filter>
        <Filter label="Search" width={170}><Input value={v.q} onChange={set("q")} placeholder="ID, Grove ID or name" /></Filter>
        <Btn onClick={() => setV(init)}>Clear</Btn>
      </FilterCard>
      <Muted style={{ display: "block", marginBottom: 8 }}>{rows.length} app{rows.length === 1 ? "" : "s"}</Muted>
      <Table head={["ID", "App", "Team", "Owner", "Priority", "Status", "Last check", "Open"]} empty={rows.length ? null : "No apps match."}>
        {rows.map(({ a, s, sc, open, detail }) => (
          <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id })}>
            <td style={{ ...td, whiteSpace: "nowrap", verticalAlign: "top", borderLeft: `3px solid ${STATUS[s.key].color}` }}><div style={{ fontWeight: 700 }}>{a.id}</div><Muted style={{ fontSize: 11 }}>{a.gid}</Muted></td>
            <td style={{ ...td, verticalAlign: "top" }}>{a.name}</td>
            <td style={{ ...td, verticalAlign: "top" }}><TeamChip team={a.team} />{ctx.frozen(a) && <div style={{ marginTop: 3 }}><Badge label="Frozen" tone="neutral" /></div>}</td>
            <td style={{ ...td, verticalAlign: "top" }}>{a.owner || "Not stated"}</td>
            <td style={{ ...td, verticalAlign: "top" }}><PriorityBadge p={a.priority} /></td>
            <td style={{ ...td, verticalAlign: "top" }}><AppStatus s={s} reason={detail} /></td>
            <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{sc ? shortDate(sc.runDate) : <Muted style={{ fontSize: 12 }}>—</Muted>}</td>
            <td style={{ ...td, verticalAlign: "top", textAlign: "right", fontWeight: open && detail ? 600 : 400 }} title={detail ? "" : "Findings are shown only to the owner, backup, team lead, SecOps and Admins"}>{detail ? open : <Muted style={{ fontSize: 12 }}>—</Muted>}</td>
          </Row>
        ))}
      </Table>
    </>
  );
}

// ── Findings ──────────────────────────────────────────────────────────────────
export function FindingsView({ ctx }) {
  const init = { team: "All teams", app: "All apps", owner: "All owners", sev: "All", status: "Open", result: "All", review: "All", q: "", overdue: false, cat: "All" };
  const [v, setV] = useState(init);
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x }));
  const all = ctx.findings.map(f => ({ f, a: ctx.appById(f.appId) })).filter(x => x.a && ctx.canDetail(x.a));
  const statusOk = (f) => v.status === "All" || (v.status === "Open" ? isOpen(f) : v.status === "Closed" ? !isOpen(f) : f.status === v.status);
  const rows = all.filter(({ f, a }) => (v.team === "All teams" || a.team === v.team) && (v.app === "All apps" || a.id === v.app) && (v.owner === "All owners" || a.owner === v.owner) &&
    (v.sev === "All" || SEV_LABEL[f.impact] === v.sev) && statusOk(f) && (v.result === "All" || RESULT[f.result] === v.result) &&
    (v.review === "All" || (v.review === "Awaiting SecOps" ? isOpen(f) && !f.confirmed : f.confirmed)) && (!v.overdue || isOverdue(f)) && (v.cat === "All" || fcat(f) === v.cat) &&
    (!v.q || f.title.toLowerCase().includes(v.q.toLowerCase())))
    .sort((x, y) => SEV.indexOf(x.f.impact) - SEV.indexOf(y.f.impact) || x.f.num - y.f.num);
  const doExport = () => exportCsv("grove-findings.csv", ["ID", "App ID", "App", "Check", "Severity", "Result", "Finding", "Category", "Status", "Fix by", "Fix-by confirmed"],
    rows.map(({ f, a }) => [fnum(f), a.id, a.name, f.check, SEV_LABEL[f.impact], RESULT[f.result], f.title, fcat(f), f.status, f.deadline || "", f.confirmed ? "yes" : "no"]));
  const scope = ctx.isSecops ? "Problems found by self-checks, across every app." : ctx.isLead && ctx.me.teams.length ? `Problems found by self-checks on ${ctx.me.teams.join(", ")} apps.` : "Problems found by self-checks on your apps.";
  return (
    <>
      <H1 sub={scope} right={<ExportBtn onClick={doExport} />}>Findings</H1>
      <FilterCard>
        <Filter label="Team" width={120}><Select value={v.team} onChange={set("team")} options={["All teams", ...uniq(all.map(x => x.a.team))]} /></Filter>
        <Filter label="App" width={120}><Select value={v.app} onChange={set("app")} options={["All apps", ...uniq(all.map(x => x.a.id))]} /></Filter>
        <Filter label="Owner" width={170}><Select value={v.owner} onChange={set("owner")} options={["All owners", ...uniq(all.map(x => x.a.owner))]} /></Filter>
        <Filter label="Category" width={105}><Select value={v.cat} onChange={set("cat")} options={["All", ...CATEGORIES]} /></Filter>
        <Filter label="Severity" width={105}><Select value={v.sev} onChange={set("sev")} options={["All", ...SEV.map(s => SEV_LABEL[s])]} /></Filter>
        <Filter label="Status" width={190}><Select value={v.status} onChange={set("status")} options={["All", "Open", "Fixing", "Fixed – awaiting SecOps", "Not reproduced on re-run", "Verified", "Risk accepted", "Closed"]} /></Filter>
        <Filter label="Result" width={110}><Select value={v.result} onChange={set("result")} options={["All", ...Object.values(RESULT)]} /></Filter>
        <Filter label="SecOps review" width={160}><Select value={v.review} onChange={set("review")} options={["All", "Awaiting SecOps", "Fix-by confirmed"]} /></Filter>
        <Filter label="Search" width={170}><Input value={v.q} onChange={set("q")} placeholder="Words in the finding" /></Filter>
        <Tick label="Overdue" on={v.overdue} set={set("overdue")} />
        <Btn onClick={() => setV(init)}>Clear</Btn>
      </FilterCard>
      <Muted style={{ display: "block", marginBottom: 8 }}>{rows.length} finding{rows.length === 1 ? "" : "s"}</Muted>
      <Table head={["ID", "App", "Check", "Severity", "Result", "Finding", "Status", "Fix by"]} empty={rows.length ? null : "No findings match."}>
        {rows.map(({ f, a }) => (
          <Row key={f.id} onClick={() => ctx.go("finding", { findingId: f.id })}>
            <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{fnum(f)}</td>
            <td style={{ ...td, verticalAlign: "top", maxWidth: 170 }}><div style={{ fontWeight: 700 }}>{a.id}</div><Muted style={{ fontSize: 12 }}>{a.name}</Muted></td>
            <td style={{ ...td, verticalAlign: "top" }} title={CHECK_NAMES[f.check]}>{f.check}</td>
            <td style={{ ...td, verticalAlign: "top" }}><SeverityCell f={f} /></td>
            <td style={{ ...td, verticalAlign: "top" }}>{RESULT[f.result]}</td>
            <td style={{ ...td, verticalAlign: "top" }}>{f.title} {f.dpo && <Tag>DPO</Tag>} {f.manual && <Tag>Added by SecOps</Tag>}</td>
            <td style={{ ...td, verticalAlign: "top" }}>{f.status === "Open" ? "Open" : <StatusBadge s={f.status} />}</td>
            <td style={{ ...td, verticalAlign: "top" }}>{f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : <Deadline f={f} />}</td>
          </Row>
        ))}
      </Table>
    </>
  );
}

// ── One finding ───────────────────────────────────────────────────────────────
export function FindingPage({ ctx, nav }) {
  const f = ctx.findings.find(x => x.id === nav.findingId);
  const app = f && ctx.appById(f.appId);
  const [editing, setEditing] = useState(false);
  if (!f || !app || !ctx.canDetail(app)) return <><H1>Finding</H1><Muted>This finding isn't available to you. Findings are shown only to the app's owner, backup, team lead, SecOps and Admins.</Muted></>;
  const sc = (id) => ctx.allSc(app.id).find(s => s.id === id);
  const first = sc(f.firstSeen), last = sc(f.lastSeen), latest = ctx.scFor(app.id);
  const canEditF = ctx.isSecops && f.manual && !ctx.frozen(app);
  const fixBy = !f.deadline ? "No fix-by date" : !isOpen(f) ? fmtDate(f.deadline) : f.confirmed ? `${fmtDate(f.deadline)}, confirmed by SecOps${isOverdue(f) ? " · overdue" : ""}` : "Set when SecOps confirms";
  return (
    <>
      <span onClick={() => ctx.go("findings")} style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, color: C.mushroom600, cursor: "pointer" }}>← Findings</span>
      <H1 sub={[fnum(f), f.result !== "note" && cap(f.impact) + (f.ifConfirmed ? " (to confirm)" : ""), RESULT[f.result], f.status].filter(Boolean).join(" · ")}>{f.title}</H1>
      {canEditF && !editing && <div style={{ marginBottom: 10 }}><Btn small onClick={() => setEditing(true)}>Edit this finding</Btn> <Muted style={{ fontSize: 12 }}>SecOps added it by hand, so SecOps can correct it.</Muted></div>}
      {editing && <AddFinding ctx={ctx} app={app} finding={f} onClose={() => setEditing(false)} />}
      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px" }}>
          <DL items={[
            ["App", <span onClick={() => ctx.go("app", { appId: app.id, tab: "findings" })} style={{ cursor: "pointer", fontWeight: 600, color: C.kangkong600 }}>{app.id} {app.name}</span>],
            ["Owner", app.owner || "Not stated"], ["Check", [f.check, CHECK_NAMES[f.check]].filter(Boolean).join(" · ")],
            ["Impact", f.result === "note" ? "Note only" : `${cap(f.impact)}${f.ifConfirmed ? ", if confirmed" : ""}`], ["Status", <StatusBadge s={f.status} />],
          ]} />
          <DL items={[
            ["First found", f.manual ? `${fmtDate(f.addedOn)} · added by SecOps (${f.addedBy})` : first ? fmtDate(first.runDate) : "—"],
            ["Last seen in a check", f.manual ? "Not from a self-check" : last ? `${fmtDate(last.runDate)}${latest && last.id !== latest.id ? " · not in the latest check" : ""}` : "—"],
            ["Fix by", fixBy],
            f.deadline && !f.manual && ["Fix-by from report date (reference)", `${fmtDate(f.deadline)} · ${SLA_LABEL[f.impact]}`],
            !f.manual && ["Report file", <Mono>{last ? last.file : "—"}</Mono>],
          ].filter(Boolean)} />
        </div>
      </Card>
      <FindingCard ctx={ctx} f={f} page />
      <Card style={{ marginTop: 14 }}>
        <H2>Record <Muted style={{ fontSize: 12, fontWeight: 400 }}>filled in by Grove, can't be edited</Muted></H2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px", marginBottom: 12 }}>
          <DL items={[["Created by", f.createdBy ? `${f.createdBy}${f.manual ? " (added by hand)" : " (uploaded the report)"}` : "—"], ["Created on", f.createdOn ? `${fmtDate(f.createdOn)}${f.createdAt ? ", " + f.createdAt : ""}` : "—"]]} />
          <DL items={[["Last changed by", f.updatedBy || "—"], ["Last changed on", f.updatedOn ? `${fmtDate(f.updatedOn)}${f.updatedAt ? ", " + f.updatedAt : ""}` : "—"]]} />
        </div>
        <ChangeLog rows={ctx.activity.filter(a => a.findingId === f.id).slice().reverse()} />
      </Card>
    </>
  );
}
