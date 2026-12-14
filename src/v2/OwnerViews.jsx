import React, { useState } from "react";
import { DS, C, FF, MONO } from "./tokens.js";
import { FIELDS, PRIORITIES, REVIEW_STATUSES, LINK_CHECKS, OWNER_STATUSES, SECOPS_STATUSES, DPO_DECISIONS, CHECK_NAMES, CYCLE, SLA_LABEL, SAMPLES, TODAY,
  fmtDate, addDays, isUnconfirmed, needsSelfCheck, incompleteFields, isOpen, validateUpload, ingest, fnum } from "./mock.js";
import { Badge, Btn, Card, H1, H2, Label, Muted, Mono, Select, Input, Chip, Tabs, Banner, Table, Row, td, AppId, PriorityBadge, ReviewBadge, VerdictBadge, SelfCheckCell,
  ResultBadge, ImpactText, StatusBadge, Deadline, DL, AppStatus } from "./ui.jsx";

import ProcessFlow from "./ProcessFlow.jsx";

const plural =(n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const byDeadline = (a, b) => (isOpen(b) - isOpen(a)) || (a.deadline || "9999").localeCompare(b.deadline || "9999");

// What the owner still has to do on an app (PRD §4.1, §4.4).
export function todos(ctx, app) {
  const out = [];
  const sc = ctx.scFor(app.id);
  const open = ctx.fFor(app.id).filter(isOpen).sort(byDeadline);
  if (sc?.urgent && app.review.startsWith("Excluded")) out.push({ text: "Contact SecOps today: data is reachable without sign-in", tab: "overview", tone: "danger" });
  const inc = incompleteFields(app);
  if (inc.length) out.push({ text: `Answer ${plural(inc.length, "question")} still marked “not confirmed” or “not stated”`, tab: "answers", tone: "pending" });
  if (needsSelfCheck(app) && !sc) out.push({ text: `Run the self-check and upload the report (was due ${fmtDate(CYCLE.updateBy)})`, tab: "check", tone: "danger" });
  const dated = open.filter(f => f.confirmed), waiting = open.filter(f => !f.confirmed);
  if (dated.length) out.push({ text: `Fix ${plural(dated.length, "finding")}; next due ${fmtDate(dated[0].deadline)}`, tab: "findings", tone: "pending" });
  if (waiting.length) out.push({ text: `${plural(waiting.length, "finding")} waiting for SecOps to confirm what to fix and by when. Nothing to do until then.`, tab: "findings", tone: "neutral" });
  if (needsSelfCheck(app) && !app.backup) out.push({ text: "Name a backup person", tab: "answers", tone: "neutral" });
  return out;
}

// ── My apps ───────────────────────────────────────────────────────────────────
export function MyApps({ ctx }) {
  const mine = ctx.apps.filter(ctx.manages);
  const lead = ctx.isLead;
  const orphans = mine.filter(a => isUnconfirmed(a.owner) || a.inUse === "Not mine");
  return (
    <>
      <H1 sub={lead ? `Every app in ${ctx.me.team}. As team lead you can open, edit and upload for any of them, and change who owns each one.` : "Apps where you're the owner or the backup, and what each one needs from you."}
        right={<Btn kind="primary" onClick={() => ctx.go("newapp")}>+ Register an app</Btn>}>{lead ? "My team's apps" : "My apps"}</H1>
      {lead && orphans.length > 0 && (
        <Banner tone="danger" title={`${plural(orphans.length, "app")} in your team ${orphans.length === 1 ? "needs" : "need"} an owner`}>
          {orphans.map(a => <div key={a.id}><b>{a.id} {a.name}</b>: {a.inUse === "Not mine" ? `${a.owner} says it isn't theirs.` : "no owner stated."} <span onClick={() => ctx.go("app", { appId: a.id, tab: "answers" })} style={{ color: C.kangkong600, fontWeight: 600, cursor: "pointer" }}>Name the owner →</span></div>)}
        </Banner>
      )}
      <Banner tone="pending" title={`Revalidation is under way: ${fmtDate(CYCLE.reviewFrom)} to ${fmtDate(CYCLE.reviewTo)}`}>
        Register answers and self-check reports were due {fmtDate(CYCLE.updateBy)}. On {fmtDate(CYCLE.publish)}, apps that pass become the approved list; apps found vulnerable are excluded until fixed.
      </Banner>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {mine.map(app => {
          const list = todos(ctx, app);
          return (
            <Card key={app.id} onClick={() => ctx.go("app", { appId: app.id })}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <AppId id={app.id} /><span style={{ fontSize: 16, fontWeight: 600 }}>{app.name}</span><PriorityBadge p={app.priority} />
                  </div>
                  <Muted style={{ display: "block", marginTop: 4 }}>{[app.purpose, lead && `Owner: ${app.owner}`].filter(Boolean).join(" · ")}</Muted>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  <ReviewBadge s={app.review} />
                  <AppStatus s={ctx.statusOf(app)} reason />
                </div>
              </div>
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.mushroom100}` }}>
                {list.length === 0 ? <Muted style={{ color: C.kangkong600, fontWeight: 500 }}>Nothing needed right now.</Muted> : (
                  <>
                    <Label>{ctx.isMine(app) ? "Needed from you" : `Needed from ${isUnconfirmed(app.owner) ? "the owner" : app.owner}`}</Label>
                    {list.map((t, i) => (
                      <div key={i} onClick={e => { e.stopPropagation(); ctx.go("app", { appId: app.id, tab: t.tab }); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", fontSize: 13, cursor: "pointer" }}>
                        <span style={{ width: 8, height: 8, borderRadius: DS.radius.full, flexShrink: 0, background: t.tone === "danger" ? C.tomato500 : t.tone === "pending" ? C.mango500 : C.mushroom400 }} />
                        <span style={{ color: C.mushroom900 }}>{t.text}</span>
                        <span style={{ color: C.kangkong600, fontWeight: 600, marginLeft: "auto" }}>Open →</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </Card>
          );
        })}
        {mine.length === 0 && <Card><Muted>No apps list you as owner or backup. If you own one, find it in the Register or add it.</Muted></Card>}
      </div>
    </>
  );
}

// ── Register ──────────────────────────────────────────────────────────────────
export function Register({ ctx }) {
  const [q, setQ] = useState(""); const [prio, setPrio] = useState("All"); const [team, setTeam] = useState("All teams");
  const teams = ["All teams", ...new Set(ctx.apps.map(a => a.team))];
  const rows = ctx.apps.filter(a => (prio === "All" || a.priority === prio) && (team === "All teams" || a.team === team) &&
    (!q || `${a.id} ${a.name} ${a.owner}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <H1 sub="Every team-built app at Sprout: one row per app. Anyone can look; owners keep their own rows current." right={<Btn kind="primary" onClick={() => ctx.go("newapp")}>+ Register an app</Btn>}>Register</H1>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}>
        <Input value={q} onChange={setQ} placeholder="Search by ID, app or owner" style={{ width: 260 }} />
        <Select value={team} onChange={setTeam} options={teams} style={{ width: 140 }} />
        {["All", ...PRIORITIES].map(p => <Chip key={p} label={p} active={prio === p} onClick={() => setPrio(p)} />)}
        <Muted style={{ marginLeft: "auto" }}>{plural(rows.length, "app")}</Muted>
      </div>
      <Table head={["ID", "App", "Team", "Owner", "Priority", "Still in use?", "Status", "Review status"]} empty={rows.length ? null : "No apps match."}>
        {rows.map(a => (
          <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id })}>
            <td style={td}><AppId id={a.id} /></td>
            <td style={{ ...td, fontWeight: 600 }}>{a.name}</td>
            <td style={td}>{a.team}</td>
            <td style={{ ...td, color: isUnconfirmed(a.owner) ? C.mango700 : C.mushroom900 }}>{a.owner}</td>
            <td style={td}><PriorityBadge p={a.priority} /></td>
            <td style={{ ...td, color: isUnconfirmed(a.inUse) ? C.mango700 : C.mushroom900 }}>{a.inUse}</td>
            <td style={td}><AppStatus s={ctx.statusOf(a)} reason={ctx.canDetail(a)} /></td>
            <td style={td}><ReviewBadge s={a.review} /></td>
          </Row>
        ))}
      </Table>
    </>
  );
}

// ── App page ──────────────────────────────────────────────────────────────────
export function AppPage({ ctx, nav }) {
  const app = ctx.appById(nav.appId);
  const [tab, setTab] = useState(nav.tab || "overview");
  if (!app) return <Muted>App not found.</Muted>;
  const detail = ctx.canDetail(app);
  const sc = ctx.scFor(app.id);
  const fs = ctx.fFor(app.id);
  const tabs = [{ id: "overview", label: "Overview" }, { id: "answers", label: "Register answers", count: incompleteFields(app).length || null },
    ...(detail ? [{ id: "check", label: "Self-check" }, { id: "findings", label: "Findings", count: fs.filter(isOpen).length || null }, { id: "history", label: "History" }] : [])];
  return (
    <>
      <button onClick={() => ctx.go(ctx.home)} style={{ fontFamily: FF, background: "none", border: "none", color: C.kangkong600, fontSize: 13, fontWeight: 600, cursor: "pointer", padding: 0, marginBottom: 10 }}>← Back</button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 16 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <AppId id={app.id} /><h1 style={{ fontFamily: FF, fontSize: 24, fontWeight: 700, margin: 0 }}>{app.name}</h1>
          </div>
          <Muted style={{ display: "block", marginTop: 6 }}>{[app.purpose, app.team, `Owner: ${app.owner}`, app.backup && `Backup: ${app.backup}`].filter(Boolean).join(" · ")}</Muted>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <AppStatus s={ctx.statusOf(app)} /><PriorityBadge p={app.priority} /><ReviewBadge s={app.review} />
        </div>
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "overview" && <OverviewTab ctx={ctx} app={app} sc={sc} setTab={setTab} />}
      {tab === "answers" && <AnswersTab ctx={ctx} app={app} />}
      {tab === "check" && detail && <CheckTab ctx={ctx} app={app} sc={sc} setTab={setTab} />}
      {tab === "findings" && detail && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {fs.length === 0 && <Card><Muted>{sc ? "The latest self-check reported no findings." : "No self-check has been uploaded yet, so there are no findings."}</Muted></Card>}
          {[...fs].sort(byDeadline).map(f => <FindingCard key={f.id} ctx={ctx} f={f} />)}
        </div>
      )}
      {tab === "history" && detail && <HistoryTab ctx={ctx} app={app} />}
    </>
  );
}

function OverviewTab({ ctx, app, sc, setTab }) {
  const detail = ctx.canDetail(app);
  const list = todos(ctx, app);
  const exposed = sc?.urgent && detail;
  const pdExposed = exposed && sc.pd?.exposure;
  const [status, setStatus] = useState(app.review); const [reason, setReason] = useState("");
  return (
    <>
      {exposed && (
        <Banner tone="danger" title="URGENT: data is reachable right now without sign-in">
          Sprout's rule: exposed apps go behind sign-in or offline within 48 hours — by <b>{fmtDate(addDays(sc.uploadedOn, 2))}</b>{addDays(sc.uploadedOn, 2) < TODAY && app.linkCheck === "Exposed" ? " (passed)" : ""}. SecOps was notified when the report was uploaded ({fmtDate(sc.uploadedOn)}).
          {pdExposed && <> The exposed data is personal data, so the Legal &amp; Data Protection Office was notified too. If it is a breach, the National Privacy Commission must be told within 72 hours of Sprout knowing.</>}
          <div style={{ marginTop: 6 }}>Urgent contact: <b>secops@sprout.ph</b>{pdExposed && <> · Privacy: <b>Legal &amp; Data Protection Office</b></>}</div>
        </Banner>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gap: 16, alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {ctx.manages(app) && (
            <Card>
              <H2>{ctx.isMine(app) ? "Needed from you" : "Needed from the owner"}</H2>
              {list.length === 0 ? <Muted style={{ color: C.kangkong600 }}>Nothing right now.</Muted> : list.map((t, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none" }}>
                  <span style={{ width: 8, height: 8, borderRadius: DS.radius.full, background: t.tone === "danger" ? C.tomato500 : t.tone === "pending" ? C.mango500 : C.mushroom400 }} />
                  <span style={{ fontSize: 13, flex: 1 }}>{t.text}</span>
                  {t.tab !== "overview" && <Btn small onClick={() => setTab(t.tab)}>Open</Btn>}
                </div>
              ))}
            </Card>
          )}
          {detail && sc && (
            <Card>
              <H2 right={<VerdictBadge sc={sc} />}>In plain words</H2>
              <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 14px", color: C.mushroom800 }}>{sc.summary}</p>
              <Label>What to do next</Label>
              <ol style={{ margin: "4px 0 0", paddingLeft: 20, fontSize: 13, lineHeight: 1.7 }}>{sc.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              <div style={{ marginTop: 14, fontSize: 12, color: C.mushroom600, background: C.mushroom50, borderRadius: DS.radius.md, padding: "8px 12px" }}>
                <b>What happens next: </b>{sc.urgent ? "SecOps has been alerted and will contact the owner today." : "SecOps will review this check and contact the owner about what to fix and by when."} Fix-by dates count once SecOps confirms them.
                This is the self-check's suggested result ({fmtDate(sc.runDate)}), not approval. SecOps decides; the DPO decides privacy items.
              </div>
            </Card>
          )}
          {detail && !sc && needsSelfCheck(app) && (
            <Card><H2>No self-check yet</H2><Muted>{app.priority} apps need a security and privacy self-check. It takes about 30–45 minutes and changes nothing in the app.</Muted>
              <div style={{ marginTop: 12 }}><Btn kind="primary" onClick={() => setTab("check")}>Start the self-check</Btn></div></Card>
          )}
          {!detail && <Card><H2>Security detail is restricted</H2><Muted>The self-check report and findings for this app are visible to its owner and backup, their team lead, SecOps and the DPO only{ctx.isAdmin ? " — not to Admins" : ""}. You can see whether a report was received and the app's review status.</Muted></Card>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <H2>At a glance</H2>
            <DL items={[["Review status", <ReviewBadge s={app.review} />], ["Self-check", <SelfCheckCell status={ctx.selfCheckStatus(app)} sc={detail ? sc : null} />],
              ["Link check", app.linkCheck], ["Used by", app.usedBy || "—"], ["Where it runs", app.runs || "—"], ["Data it touches", app.data || "—"], ["Sends data to AI?", app.ai || "—"],
              app.link && ["Link", <Mono>{app.link}</Mono>]]} />
          </Card>
          {ctx.isSecops && (
            <Card style={{ borderColor: C.blueberry400 }}>
              <H2>SecOps decision</H2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div><Label>Priority</Label><Select value={app.priority} options={PRIORITIES} onChange={v => ctx.actions.updateApp(app.id, { priority: v }, `Priority set to ${v}`)} /></div>
                <div><Label>Link check</Label><Select value={app.linkCheck} options={LINK_CHECKS} onChange={v => ctx.actions.updateApp(app.id, { linkCheck: v }, `Link check set to ${v}`)} /></div>
              </div>
              <Label>Review status</Label><Select value={status} options={REVIEW_STATUSES} onChange={setStatus} />
              <div style={{ marginTop: 8 }}><Label>Reason (the owner sees this)</Label><Input value={reason} onChange={setReason} placeholder="e.g. Link check and repo confirmed" /></div>
              <div style={{ marginTop: 10 }}><Btn kind="primary" disabled={status === app.review || !reason.trim()} onClick={() => { ctx.actions.decide(app, status, reason); setReason(""); }}>Record decision</Btn></div>
              <div style={{ marginTop: 14 }}><Label>Notes for the next self-check</Label>
                <Input value={app.secopsNotes} onChange={v => ctx.actions.updateApp(app.id, { secopsNotes: v }, "SecOps notes changed")} placeholder="What you want the check to confirm" /></div>
            </Card>
          )}
          {ctx.reviews.filter(r => r.appId === app.id).slice(-1).map((r, i) => (
            <Card key={i}><H2>Latest decision</H2><ReviewBadge s={r.status} />
              <p style={{ fontSize: 13, margin: "8px 0 4px", lineHeight: 1.5 }}>{r.reason}</p><Muted style={{ fontSize: 12 }}>{r.by} · {fmtDate(r.date)}</Muted></Card>
          ))}
        </div>
      </div>
    </>
  );
}

function AnswersTab({ ctx, app }) {
  const can = ctx.canEdit(app);
  const inc = incompleteFields(app).map(f => f.key);
  const short = app.priority === "Standard" || app.priority === "Retire / confirm";
  const set = (key, label) => (v) => ctx.actions.updateApp(app.id, { [key]: v }, `${label} changed to “${v}”`);
  return (
    <>
      {inc.length > 0 && can && <Banner tone="pending" title={`${plural(inc.length, "answer")} still to confirm`}>The highlighted answers came from the lists we collected and say “not confirmed” or “not stated”. Replace each with the real answer. “I don't know” is fine: ask your team lead or SecOps.</Banner>}
      {short && <Banner tone="info">This is a <b>{app.priority}</b> app. Only <b>Owner</b> and <b>Still in use?</b> are needed; the rest is optional.</Banner>}
      {!can && <Banner tone="info">Only the owner, the backup, their team lead and SecOps can change these answers.</Banner>}
      {can && ctx.isLead && !ctx.isMine(app) && <Banner tone="info">You're editing this as <b>team lead for {app.team}</b>. To hand the app to someone else, change <b>Owner</b> below.</Banner>}
      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px 24px" }}>
          <div><Label>Owner</Label><Input value={app.owner} disabled={!can} onChange={set("owner", "Owner")} />
            <Muted style={{ fontSize: 12 }}>Who owns the app now. Replace “Not stated” or a wrong name.</Muted></div>
          <div><Label>Backup</Label><Input value={app.backup} disabled={!can} onChange={set("backup", "Backup")} placeholder="Who can run or switch it off if the owner is away" />
            <Muted style={{ fontSize: 12 }}>Needed for Critical and High apps.</Muted></div>
          {FIELDS.map(f => (
            <div key={f.key}>
              <Label>{f.label}</Label>
              {f.text ? <Input value={app[f.key]} disabled={!can} onChange={set(f.key, f.label)} /> : <Select value={app[f.key]} options={f.options} warn={inc.includes(f.key)} disabled={!can} onChange={set(f.key, f.label)} />}
              <Muted style={{ fontSize: 12 }}>{f.hint}</Muted>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.mushroom100}`, display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div><Label>ID</Label><AppId id={app.id} /></div>
          <div><Label>Priority</Label><PriorityBadge p={app.priority} /></div>
          <div><Label>Link check</Label><Muted>{app.linkCheck}</Muted></div>
          <div><Label>Review status</Label><ReviewBadge s={app.review} /></div>
          <Muted style={{ fontSize: 12, alignSelf: "flex-end", marginLeft: "auto" }}>These four are kept by Technology Operations. Changes save as you make them.</Muted>
        </div>
      </Card>
    </>
  );
}

const Step = ({ n, title, children, done }) => (
  <div style={{ flex: 1, minWidth: 0, background: C.mushroom50, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.md, padding: 14 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
      <span style={{ width: 22, height: 22, borderRadius: DS.radius.full, background: done ? C.kangkong500 : C.mushroom300, color: C.white, fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
    </div>
    <div style={{ fontSize: 13, color: C.mushroom700, lineHeight: 1.55 }}>{children}</div>
  </div>
);

function CheckTab({ ctx, app, sc, setTab }) {
  const [msg, setMsg] = useState(null); const [over, setOver] = useState(false); const [copied, setCopied] = useState(false); const [pending, setPending] = useState(null);
  const canUpload = ctx.manages(app) || ctx.isSecops;
  const sample = SAMPLES[app.id];
  const earlier = ctx.allSc(app.id).slice(0, -1);
  const prompt = `Run the Sprout App Security Self-Check in the attached file on this app.\nApp ID: ${app.id}\nRegister row: App = ${app.name} · Priority = ${app.priority} · Team = ${app.team} · Owner = ${app.owner} · Still in use? = ${app.inUse} · Used by = ${app.usedBy} · Where it runs = ${app.runs} · Link = ${app.link || "none"} · Backend and sign-in = ${app.backend} · Data it touches = ${app.data} · Sends data to AI? = ${app.ai} · Connects to = ${app.connects || "none"}\nAgent notes: ${app.secopsNotes || "none"}`;
  const take = (fileName, text, report) => {
    const res = report ? { ok: true, report } : validateUpload(fileName, text, app, ctx.checkFile.version);
    if (!res.ok) { ctx.actions.logRejected(app, fileName, res.error.split(". ")[0]); return setMsg({ tone: "danger", title: "Not accepted", text: res.error, file: fileName }); }
    setMsg(null); setPending({ fileName, report: res.report, warn: res.warn });
  };
  const save = () => {
    if (ctx.actions.upload(app, pending.fileName, pending.report)) setMsg({ tone: "success", title: "Self-check saved", text: `${pending.fileName} is saved and the results are below. SecOps can see it now and will contact you about what to fix and by when.` });
    setPending(null);
  };
  const onFile = async (file) => file && take(file.name, await file.text());

  if (!needsSelfCheck(app)) return <Card><H2>No self-check needed</H2><Muted>Self-checks are for Critical and High apps that are still in use. This app is <b>{app.priority}</b>{app.inUse ? `, “${app.inUse}”` : ""}. If that's wrong, tell SecOps.</Muted></Card>;
  return (
    <>
      {canUpload && (
        <Card style={{ marginBottom: 16 }}>
          <H2 right={<Muted style={{ fontSize: 12 }}>About 30–45 minutes · nothing in your app gets changed · “I don't know” is a fine answer</Muted>}>{sc ? "Run it again" : "Run the self-check"}</H2>
          <div style={{ display: "flex", gap: 12 }}>
            <Step n={1} title="Get the check" done={!!sc}>
              Download the check file and copy the prompt. The prompt already has this app's ID and register answers.
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <Btn small onClick={() => ctx.say(`In the real app this downloads ${ctx.checkFile.file} (version ${ctx.checkFile.version}).`)}>Download check v{ctx.checkFile.version}</Btn>
                <Btn small onClick={() => { navigator.clipboard?.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "Copied" : "Copy prompt"}</Btn>
              </div>
            </Step>
            <Step n={2} title="Run it in Claude" done={!!sc}>
              Open the Claude desktop app → <b>Code</b> tab → open your app's folder. Attach the check file, paste the prompt, press Enter. Use your <b>Sprout</b> Claude account, not a personal one.
            </Step>
            <Step n={3} title="Upload the report" done={!!sc}>
              <label onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}
                style={{ display: "block", textAlign: "center", padding: "14px 10px", border: `2px dashed ${over ? C.kangkong500 : C.mushroom300}`, background: over ? C.kangkong50 : C.white, borderRadius: DS.radius.md, cursor: "pointer" }}>
                <input type="file" accept=".md" style={{ display: "none" }} onChange={e => { onFile(e.target.files[0]); e.target.value = ""; }} />
                <b style={{ color: C.kangkong600 }}>Drag the report here</b> or click to choose. You'll see what it changes before anything is saved.<br />
                <Mono style={{ fontSize: 11, color: C.mushroom500 }}>SECURITY-CHECK_{app.id}_…md</Mono>
              </label>
            </Step>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
            <Muted style={{ fontSize: 12 }}>Prototype:</Muted>
            {sample && !ctx.allSc(app.id).some(s => s.id === sample.file) && <Btn small kind="ghost" onClick={() => take(sample.file, null, sample.report)}>Upload a sample report</Btn>}
            <Btn small kind="ghost" onClick={() => take("security check final.md", "", null)}>Try a badly named file</Btn>
            <Btn small kind="ghost" onClick={() => take(`SECURITY-CHECK_TC-034_BiologsUploader_${TODAY}.md`, "```json\n{\"app_id\":\"TC-034\"}\n```", null)}>Try another app's report</Btn>
          </div>
          {pending && <UploadPreview ctx={ctx} app={app} pending={pending} onSave={save} onCancel={() => setPending(null)} />}
          {msg && <div style={{ marginTop: 12 }}><Banner tone={msg.tone} title={msg.title}>{msg.text}</Banner></div>}
        </Card>
      )}
      {!sc && !canUpload && <Card><Muted>No report has been uploaded for this app yet.</Muted></Card>}
      {sc && (
        <>
          <Card style={{ marginBottom: 16 }}>
            <H2 right={<VerdictBadge sc={sc} size="md" />}>Latest self-check</H2>
            <DL items={[["Suggested verdict", `${sc.counts.blocker || 0} Blockers · ${sc.counts.cant_tell || 0} Can't tell · ${sc.counts.fix_by || 0} Fix-by · ${sc.counts.dpo || 0} for the DPO`],
              ["Run by", `${sc.runBy} on ${fmtDate(sc.runDate)}, check version ${sc.version}`],
              ["How it was run", { code_and_commands: "Claude Code with the code folder", chat_files: "Chat with attached files", chat_link_only: "Chat, link only" }[sc.mode] || sc.mode],
              ["What was checked", `Code: ${sc.checked.code ? "yes" : "no"} · Git history: ${(sc.checked.git_history || "—").replace(/_/g, " ")} · Live link: ${sc.checked.live_link || "—"}`],
              ["File", <Mono>{sc.file}</Mono>]]} />
            <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
              <Btn small onClick={() => setTab("findings")}>See the findings</Btn>
              <Btn small onClick={() => ctx.say("In the real app this opens the report file through a signed link.")}>Open the full report</Btn>
            </div>
          </Card>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
            <div>
              <H2>Check results</H2>
              <Table head={["Check", "", "Result"]}>
                {Object.entries(sc.checks).map(([k, v]) => <Row key={k}><td style={{ ...td, width: 40 }}><Mono>{k}</Mono></td><td style={td}>{CHECK_NAMES[k]}</td><td style={td}><ResultBadge r={v} /></td></Row>)}
              </Table>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {sc.mismatches.length > 0 && <Card><H2>Register answers vs what the app shows</H2>
                {sc.mismatches.map((m, i) => <div key={i} style={{ padding: "8px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none", fontSize: 13, lineHeight: 1.5 }}>
                  <b>{m.field}</b><br /><Muted>Register says:</Muted> {m.owner_said}<br /><Muted>The check found:</Muted> {m.found}</div>)}
                {ctx.canEdit(app) && <div style={{ marginTop: 8 }}><Btn small onClick={() => setTab("answers")}>Update the register answers</Btn></div>}</Card>}
              {sc.cantTell.length > 0 && <Card><H2>Couldn't be checked</H2>{sc.cantTell.map((c, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}><Mono>{c.check}</Mono> · Missing: {c.missing_fact}</div>)}</Card>}
              {sc.notesAnswers.length > 0 && <Card><H2>Answers to SecOps notes</H2>{sc.notesAnswers.map((n, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}><Muted>{n.note}</Muted><div style={{ marginTop: 4 }}>{n.answer}</div></div>)}</Card>}
              <Card><H2>Personal data map</H2><PdMap pd={sc.pd} /></Card>
              {earlier.length > 0 && <Card><H2>Earlier reports</H2>{earlier.map(s => <div key={s.id} style={{ fontSize: 12, padding: "4px 0" }}><Mono>{s.file}</Mono></div>)}</Card>}
            </div>
          </div>
        </>
      )}
    </>
  );
}

export function PdMap({ pd }) {
  if (!pd || pd.level === "none") return <Muted>None. The app touches no personal data.</Muted>;
  const acct = (a) => <Badge label={`${a} account`} tone={a === "personal" ? "danger" : a === "unknown" ? "pending" : "neutral"} />;
  return (
    <DL items={[
      ["Whose data", <span><Badge label={pd.level === "sensitive" ? "Sensitive personal data" : "Personal data"} tone={pd.level === "sensitive" ? "danger" : "pending"} /> {(pd.whose || []).join(", ").replace(/_/g, " ")} · {pd.approx_people}</span>],
      ["Kinds of data", (pd.categories || []).join(", ")],
      ["Stored in", (pd.stores || []).map((s, i) => <div key={i} style={{ marginBottom: 4 }}>{s.where} {acct(s.account)} <Muted style={{ fontSize: 12 }}>{s.region}</Muted><br /><Mono style={{ fontSize: 11 }}>{s.fields.join(", ")}</Mono></div>)],
      ["Sent to", (pd.recipients || []).length ? pd.recipients.map((s, i) => <div key={i} style={{ marginBottom: 4 }}>{s.service} {acct(s.account)} <Muted style={{ fontSize: 12 }}>{s.country}</Muted><br /><Mono style={{ fontSize: 11 }}>{s.fields.join(", ")}</Mono></div>) : "No outside service"],
      ["Output", (pd.outputs || []).join("; ") || "—"],
      ["Deleted when", pd.deletion || "—"],
      ["Requests from people", { in_app: "In the app", by_hand: "Only by editing the data store by hand", no: "No", cant_tell: "Can't tell" }[pd.subject_requests] || "—"],
      ["Legal / DPO reviewed?", { yes: "Yes", no: "No", dont_know: "Owner doesn't know" }[pd.dpo_reviewed] || "—"],
      pd.client_data_purpose && ["Client data used for", pd.client_data_purpose],
    ]} />
  );
}

function ConfirmFixBy({ ctx, f }) {
  const [d, setD] = useState(f.deadline || TODAY);
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 10 }}>
      <div style={{ width: 170 }}><Label>{f.confirmed ? "Fix-by (confirmed)" : "Fix-by (SLA reference)"}</Label><Input type="date" value={d} onChange={setD} /></div>
      <Btn small kind={f.confirmed ? "secondary" : "primary"} disabled={!d || (f.confirmed && d === f.deadline)} onClick={() => ctx.actions.confirmFixBy(f, d)}>{f.confirmed ? "Change date" : "Confirm fix-by"}</Btn>
    </div>
  );
}

// What an upload will change, shown before anything is saved (as in Grove Lite).
function UploadPreview({ ctx, app, pending, onSave, onCancel }) {
  const out = ingest(pending.report, pending.fileName, ctx.findings, ctx.me.name);
  const before = ctx.fFor(app.id), after = out.findings.filter(f => f.appId === app.id);
  const added = after.filter(f => !before.some(b => b.id === f.id));
  const kept = after.filter(f => f.lastSeen === pending.fileName && before.some(b => b.id === f.id));
  const gone = after.filter(f => f.status === "Not reproduced on re-run" && before.find(b => b.id === f.id)?.status !== "Not reproduced on re-run");
  const List = ({ title, rows, tone }) => rows.length > 0 && (
    <div style={{ marginTop: 10 }}><Label>{title}</Label>{rows.map(f => <div key={f.id} style={{ fontSize: 13, padding: "3px 0", display: "flex", gap: 8, alignItems: "center" }}><ResultBadge r={f.result} /><span style={{ color: tone }}>{f.title}</span></div>)}</div>
  );
  return (
    <div style={{ marginTop: 12, border: `1px solid ${C.blueberry400}`, background: C.blueberry100, borderRadius: DS.radius.lg, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Nothing is saved yet. This is what the report will change:</div><VerdictBadge sc={out.sc} />
      </div>
      <div style={{ fontSize: 13, marginTop: 6 }}><Mono>{pending.fileName}</Mono> · run {fmtDate(out.sc.runDate)} by {out.sc.runBy}{before.length ? " · re-check" : " · first check for this app"}</div>
      <div style={{ fontSize: 13, marginTop: 8 }}><b>{added.length}</b> new · <b>{kept.length}</b> still there · <b>{gone.length}</b> no longer reported (SecOps confirms those are fixed)</div>
      <List title="New findings" rows={added} tone={C.mushroom900} />
      <List title="Still there (keep their dates and notes)" rows={kept} tone={C.mushroom700} />
      <List title="No longer reported" rows={gone} tone={C.mushroom500} />
      {pending.warn && <div style={{ fontSize: 12, color: C.mango700, marginTop: 8 }}>{pending.warn}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><Btn kind="primary" onClick={onSave}>Save this self-check</Btn><Btn onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}

export function FindingCard({ ctx, f, showApp }) {
  const [note, setNote] = useState("");
  const app = ctx.appById(f.appId);
  const can = ctx.canEdit(app);
  const options = ctx.isSecops ? SECOPS_STATUSES : OWNER_STATUSES;
  const closed = !isOpen(f);
  return (
    <Card style={{ opacity: closed && f.result !== "note" ? 0.8 : 1, borderLeft: `4px solid ${{ blocker: C.tomato500, fix_by: C.mango500, cant_tell: C.ubas400, note: C.mushroom300 }[f.result]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
            {showApp && <span onClick={() => ctx.go("app", { appId: app.id, tab: "findings" })} style={{ cursor: "pointer" }}><AppId id={app.id} /></span>}
            <Mono>{fnum(f)}</Mono><ResultBadge r={f.result} />{f.dpo && <Badge label="DPO" tone="info" />}<Mono style={{ color: C.mushroom500 }}>{f.check} · {CHECK_NAMES[f.check]}</Mono>
          </div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{f.title}</div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {f.result !== "note" && <><Label>Fix by</Label><Deadline f={f} /></>}
        </div>
      </div>
      <div style={{ margin: "12px 0" }}>
        <DL items={[f.result !== "note" && ["Impact", <span><ImpactText f={f} /> <Muted style={{ fontSize: 12 }}>· fix within: {SLA_LABEL[f.impact]}</Muted></span>],
          ["Evidence", <span style={{ fontFamily: MONO, fontSize: 12 }}>{f.evidence}</span>], ["Fix", f.fix], ["Sprout rule", f.rule]]} />
      </div>
      {f.check === "C2" && f.result === "blocker" && <Banner tone="pending">Order matters: <b>1)</b> create a new key and revoke the old one, <b>2)</b> then remove it from the code. Deleting it from the code alone isn't enough.</Banner>}
      {f.result !== "note" && (
        <div style={{ borderTop: `1px solid ${C.mushroom100}`, paddingTop: 12 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ width: 230 }}><Label>Status</Label>
              {can && (ctx.isSecops || OWNER_STATUSES.includes(f.status)) ? <Select value={f.status} options={options} onChange={v => ctx.actions.setFindingStatus(f, v)} /> : <StatusBadge s={f.status} />}</div>
            {f.dpo && <div style={{ width: 180 }}><Label>DPO decision</Label>
              {ctx.isDpo ? <Select value={f.dpoDecision} options={DPO_DECISIONS} onChange={v => ctx.actions.setDpoDecision(f, v)} /> : <Badge label={f.dpoDecision} tone={f.dpoDecision === "Cleared" ? "success" : f.dpoDecision === "Pending" ? "neutral" : "pending"} />}</div>}
          </div>
          {isOpen(f) && (ctx.isSecops ? <ConfirmFixBy ctx={ctx} f={f} /> : !f.confirmed && <Muted style={{ fontSize: 12, display: "block", marginTop: 10 }}>SecOps will agree the fix and its date with the owner. The date shown is the reference from the SLA.</Muted>)}
          {f.notes.length > 0 && <div style={{ marginTop: 10 }}>{f.notes.map((n, i) => <div key={i} style={{ fontSize: 12, color: C.mushroom700, padding: "2px 0" }}><b>{fmtDate(n.date)} · {n.by}:</b> {n.text}</div>)}</div>}
          {can && <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <Input value={note} onChange={setNote} placeholder="Add a status note" onEnter={() => note.trim() && ctx.actions.addNote(f, note.trim()) && setNote("")} />
            <Btn small disabled={!note.trim()} onClick={() => ctx.actions.addNote(f, note.trim()) && setNote("")}>Add</Btn></div>}
        </div>
      )}
    </Card>
  );
}

function HistoryTab({ ctx, app }) {
  const rows = ctx.activity.filter(a => a.appId === app.id).slice().reverse();
  return (
    <Table head={["When", "Who", "What happened"]} empty={rows.length ? null : "Nothing yet."}>
      {rows.map((r, i) => <Row key={i}><td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDate(r.date)}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{r.by}</td><td style={td}>{r.text}</td></Row>)}
    </Table>
  );
}

// ── Approved list ─────────────────────────────────────────────────────────────
export function ApprovedList({ ctx }) {
  const ok = ctx.apps.filter(a => a.review.startsWith("Approved"));
  const out = ctx.apps.filter(a => a.review.startsWith("Excluded"));
  return (
    <>
      <H1 sub={`Team-built apps that SecOps has approved for use. The next full list is published ${fmtDate(CYCLE.publish)}.`}>Approved list</H1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
        {ok.map(a => (
          <Card key={a.id} onClick={() => ctx.go("app", { appId: a.id })}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}><AppId id={a.id} /><ReviewBadge s={a.review} /></div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{a.name}</div>
            <Muted style={{ display: "block", margin: "4px 0 12px", lineHeight: 1.5 }}>{a.purpose}</Muted>
            <DL items={[["Team", a.team], ["Owner", a.owner], ["Used by", a.usedBy], ["Where it runs", a.runs]]} />
          </Card>
        ))}
      </div>
      <H2 style={{ marginTop: 32 }}>Excluded until fixed</H2>
      <Muted style={{ display: "block", marginBottom: 10 }}>These apps were found vulnerable and are off the approved list until their owners fix them. Don't start using them.</Muted>
      <Table head={["ID", "App", "Team", "Owner", "Status"]} empty={out.length ? null : "None."}>
        {out.map(a => <Row key={a.id} onClick={() => ctx.go("app", { appId: a.id })}><td style={td}><AppId id={a.id} /></td><td style={{ ...td, fontWeight: 600 }}>{a.name}</td><td style={td}>{a.team}</td><td style={td}>{a.owner}</td><td style={td}><ReviewBadge s={a.review} /></td></Row>)}
      </Table>
    </>
  );
}

// ── Guide ─────────────────────────────────────────────────────────────────────
export function Guide() {
  const P = ({ children }) => <p style={{ fontSize: 14, lineHeight: 1.65, color: C.mushroom800, margin: "0 0 10px" }}>{children}</p>;
  return (
    <>
      <H1 sub="How the register and the self-check work, in plain words.">Guide</H1>
      <ProcessFlow />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        <Card><H2>What counts as a team-built app</H2><P>Any app, tool, macro or agent a Sprout team built or deployed outside the core product, with or without AI. If your team made it and people use it, it belongs in the register.</P>
          <H2 style={{ marginTop: 16 }}>What you do</H2>
          <ol style={{ fontSize: 14, lineHeight: 1.7, paddingLeft: 20, margin: 0, color: C.mushroom800 }}>
            <li>Find your apps under <b>My apps</b> and answer the questions on each.</li>
            <li>For Critical and High apps, run the self-check with Claude and upload the report.</li>
            <li>Fix what the report found, by the date shown, and update the status as you go.</li>
            <li>SecOps reviews and decides. Privacy items go to the DPO.</li>
          </ol></Card>
        <Card><H2>What priority means</H2>
          <DL items={[[<PriorityBadge p="Critical" />, "Hosted, and holds credentials to a company system, exposes an API, is used outside Sprout, or stores or sends employee data. Every question, plus the self-check. SecOps reviews."],
            [<PriorityBadge p="High" />, "Hosted or automated for internal use, runs at a client with credentials, or hosting not yet known. Every question, plus the self-check. SecOps spot-checks."],
            [<PriorityBadge p="Standard" />, "Runs only on a computer or in the browser, with no backend. Owner and Still in use? only."],
            [<PriorityBadge p="Retire / confirm" />, "Discontinued, client deactivated, or handed to another team. Confirm the owner and Still in use?"]]} /></Card>
        <Card><H2>What the results mean</H2>
          <DL items={[[<ResultBadge r="blocker" />, "Matches a Sprout exclusion rule. The app can't be approved until it's fixed."], [<ResultBadge r="fix_by" />, "Can be approved, with a date to fix it."],
            [<ResultBadge r="cant_tell" />, "Couldn't be checked. The report says exactly what's missing."], [<ResultBadge r="note" />, "Worth knowing. No fix required."]]} />
          <P> </P><Muted>The self-check suggests a verdict. It is never approval: SecOps makes the final call.</Muted></Card>
        <Card><H2>How long you have to fix things</H2>
          <DL items={Object.entries(SLA_LABEL).map(([k, v]) => [<b style={{ textTransform: "capitalize" }}>{k}</b>, k === "critical" ? "Immediately: start today; take the app offline or behind sign-in if that's what it takes" : k === "low" ? `${v}, or SecOps accepts the risk` : v])} />
          <P> </P><Muted>Counted in working days (Monday to Friday) from the day of the check.</Muted></Card>
      </div>
    </>
  );
}
