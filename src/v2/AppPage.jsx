import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { PRIORITIES, REVIEW_STATUSES, LINK_CHECKS, CHECK_NAMES, STATUS, TODAY, fmtDate, addDays, isUnconfirmed, needsSelfCheck, canSelfCheck, incompleteFields, isOpen, fnum } from "./mock.js";
import { Btn, Card, H2, Label, Muted, Mono, Select, Input, Tabs, Banner, Table, Row, td, ReviewBadge, StatusBadge, Deadline, useUnsaved, AppId, AppMark, TeamChip, PriorityBadge, Signal, LINK_TONE, REVIEW_TONE } from "./ui.jsx";
import { todos, AnswersTab, CheckTab, HistoryTab, HolidayNote } from "./OwnerViews.jsx";
import { SeverityCell, Tag } from "./Lists.jsx";
import { SLA, addWorkingDays } from "./mock.js";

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
// The app's details read as four short groups rather than one 16-cell grid, so
// there is an order to read them in. The headings are the questions SecOps and
// the owner actually ask: what is it, where does it run, what does it touch.
const FactGroup = ({ title, children, last }) => (
  <div style={{ marginBottom: last ? 0 : 18 }}>
    <div style={{ fontFamily: FF, fontSize: 11, fontWeight: 700, color: C.kangkong700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 2 }}>{title}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", columnGap: 20 }}>{children}</div>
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
  const setTab = (t) => ctx.guard(() => { setTabRaw(norm(t)); setEditing(t === "answers"); window.scrollTo(0, 0); });
  const detail = ctx.canDetail(app), s = ctx.statusOf(app);
  const frozen = ctx.frozen(app);
  const canUpload = !frozen && (ctx.manages(app) || ctx.isSecops) && canSelfCheck(app);
  const tabs = [{ id: "overview", label: "App details", count: (ctx.canEdit(app) && incompleteFields(app).length) || null },
    ...(detail ? [{ id: "check", label: "Self-check and upload" }, { id: "history", label: "Activity" }] : [])];
  return (
    <>
      <Btn small onClick={() => ctx.go("register")}>Back</Btn>
      <Card style={{ margin: "12px 0 14px" }} pad={20}>
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
          <AppMark team={app.team} size={52} />
          <div style={{ flex: "1 1 320px", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 5 }}>
              <AppId id={app.id} /><TeamChip team={app.team} /><PriorityBadge p={app.priority} />
            </div>
            <h1 style={{ fontFamily: FF, fontSize: 26, fontWeight: 700, margin: 0, color: C.mushroom900, lineHeight: 1.2 }}>{app.name}</h1>
            {app.purpose && <div style={{ fontFamily: FF, fontSize: 14, color: C.mushroom700, marginTop: 5, maxWidth: 620, lineHeight: 1.5 }}>{app.purpose}</div>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
            <span style={{ fontFamily: FF, display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 700,
              color: STATUS[s.key].color, background: `${STATUS[s.key].color}1a`, borderRadius: DS.radius.full, padding: "5px 14px", whiteSpace: "nowrap" }}>
              <Dot color={STATUS[s.key].color} />{STATUS[s.key].label}
            </span>
            {detail && s.reason && <Muted style={{ fontSize: 12, textAlign: "right", maxWidth: 260 }}>{s.reason}</Muted>}
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${C.mushroom100}`, marginTop: 14, paddingTop: 10 }}>
          <Muted style={{ fontSize: 12 }}>
            Grove ID <Mono>{app.gid}</Mono> · permanent{app.formerIds?.length > 0 && ` · team ID was ${app.formerIds.join(", ")} before it moved teams`}
            {" · "}{app.createdBy && !(app.portedOn && app.createdBy === "system") ? `registered by ${app.createdBy} on ${fmtDate(app.createdOn)}` : `imported from the register sheet${app.portedOn ? " on " + fmtDate(app.portedOn) : ""}`}
            {app.updatedBy && ` · last changed by ${app.updatedBy} on ${fmtDate(app.updatedOn)}${app.updatedAt ? ", " + app.updatedAt : ""}`}
          </Muted>
        </div>
      </Card>
      {canUpload && tab !== "check" && <div style={{ marginBottom: 14 }}><Btn kind="primary" onClick={() => setTab("check")}>Upload a self-check for this app</Btn></div>}
      {frozen && <Banner tone="pending" title={`Frozen: team ${app.team} is disabled`}>This app is read-only. Nobody can edit its details, upload a self-check, change its findings or record a review until an Admin enables team {app.team} again. Nothing was deleted.</Banner>}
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
  const [adding, setAdding] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {exposed && detail && (
        <Banner tone="danger" title="URGENT: data is reachable right now without sign-in">
          Sprout's rule: exposed apps go behind sign-in or offline within 48 hours, by <b>{fmtDate(addDays(sc.uploadedOn, 2))}</b>{addDays(sc.uploadedOn, 2) < TODAY ? " (passed)" : ""}. SecOps was notified when the report was uploaded ({fmtDate(sc.uploadedOn)}).
          {sc.pd?.exposure && <> The exposed data is personal data, so the Legal &amp; Data Protection Office was notified too.</>}
        </Banner>
      )}
      {ctx.isSecops && !ctx.frozen(app) && <Decision ctx={ctx} app={app} last={lastDecision} />}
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
          <Muted style={{ fontSize: 12 }}>{editing ? "Editing. Nothing is saved until you click Save." : ctx.canEdit(app) && incompleteFields(app).length ? `${incompleteFields(app).length} detail${incompleteFields(app).length === 1 ? "" : "s"} still to confirm.` : ""}</Muted>
          {!editing && !ctx.frozen(app) && <Btn small onClick={() => setEditing(true)}>Edit details</Btn>}
        </div>
      )}
      {editing ? <div><AnswersTab ctx={ctx} app={app} onDone={() => setEditing(false)} /></div> : <>
      <Card>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
          <Signal label="Link check (SecOps)" value={app.linkCheck} tone={LINK_TONE[app.linkCheck] || "neutral"} />
          <Signal label="Review status" value={app.review} tone={REVIEW_TONE[app.review] || "neutral"} />
          <Signal label="Self-check" value={sc ? (VERDICT[sc.verdict] || [sc.verdict])[0] : "None yet"}
            tone={sc ? ({ exclude: "danger", secops_review: "accent", approve_with_fix_by: "pending", no_issues: "success" }[sc.verdict] || "neutral") : "neutral"}
            sub={sc ? shortDate(sc.runDate) : needsSelfCheck(app) ? "Required" : "Not required"} />
        </div>
        <FactGroup title="What it is">
          {/* The header band already carries the purpose; show the field only when it is missing, so the gap still prompts the owner to fill it in. */}
          {!app.purpose && <Fact label="What it does">Not stated</Fact>}
          <Fact label="Used by">{app.usedBy || "Not stated"}</Fact>
          <Fact label="Still in use">{app.inUse || "Not stated"}</Fact>
        </FactGroup>
        <FactGroup title="Where it runs">
          <Fact label="Where it runs">{app.runs || "Not stated"}</Fact>
          <Fact label="Link">{!app.link ? "None" : !detail && ctx.statusOf(app).key === "act" ? <Muted style={{ fontSize: 12 }}>Hidden while its data may be reachable without sign-in</Muted> : <Mono>{app.link}</Mono>}</Fact>
          <Fact label="Backend and sign-in">{app.backend || "Not stated"}</Fact>
        </FactGroup>
        <FactGroup title="What it touches" last={!(detail && app.secopsNotes)}>
          <Fact label="Data it touches">{app.data || "Not stated"}</Fact>
          <Fact label="Sends data to AI">{app.ai || "Not stated"}</Fact>
          <Fact label="Connects to">{app.connects || "None"}</Fact>
        </FactGroup>
        {detail && app.secopsNotes && (
          <FactGroup title="SecOps notes" last>
            <Fact label="Notes for the next self-check">{app.secopsNotes}</Fact>
          </FactGroup>
        )}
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
          <Muted>The self-check report and findings for this app are shown only to its owner and backup, their team lead, SecOps and Admins.</Muted></Card>
      ) : !sc ? (
        <Card><H2>No self-check yet</H2>
          <Muted>{needsSelfCheck(app) ? `${app.priority} apps need a security and privacy self-check. It takes about 45 minutes and changes nothing in the app.` : canSelfCheck(app) ? `A self-check is optional for ${app.priority} apps. The owner can run one any time.` : "This app doesn't need a self-check."}</Muted></Card>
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

      {detail && (sc || fs.length > 0 || ctx.isSecops) && (
        <div>
          <H2 right={ctx.isSecops && !ctx.frozen(app) && !adding && <Btn small onClick={() => setAdding(true)}>+ Add a finding</Btn>}>Findings <Muted style={{ fontSize: 12, fontWeight: 400 }}>{fs.length} finding{fs.length === 1 ? "" : "s"}</Muted></H2>
          {adding && <AddFinding ctx={ctx} app={app} onClose={() => setAdding(false)} />}
          <Table head={["ID", "Check", "Severity", "Result", "Finding", "Status", "Fix by"]} empty={fs.length ? null : sc ? "The latest self-check reported no findings." : "No findings."}>
            {fs.map(f => (
              <Row key={f.id} onClick={() => ctx.go("finding", { findingId: f.id })}>
                <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{fnum(f)}</td>
                <td style={{ ...td, verticalAlign: "top" }} title={CHECK_NAMES[f.check]}>{f.check}</td>
                <td style={{ ...td, verticalAlign: "top" }}><SeverityCell f={f} /></td>
                <td style={{ ...td, verticalAlign: "top", whiteSpace: "nowrap" }}>{RESULT[f.result]}</td>
                <td style={{ ...td, verticalAlign: "top" }}>{f.title} {f.dpo && <Tag>DPO</Tag>} {f.manual && <Tag>Added by SecOps</Tag>}</td>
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

      {/* The reason can describe the weak spot, so it is shown only to people who can see the app's findings (PRD §5.4, §6). */}
      {lastDecision && detail && (!ctx.isSecops || ctx.frozen(app)) && (
        <Card><H2>Latest SecOps decision</H2><ReviewBadge s={lastDecision.status} />
          <p style={{ fontSize: 13, margin: "8px 0 4px", lineHeight: 1.5 }}>{lastDecision.reason}</p><Muted style={{ fontSize: 12 }}>{lastDecision.by} · {fmtDate(lastDecision.date)} · {lastDecision.scRun ? `based on the self-check run ${fmtDate(lastDecision.scRun)}` : "no self-check on file at the time"}</Muted></Card>
      )}
    </div>
  );
}

// SecOps adds a finding by hand: something they found themselves, outside a self-check.
// Add a finding by hand, or (with `finding`) correct one you added.
export function AddFinding({ ctx, app, onClose, finding }) {
  const e = finding;
  const [v, setV] = useState(e ? { title: e.title, check: e.check, category: e.dpo ? "DPO" : "Security", result: e.result, impact: ["critical", "high", "medium", "low"].includes(e.reportImpact) && !e.dpo ? e.reportImpact : "medium",
    rule: e.rule === "none" ? "" : e.rule, evidence: e.evidence, fix: e.fix, deadline: e.deadline || "" }
    : { title: "", check: "C1", category: "Security", result: "fix_by", impact: "medium", rule: "", evidence: "", fix: "", deadline: "" });
  const set = (k) => (x) => setV(s => ({ ...s, [k]: x }));
  useUnsaved(ctx, !!e || !!(v.title.trim() || v.evidence.trim() || v.fix.trim() || v.rule.trim()));
  const dpo = v.category === "DPO", note = v.result === "note";
  const impact = dpo ? "critical" : note ? "none" : v.impact;
  const ref = impact in SLA ? addWorkingDays(TODAY, SLA[impact]) : "";
  const checks = Object.entries(CHECK_NAMES).map(([k, n]) => `${k} · ${n}`);
  const results = Object.values(RESULT), sevs = ["Critical", "High", "Medium", "Low"];
  const save = () => { const ok = e ? ctx.actions.updateFinding(e, { ...v, impact }) : ctx.actions.addFinding(app, { ...v, impact, deadline: note ? "" : v.deadline || ref }); if (ok) onClose(); };
  return (
    <Card style={{ borderColor: C.blueberry400, marginBottom: 12 }}>
      <div style={{ fontFamily: FF, fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{e ? "Edit this finding" : "Add a finding"}</div>
      <Muted style={{ fontSize: 12, display: "block", marginBottom: 12 }}>{e ? "SecOps added this finding by hand, so any SecOps person can correct it. The change is recorded. " : ""}For something SecOps found outside a self-check. It gets the next finding number, the owner sees it like any other finding, and later self-checks won't close or change it.</Muted>
      <Label>Finding</Label><Input value={v.title} onChange={set("title")} placeholder="What is wrong, in one line" />
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 10, marginTop: 10 }}>
        <div><Label>Check</Label><Select value={checks.find(c => c.startsWith(v.check + " "))} options={checks} onChange={x => set("check")(x.split(" ")[0])} /></div>
        <div><Label>Category</Label><Select value={v.category} options={["Security", "DPO"]} onChange={set("category")} /></div>
        <div><Label>Result</Label><Select value={RESULT[v.result]} options={results} onChange={x => set("result")(Object.keys(RESULT).find(k => RESULT[k] === x))} /></div>
        <div><Label>Severity</Label>{dpo || note ? <div style={{ fontSize: 13, padding: "8px 0" }}>{dpo ? "Critical (all DPO findings)" : "None (a note)"}</div>
          : <Select value={v.impact[0].toUpperCase() + v.impact.slice(1)} options={sevs} onChange={x => set("impact")(x.toLowerCase())} />}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
        <div><Label>Evidence</Label><Input value={v.evidence} onChange={set("evidence")} placeholder="Where and how you saw it" /></div>
        <div><Label>Suggested fix</Label><Input value={v.fix} onChange={set("fix")} placeholder="What the owner should do" /></div>
        <div><Label>Sprout rule (optional)</Label><Input value={v.rule} onChange={set("rule")} placeholder="The rule it breaks" /></div>
        {!note && <div><Label>Fix by</Label><Input type="date" value={v.deadline || ref} onChange={set("deadline")} /></div>}
      </div>
      {!note && <HolidayNote to={v.deadline || ref} />}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><Btn kind="primary" disabled={!v.title.trim()} onClick={save}>{e ? "Save" : "Add finding"}</Btn><Btn onClick={onClose}>Cancel</Btn></div>
    </Card>
  );
}

function Decision({ ctx, app, last }) {
  // Nothing here is saved until Save is clicked. Cancel puts every field back.
  const start = () => ({ priority: app.priority, linkCheck: app.linkCheck, review: app.review, secopsNotes: app.secopsNotes || "", reason: "" });
  const [d, setD] = useState(start);
  const set = (k) => (v) => setD(x => ({ ...x, [k]: v }));
  const fields = ["priority", "linkCheck", "secopsNotes"].filter(k => d[k] !== (app[k] || ""));
  const reviewChanged = d.review !== app.review;
  const dirty = fields.length > 0 || reviewChanged || !!d.reason;
  const needReason = reviewChanged && !d.reason.trim();
  useUnsaved(ctx, dirty);
  const save = () => {
    if (fields.length && !ctx.actions.updateApp(app.id, Object.fromEntries(fields.map(k => [k, d[k]])))) return;
    if (reviewChanged) ctx.actions.decide(app, d.review, d.reason.trim()); else ctx.say("Changes saved.");
    setD(x => ({ ...x, reason: "" }));
  };
  return (
    <Card style={{ borderColor: C.blueberry400 }}>
      <H2>SecOps review</H2>
      <Muted style={{ fontSize: 12, display: "block", margin: "-4px 0 12px" }}>Set these here, then review the app details, self-check and findings below.{last && <> Last decision: <b>{last.status}</b>, {last.reason} ({last.by}, {fmtDate(last.date)}{last.scRun ? `, based on the self-check run ${fmtDate(last.scRun)}` : ""}).</>}</Muted>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 10 }}>
        <div><Label>Priority</Label><Select value={d.priority} options={PRIORITIES} onChange={set("priority")} /></div>
        <div><Label>Link check</Label><Select value={d.linkCheck} options={LINK_CHECKS} onChange={set("linkCheck")} /></div>
        <div><Label>Review status</Label><Select value={d.review} options={REVIEW_STATUSES} onChange={set("review")} /></div>
      </div>
      <Label>Reason for the review status (the owner sees this)</Label><Input value={d.reason} onChange={set("reason")} placeholder="Needed when you change the review status" />
      <div style={{ marginTop: 14 }}><Label>Notes for the next self-check</Label>
        <Input value={d.secopsNotes} onChange={set("secopsNotes")} placeholder="What you want the check to confirm" /></div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14 }}>
        <Btn kind="primary" disabled={!dirty || needReason || (!fields.length && !reviewChanged)} onClick={save}>Save</Btn>
        <Btn disabled={!dirty} onClick={() => setD(start())}>Cancel</Btn>
        <Muted style={{ fontSize: 12 }}>{needReason ? "Add a reason to change the review status." : dirty ? "Not saved yet." : "No changes yet."}</Muted>
      </div>
    </Card>
  );
}
