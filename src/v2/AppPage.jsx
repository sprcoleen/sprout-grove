import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PRIORITIES, REVIEW_STATUSES, LINK_CHECKS, CHECK_NAMES, STATUS, TODAY, fmtDate, addDays, isUnconfirmed, needsSelfCheck, incompleteFields, isOpen, fnum } from "./mock.js";
import { Btn, Card, H2, Label, Muted, Mono, Select, Input, Tabs, Banner, Table, Row, td, ReviewBadge, StatusBadge, Deadline } from "./ui.jsx";
import { todos, AnswersTab, CheckTab, HistoryTab } from "./OwnerViews.jsx";
import { SeverityCell, Tag } from "./Lists.jsx";

const SEV = ["critical", "high", "medium", "low", "none"];
const RESULT = { blocker: "Blocker", fix_by: "Fix-by", cant_tell: "Can't tell", note: "Note" };
const VERDICT = { exclude: ["Exclude", C.tomato500], secops_review: ["SecOps review needed", C.carrot500], approve_with_fix_by: ["Approve with fix-by date", C.mango500], no_issues: ["No issues found", C.kangkong500] };
const shortDate = (iso) => fmtDate(iso).replace(/ \d{4}$/, "");
const Dot = ({ color }) => <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: DS.radius.full, background: color, marginRight: 6 }} />;
const Fact = ({ label, children }) => (
  <div style={{ borderBottom: `1px solid ${C.mushroom200}`, padding: "8px 0 10px" }}>
    <div style={{ fontFamily: FF, fontSize: 11, fontWeight: 600, color: C.mushroom600, marginBottom: 2 }}>{label}</div>
    <div style={{ fontFamily: FF, fontSize: 14, color: C.mushroom900, lineHeight: 1.45, wordBreak: "break-word" }}>{children}</div>
  </div>
);
const Sub = ({ children }) => <div style={{ fontFamily: FF, fontSize: 13, fontWeight: 700, margin: "12px 0 4px" }}>{children}</div>;
const verdictLine = (sc) => { const c = sc.counts || {}; return [[c.blocker, "blocker"], [c.cant_tell, "can't tell"], [c.fix_by, "fix-by"]].filter(([n]) => n).map(([n, l]) => `${n} ${l}${l === "blocker" && n > 1 ? "s" : ""}`).join(", ") || "nothing to fix"; };

// One app, laid out as in Grove Lite: header, facts, owner, latest self-check, findings, check history.
export function AppPage({ ctx, nav }) {
  const app = ctx.appById(nav.appId);
  const norm = (t) => (!t || t === "findings" || t === "answers" ? "overview" : t);
  const [tab, setTabRaw] = useState(norm(nav.tab));
  const [editing, setEditing] = useState(nav.tab === "answers");
  if (!app) return <Muted>App not found.</Muted>;
  const setTab = (t) => { setTabRaw(norm(t)); setEditing(t === "answers"); window.scrollTo(0, 0); };
  const detail = ctx.canDetail(app), s = ctx.statusOf(app);
  const canUpload = (ctx.manages(app) || ctx.isSecops) && needsSelfCheck(app);
  const tabs = [{ id: "overview", label: "App details", count: (ctx.canEdit(app) && incompleteFields(app).length) || null },
    ...(detail ? [{ id: "check", label: "Self-check and upload" }, { id: "history", label: "Activity" }] : [])];
  return (
    <>
      <Btn small onClick={() => ctx.go("register")}>Back</Btn>
      <h1 style={{ fontFamily: FF, fontSize: 28, fontWeight: 700, margin: "12px 0 8px", color: C.mushroom900 }}>{app.id} {app.name}</h1>
      <Muted style={{ fontSize: 12, display: "block", margin: "-4px 0 8px" }}>Grove ID <Mono>{app.gid}</Mono> · permanent{app.formerIds?.length > 0 && ` · team ID was ${app.formerIds.join(", ")} before it moved teams`}</Muted>
      <div style={{ fontFamily: FF, fontSize: 14, display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, background: C.mushroom100, borderRadius: DS.radius.full, padding: "2px 10px" }}><Dot color={STATUS[s.key].color} />{STATUS[s.key].label}</span>
        {detail && s.reason && <span>· {s.reason}</span>}
      </div>
      {canUpload && tab !== "check" && <div style={{ marginBottom: 14 }}><Btn kind="primary" onClick={() => setTab("check")}>Upload a self-check for this app</Btn></div>}
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "overview" && <Overview ctx={ctx} app={app} setTab={setTab} editing={editing} setEditing={setEditing} />}
      {tab === "check" && detail && <CheckTab ctx={ctx} app={app} sc={ctx.scFor(app.id)} setTab={setTab} />}
      {tab === "history" && detail && <HistoryTab ctx={ctx} app={app} />}
    </>
  );
}

function Overview({ ctx, app, setTab, editing, setEditing }) {
  const detail = ctx.canDetail(app);
  const checks = ctx.allSc(app.id), sc = checks.slice(-1)[0] || null;
  const fs = ctx.fFor(app.id).slice().sort((a, b) => SEV.indexOf(a.impact) - SEV.indexOf(b.impact) || a.num - b.num);
  const exposed = !!sc?.urgent && fs.some(f => isOpen(f) && f.check === "C1" && f.result === "blocker");
  const list = ctx.manages(app) ? todos(ctx, app) : [];
  const lastDecision = ctx.reviews.filter(r => r.appId === app.id).slice(-1)[0];
  const noOwner = isUnconfirmed(app.owner);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {exposed && detail && (
        <Banner tone="danger" title="URGENT: data is reachable right now without sign-in">
          Sprout's rule: exposed apps go behind sign-in or offline within 48 hours, by <b>{fmtDate(addDays(sc.uploadedOn, 2))}</b>{addDays(sc.uploadedOn, 2) < TODAY ? " (passed)" : ""}. SecOps was notified when the report was uploaded ({fmtDate(sc.uploadedOn)}).
          {sc.pd?.exposure && <> The exposed data is personal data, so the Legal &amp; Data Protection Office was notified too.</>}
        </Banner>
      )}
      {list.length > 0 && (
        <Card>
          <H2>{ctx.isMine(app) ? "Needed from you" : "Needed from the owner"}</H2>
          {list.map((t, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none" }}>
              <span style={{ width: 8, height: 8, borderRadius: DS.radius.full, background: t.tone === "danger" ? C.tomato500 : t.tone === "pending" ? C.mango500 : C.mushroom400 }} />
              <span style={{ fontSize: 13, flex: 1 }}>{t.text}</span>
              {!["overview", "findings"].includes(t.tab) && <Btn small onClick={() => setTab(t.tab)}>Open</Btn>}
            </div>
          ))}
        </Card>
      )}

      {(
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: -4 }}>
          <Muted style={{ fontSize: 12 }}>{editing ? "Changes save as you make them." : ctx.canEdit(app) && incompleteFields(app).length ? `${incompleteFields(app).length} detail${incompleteFields(app).length === 1 ? "" : "s"} still to confirm.` : ""}</Muted>
          <Btn small kind={editing ? "primary" : "secondary"} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit details"}</Btn>
        </div>
      )}
      {editing ? <div><AnswersTab ctx={ctx} app={app} /></div> : <>
      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", columnGap: 20 }}>
          <Fact label="Team">{app.team}</Fact><Fact label="Priority">{app.priority}</Fact><Fact label="Still in use">{app.inUse || "Not stated"}</Fact><Fact label="Used by">{app.usedBy || "Not stated"}</Fact>
          <Fact label="Where it runs">{app.runs || "Not stated"}</Fact>
          <Fact label="Link">{!app.link ? "None" : !detail && ctx.statusOf(app).key === "act" ? <Muted style={{ fontSize: 12 }}>Hidden while its data may be reachable without sign-in</Muted> : <Mono>{app.link}</Mono>}</Fact>
          <Fact label="Backend and sign-in">{app.backend || "Not stated"}</Fact><Fact label="Data it touches">{app.data || "Not stated"}</Fact>
          <Fact label="Sends data to AI">{app.ai || "Not stated"}</Fact><Fact label="Connects to">{app.connects || "None"}</Fact>
          <Fact label="Link check (SecOps)">{app.linkCheck}</Fact><Fact label="Review status">{app.review}</Fact>
          {app.purpose && <Fact label="What it does">{app.purpose}</Fact>}
          {detail && app.secopsNotes && <Fact label="Notes">{app.secopsNotes}</Fact>}
        </div>
      </Card>

      <Card>
        <H2>Owner and backup</H2>
        <div style={{ fontSize: 14 }}>{noOwner ? "Not stated" : app.owner}{app.ownerEmail && <Muted> · {app.ownerEmail}</Muted>}
          {noOwner && <Muted style={{ fontSize: 12 }}> · no owner yet: the first person to upload a check becomes the owner once SecOps confirms</Muted>}</div>
        <div style={{ fontSize: 14, marginTop: 4 }}>Backup: {app.backup || "none named"}</div>
      </Card>
      </>}

      {!detail ? (
        <Card><H2>{sc ? `Self-check received, ${shortDate(sc.runDate)}` : "No self-check yet"}</H2>
          <Muted>The self-check report and findings for this app are shown only to its owner and backup, their team lead, SecOps and the DPO{ctx.isAdmin ? ", not to Admins" : ""}.</Muted></Card>
      ) : !sc ? (
        <Card><H2>No self-check yet</H2>
          <Muted>{needsSelfCheck(app) ? `${app.priority} apps need a security and privacy self-check. It takes about 45 minutes and changes nothing in the app.` : "This app doesn't need a self-check."}</Muted></Card>
      ) : (
        <Card>
          <H2>Latest self-check, {shortDate(sc.runDate)} <Muted style={{ fontSize: 12, fontWeight: 400 }}>({checks.length > 1 ? "re-check" : "initial"})</Muted></H2>
          <div style={{ fontSize: 14, lineHeight: 1.6 }}>
            <Dot color={(VERDICT[sc.verdict] || [])[1] || C.mushroom400} /><b>{(VERDICT[sc.verdict] || [sc.verdict])[0]}</b>
            {sc.urgent && <b style={{ color: C.tomato600 }}> · URGENT: data reachable without sign-in</b>} · {verdictLine(sc)} · run by {sc.runBy}
          </div>
          <Sub>In plain words</Sub>
          <div style={{ fontSize: 14, lineHeight: 1.6 }}>{sc.summary || "—"}</div>
          {exposed && <Muted style={{ fontSize: 12 }}>Hidden from everyone else while this app's data may be reachable without sign-in.</Muted>}
          <Sub>What happens next</Sub>
          <div style={{ fontSize: 14, lineHeight: 1.6, maxWidth: 560 }}>
            {sc.urgent && <b>SecOps has been alerted and will contact the owner today. </b>}SecOps will review this check and contact you about what to fix and by when. You don't need to do anything else until then.
          </div>
          <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>This is the self-check's suggested result, not approval. <span onClick={() => setTab("check")} style={{ color: C.kangkong600, fontWeight: 600, cursor: "pointer" }}>See the check results and personal data map →</span></Muted>
        </Card>
      )}

      {detail && sc && (
        <div>
          <H2>Findings <Muted style={{ fontSize: 12, fontWeight: 400 }}>{fs.length} finding{fs.length === 1 ? "" : "s"}</Muted></H2>
          <Table head={["ID", "Check", "Severity", "Result", "Finding", "Status", "Fix by"]} empty={fs.length ? null : "The latest self-check reported no findings."}>
            {fs.map(f => (
              <Row key={f.id} onClick={() => ctx.go("finding", { findingId: f.id })}>
                <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{fnum(f)}</td>
                <td style={{ ...td, verticalAlign: "top" }} title={CHECK_NAMES[f.check]}>{f.check}</td>
                <td style={{ ...td, verticalAlign: "top" }}><SeverityCell f={f} /></td>
                <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{RESULT[f.result]}</td>
                <td style={{ ...td, verticalAlign: "top" }}>{f.title} {f.dpo && <Tag>[DPO]</Tag>}</td>
                <td style={{ ...td, verticalAlign: "top" }}>{f.status === "Open" ? "Open" : f.status === "Not reproduced on re-run" ? <span>Waiting for SecOps<br /><Muted style={{ fontSize: 11 }}>Not in latest check</Muted></span> : <StatusBadge s={f.status} />}</td>
                <td style={{ ...td, verticalAlign: "top" }}>{f.result === "note" ? <Muted style={{ fontSize: 12 }}>—</Muted> : <Deadline f={f} />}</td>
              </Row>
            ))}
          </Table>
        </div>
      )}

      {detail && checks.length > 0 && (
        <div>
          <H2>Check history</H2>
          {checks.slice().reverse().map((c, i) => (
            <div key={c.id} style={{ fontFamily: FF, fontSize: 14, padding: "5px 6px", display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
              <span style={{ width: 50 }}>{shortDate(c.runDate)}</span><span><Dot color={(VERDICT[c.verdict] || [])[1] || C.mushroom400} />{(VERDICT[c.verdict] || [c.verdict])[0]}</span>
              <span>· {i === checks.length - 1 ? "initial" : "re-check"} ·</span><Mono>{c.file}</Mono>
            </div>
          ))}
        </div>
      )}

      {lastDecision && (
        <Card><H2>Latest SecOps decision</H2><ReviewBadge s={lastDecision.status} />
          <p style={{ fontSize: 13, margin: "8px 0 4px", lineHeight: 1.5 }}>{lastDecision.reason}</p><Muted style={{ fontSize: 12 }}>{lastDecision.by} · {fmtDate(lastDecision.date)}</Muted></Card>
      )}
      {ctx.isSecops && <Decision ctx={ctx} app={app} />}
    </div>
  );
}

function Decision({ ctx, app }) {
  const [status, setStatus] = useState(app.review); const [reason, setReason] = useState("");
  return (
    <Card style={{ borderColor: C.blueberry400 }}>
      <H2>SecOps decision</H2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 10 }}>
        <div><Label>Priority</Label><Select value={app.priority} options={PRIORITIES} onChange={v => ctx.actions.updateApp(app.id, { priority: v }, `Priority set to ${v}`)} /></div>
        <div><Label>Link check</Label><Select value={app.linkCheck} options={LINK_CHECKS} onChange={v => ctx.actions.updateApp(app.id, { linkCheck: v }, `Link check set to ${v}`)} /></div>
        <div><Label>Review status</Label><Select value={status} options={REVIEW_STATUSES} onChange={setStatus} /></div>
      </div>
      <Label>Reason (the owner sees this)</Label><Input value={reason} onChange={setReason} placeholder="e.g. Link check and repo confirmed" />
      <div style={{ marginTop: 10 }}><Btn kind="primary" disabled={status === app.review || !reason.trim()} onClick={() => { ctx.actions.decide(app, status, reason); setReason(""); }}>Record decision</Btn></div>
      <div style={{ marginTop: 14 }}><Label>Notes for the next self-check</Label>
        <Input value={app.secopsNotes} onChange={v => ctx.actions.updateApp(app.id, { secopsNotes: v }, "SecOps notes changed")} placeholder="What you want the check to confirm" /></div>
    </Card>
  );
}
