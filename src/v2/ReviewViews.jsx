import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PRIORITIES, REVIEW_STATUSES, DPO_DECISIONS, CHECK_NAMES, TODAY, fmtDate, addDays, needsSelfCheck, isOpen, isOverdue } from "./mock.js";
import { Badge, Card, H1, H2, Label, Muted, Mono, Select, Chip, Banner, Table, Row, td, Stat, AppId, PriorityBadge, ReviewBadge, VerdictBadge, ResultBadge, ImpactText, StatusBadge, Deadline, DL } from "./ui.jsx";
import { PdMap } from "./OwnerViews.jsx";

const RANK = { exclude: 1, secops_review: 2, approve_with_fix_by: 3, no_issues: 4 };

// ── SecOps review queue (PRD §4.5) ────────────────────────────────────────────
export function ReviewQueue({ ctx }) {
  const withSc = ctx.apps.map(a => ({ a, sc: ctx.scFor(a.id) })).filter(x => x.sc);
  const rank = ({ a, sc }) => (sc.urgent ? 0 : RANK[sc.verdict] || 5) * 10 + PRIORITIES.indexOf(a.priority);
  const waiting = withSc.filter(x => ["Not started", "In review"].includes(x.a.review)).sort((x, y) => rank(x) - rank(y));
  const urgent = withSc.filter(x => x.sc.urgent && x.a.linkCheck === "Exposed");
  const decided = withSc.filter(x => !["Not started", "In review"].includes(x.a.review)).sort((x, y) => rank(x) - rank(y));
  const toVerify = ctx.findings.filter(f => ["Fixed – awaiting SecOps", "Not reproduced on re-run"].includes(f.status));
  const missing = ctx.apps.filter(a => ctx.selfCheckStatus(a) === "Missing");
  const QueueTable = ({ rows, empty }) => (
    <Table head={["ID", "App", "Priority", "Suggested verdict", "Blockers", "Can't tell", "Fix-by", "DPO", "Report", "Review status"]} empty={rows.length ? null : empty}>
      {rows.map(({ a, sc }) => (
        <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id })}>
          <td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600 }}>{a.name}<br /><Muted style={{ fontSize: 12, fontWeight: 400 }}>{a.owner} · {a.team}</Muted></td>
          <td style={td}><PriorityBadge p={a.priority} /></td><td style={td}><VerdictBadge sc={sc} /></td>
          {["blocker", "cant_tell", "fix_by", "dpo"].map(k => <td key={k} style={{ ...td, fontWeight: 600, color: sc.counts[k] ? (k === "blocker" ? C.tomato600 : C.mushroom900) : C.mushroom400 }}>{sc.counts[k] || 0}</td>)}
          <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDate(sc.uploadedOn)}</td><td style={td}><ReviewBadge s={a.review} /></td>
        </Row>
      ))}
    </Table>
  );
  return (
    <>
      <H1 sub="Reports waiting for a decision, most urgent first. The verdict shown is the self-check's suggestion; you decide.">Review queue</H1>
      {urgent.map(({ a, sc }) => (
        <Banner key={a.id} tone="danger" title={`URGENT · ${a.id} ${a.name}: data reachable without sign-in`}
          right={<button onClick={() => ctx.go("app", { appId: a.id })} style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, background: C.tomato500, color: C.white, border: "none", borderRadius: DS.radius.md, padding: "8px 14px", cursor: "pointer", whiteSpace: "nowrap" }}>Open</button>}>
          Reported {fmtDate(sc.uploadedOn)}. Behind sign-in or offline by {fmtDate(addDays(sc.uploadedOn, 2))}{addDays(sc.uploadedOn, 2) < TODAY ? " — passed" : ""}.
          {sc.pd?.exposure && <> Personal data of {sc.pd.exposure.approx_people} people; the DPO was notified. NPC 72-hour window ends {fmtDate(addDays(sc.uploadedOn, 3))}.</>}
        </Banner>
      ))}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <Stat label="Waiting for a decision" value={waiting.length} />
        <Stat label="Fixes to verify" value={toVerify.length} tone={toVerify.length ? "pending" : undefined} />
        <Stat label="Overdue findings" value={ctx.findings.filter(isOverdue).length} tone="danger" />
        <Stat label="Self-check missing" value={missing.length} tone={missing.length ? "pending" : undefined} sub="Critical and High, past due" />
      </div>
      <H2>Waiting for a decision</H2>
      <QueueTable rows={waiting} empty="Nothing is waiting." />
      <H2 style={{ marginTop: 28 }}>Fixes to verify</H2>
      <Table head={["ID", "Finding", "Result", "Status", "Fix by", "Latest note"]} empty={toVerify.length ? null : "No fixes are waiting for you."}>
        {toVerify.map(f => (
          <Row key={f.id} onClick={() => ctx.go("app", { appId: f.appId, tab: "findings" })}>
            <td style={td}><AppId id={f.appId} /></td><td style={{ ...td, fontWeight: 600 }}>{f.title}</td><td style={td}><ResultBadge r={f.result} /></td>
            <td style={td}><StatusBadge s={f.status} /></td><td style={td}><Deadline f={f} /></td><td style={{ ...td, color: C.mushroom700, fontSize: 12 }}>{f.notes.slice(-1)[0]?.text}</td>
          </Row>
        ))}
      </Table>
      <H2 style={{ marginTop: 28 }}>Self-check missing</H2>
      <Table head={["ID", "App", "Priority", "Owner", "Still in use?"]} empty={missing.length ? null : "Every Critical and High app has handed one in."}>
        {missing.map(a => <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id })}><td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600 }}>{a.name}</td><td style={td}><PriorityBadge p={a.priority} /></td><td style={td}>{a.owner}</td><td style={td}>{a.inUse}</td></Row>)}
      </Table>
      <H2 style={{ marginTop: 28 }}>Already decided</H2>
      <QueueTable rows={decided} empty="No decisions yet." />
    </>
  );
}

// ── All findings ──────────────────────────────────────────────────────────────
export function FindingsView({ ctx }) {
  const [filter, setFilter] = useState(ctx.isDpo ? "For the DPO" : "Open");
  const tests = { "Open": isOpen, "Overdue": isOverdue, "Blockers": f => f.result === "blocker", "Can't tell": f => f.result === "cant_tell", "For the DPO": f => f.dpo, "Closed": f => !isOpen(f) && f.result !== "note", "Notes": f => f.result === "note", "All": () => true };
  const all = ctx.findings.filter(f => ctx.canDetail(ctx.appById(f.appId)));
  const rows = all.filter(tests[filter]).sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  return (
    <>
      <H1 sub={ctx.isLead ? `Findings on ${ctx.me.team} apps. Click one to open it on its app.` : "Every finding from every self-check. Click one to open it on its app."}>Findings</H1>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        {Object.keys(tests).map(k => <Chip key={k} label={`${k} · ${all.filter(tests[k]).length}`} active={filter === k} onClick={() => setFilter(k)} />)}
      </div>
      <Table head={["ID", "Finding", "Check", "Result", "Impact", "Fix by", "Status", "Sprout rule"]} empty={rows.length ? null : "No findings match."}>
        {rows.map(f => (
          <Row key={f.id} onClick={() => ctx.go("app", { appId: f.appId, tab: "findings" })}>
            <td style={td}><AppId id={f.appId} /></td>
            <td style={{ ...td, fontWeight: 600, maxWidth: 320 }}>{f.title}</td>
            <td style={td} title={CHECK_NAMES[f.check]}><Mono>{f.check}</Mono></td>
            <td style={td}><ResultBadge r={f.result} /></td>
            <td style={td}>{f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : <ImpactText f={f} />}</td>
            <td style={td}><Deadline f={f} /></td>
            <td style={td}>{f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : <StatusBadge s={f.status} />}</td>
            <td style={{ ...td, fontSize: 12, color: C.mushroom700, maxWidth: 260 }}>{f.rule}</td>
          </Row>
        ))}
      </Table>
    </>
  );
}

// ── DPO view (PRD §4.6) ───────────────────────────────────────────────────────
export function DpoView({ ctx }) {
  const dpoF = ctx.findings.filter(f => f.dpo);
  const maps = ctx.apps.map(a => ({ a, sc: ctx.scFor(a.id) })).filter(x => x.sc && x.sc.pd && x.sc.pd.level !== "none");
  const exposed = maps.filter(x => x.sc.urgent && x.sc.pd.exposure);
  const abroad = maps.filter(x => [...(x.sc.pd.stores || []).map(s => s.region), ...(x.sc.pd.recipients || []).map(r => r.country)].some(r => r && !/philippines|not shown/i.test(r)));
  return (
    <>
      <H1 sub="Privacy and compliance items from the self-checks: [DPO] findings, and where each app's personal data goes.">DPO</H1>
      {exposed.map(({ a, sc }) => (
        <Banner key={a.id} tone="danger" title={`Possible breach · ${a.id} ${a.name}`}>
          <DL items={[["What was reachable", sc.pd.exposure.kinds], ["About how many people", sc.pd.exposure.approx_people], ["Since", fmtDate(sc.pd.exposure.since)],
            ["Logs that would show access", { yes: "Yes", no: "No", cant_tell: "Can't tell" }[sc.pd.exposure.access_logs]], ["Sprout's role", "Processor (client employee data): the client must be told"],
            ["Sprout knew on", `${fmtDate(sc.uploadedOn)} · 72-hour window ends ${fmtDate(addDays(sc.uploadedOn, 3))}`]]} />
        </Banner>
      ))}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <Stat label="[DPO] findings waiting" value={dpoF.filter(f => f.dpoDecision === "Pending").length} tone="pending" />
        <Stat label="Apps with sensitive data" value={maps.filter(x => x.sc.pd.level === "sensitive").length} />
        <Stat label="Data outside the Philippines" value={abroad.length} sub="cross-border transfer" />
        <Stat label="Not reviewed by Legal / DPO" value={maps.filter(x => x.sc.pd.dpo_reviewed !== "yes").length} />
      </div>
      <H2>[DPO] findings</H2>
      <Table head={["ID", "Finding", "Rule", "Result", "Owner's status", "Your decision"]} empty={dpoF.length ? null : "None."}>
        {dpoF.map(f => (
          <Row key={f.id}>
            <td style={td}><span style={{ cursor: "pointer" }} onClick={() => ctx.go("app", { appId: f.appId, tab: "findings" })}><AppId id={f.appId} /></span></td>
            <td style={{ ...td, fontWeight: 600, maxWidth: 300, cursor: "pointer" }} onClick={() => ctx.go("app", { appId: f.appId, tab: "findings" })}>{f.title}</td>
            <td style={{ ...td, fontSize: 12, color: C.mushroom700, maxWidth: 260 }}>{f.rule}</td>
            <td style={td}><ResultBadge r={f.result} /></td>
            <td style={td}>{f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : <StatusBadge s={f.status} />}</td>
            <td style={{ ...td, width: 170 }}>{ctx.isDpo ? <Select value={f.dpoDecision} options={DPO_DECISIONS} onChange={v => ctx.actions.setDpoDecision(f, v)} /> : <Badge label={f.dpoDecision} tone={f.dpoDecision === "Cleared" ? "success" : "neutral"} />}</td>
          </Row>
        ))}
      </Table>
      <H2 style={{ marginTop: 28 }} right={<Muted style={{ fontSize: 12 }}>Field names and categories only, never values</Muted>}>Personal data maps</H2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, alignItems: "start" }}>
        {maps.map(({ a, sc }) => (
          <Card key={a.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, cursor: "pointer" }} onClick={() => ctx.go("app", { appId: a.id, tab: "check" })}>
              <AppId id={a.id} /><span style={{ fontSize: 15, fontWeight: 600 }}>{a.name}</span>
            </div>
            <PdMap pd={sc.pd} />
          </Card>
        ))}
      </div>
    </>
  );
}

// ── Summary ───────────────────────────────────────────────────────────────────
export function Summary({ ctx: full }) {
  // Team leads see their own team only (PRD §5).
  const ctx = full.isLead ? { ...full, apps: full.apps.filter(a => a.team === full.me.team), findings: full.findings.filter(f => full.appById(f.appId).team === full.me.team) } : full;
  const need = ctx.apps.filter(needsSelfCheck);
  const got = need.filter(a => ctx.scFor(a.id));
  const teams = [...new Set(ctx.apps.map(a => a.team))];
  const statuses = REVIEW_STATUSES;
  const cell = (p, s) => ctx.apps.filter(a => a.priority === p && a.review === s).length;
  const openF = ctx.findings.filter(isOpen);
  return (
    <>
      <H1 sub={ctx.isLead ? `Where the revalidation stands today for ${ctx.me.team}.` : "Where the revalidation stands today."}>Summary</H1>
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <Stat label="Apps in the register" value={ctx.apps.length} />
        <Stat label="Self-checks received" value={`${got.length} of ${need.length}`} sub="Critical and High, in use" />
        <Stat label="Approved" value={ctx.apps.filter(a => a.review.startsWith("Approved")).length} tone="success" />
        <Stat label="Excluded" value={ctx.apps.filter(a => a.review.startsWith("Excluded")).length} tone="danger" />
        <Stat label="Open findings" value={openF.length} sub={`${ctx.findings.filter(isOverdue).length} overdue`} />
      </div>
      <H2>Apps by priority and review status</H2>
      <Table head={["Priority", ...statuses, "Total"]}>
        {PRIORITIES.map(p => (
          <Row key={p}><td style={td}><PriorityBadge p={p} /></td>
            {statuses.map(s => <td key={s} style={{ ...td, fontWeight: cell(p, s) ? 600 : 400, color: cell(p, s) ? C.mushroom900 : C.mushroom300 }}>{cell(p, s)}</td>)}
            <td style={{ ...td, fontWeight: 700 }}>{ctx.apps.filter(a => a.priority === p).length}</td></Row>
        ))}
      </Table>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 28, alignItems: "start" }}>
        <div>
          <H2>Self-checks received, by team</H2>
          <Card>
            {teams.map(t => {
              const n = need.filter(a => a.team === t), g = n.filter(a => ctx.scFor(a.id));
              return (
                <div key={t} style={{ display: "flex", alignItems: "center", gap: 12, padding: "7px 0" }}>
                  <span style={{ width: 48, fontSize: 13, fontWeight: 600 }}>{t}</span>
                  <div style={{ flex: 1, height: 10, background: C.mushroom100, borderRadius: DS.radius.full, overflow: "hidden" }}>
                    <div style={{ width: `${n.length ? (g.length / n.length) * 100 : 0}%`, height: "100%", background: C.kangkong500, borderRadius: DS.radius.full }} />
                  </div>
                  <span style={{ width: 70, fontSize: 13, color: C.mushroom700, textAlign: "right" }}>{n.length ? `${g.length} of ${n.length}` : "none due"}</span>
                </div>
              );
            })}
          </Card>
        </div>
        <div>
          <H2>Open findings, by result</H2>
          <Table head={["Result", "Open", "Overdue", "For the DPO"]}>
            {["blocker", "cant_tell", "fix_by"].map(r => {
              const fs = openF.filter(f => f.result === r);
              return <Row key={r}><td style={td}><ResultBadge r={r} /></td><td style={{ ...td, fontWeight: 600 }}>{fs.length}</td><td style={{ ...td, color: fs.some(isOverdue) ? C.tomato600 : C.mushroom400, fontWeight: 600 }}>{fs.filter(isOverdue).length}</td><td style={td}>{fs.filter(f => f.dpo).length}</td></Row>;
            })}
          </Table>
          <Label> </Label>
          <Muted style={{ fontSize: 12 }}>As of {fmtDate(TODAY)}.</Muted>
        </div>
      </div>
    </>
  );
}
