import React, { useState } from "react";
import { DS, C, FF, MONO } from "./tokens.js";
import { FIELDS, PRIORITIES, REVIEW_STATUSES, LINK_CHECKS, OWNER_STATUSES, SECOPS_STATUSES, DPO_DECISIONS, CHECK_NAMES, CYCLE, SLA_LABEL, SAMPLES, TODAY,
  fmtDate, addDays, isUnconfirmed, needsSelfCheck, canSelfCheck, HOLIDAYS, holidaysBetween, incompleteFields, isOpen, validateUpload, ingest, fnum, nextAppId } from "./mock.js";
import { useUnsaved, Info, Badge, Btn, Card, H1, H2, Label, Muted, Mono, Select, Input, Chip, Tabs, Banner, Table, Row, td, AppId, PriorityBadge, ReviewBadge, VerdictBadge, SelfCheckCell,
  ResultBadge, ImpactText, StatusBadge, Deadline, DL, AppStatus } from "./ui.jsx";

import ProcessFlow from "./ProcessFlow.jsx";

const plural =(n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const byDeadline = (a, b) => (isOpen(b) - isOpen(a)) || (a.deadline || "9999").localeCompare(b.deadline || "9999");

// What the owner still has to do on an app (PRD §4.1, §4.4).
export function todos(ctx, app) {
  const out = [];
  const sc = ctx.scFor(app.id);
  const open = ctx.fFor(app.id).filter(isOpen).sort(byDeadline);
  if (sc?.urgent && app.review === "Fixes required") out.push({ text: "Contact SecOps today: data is reachable without sign-in", tab: "overview", tone: "danger" });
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
  const orphans = mine.filter(a => isUnconfirmed(a.owner) || a.inUse === "Not mine" || ctx.userDisabled(a.owner));
  return (
    <>
      <H1 sub={lead ? (ctx.me.teams.length ? `Every app in ${ctx.me.teams.join(", ")}. As team lead you can open, edit and upload for any of them, and change who owns each one.` : "Apps where you're the owner or the backup.") : "Apps where you're the owner or the backup, and what each one needs from you."}
        right={<Btn kind="primary" onClick={() => ctx.go("newapp")}>+ Register an app</Btn>}>{lead ? "My team's apps" : "My apps"}</H1>
      {lead && !ctx.me.teams.length && <Banner tone="pending" title="You don't lead a team right now">An Admin has taken you off your team, or disabled your role. You still see apps where you're the owner or the backup. Ask an Admin to add you as a lead on Admin → Teams.</Banner>}
      {lead && ctx.coLeads.length > 0 && <Banner tone="info">{ctx.coLeads.map(c => <div key={c.team}>{c.team} has {c.names.length} team leads: <b>{c.names.map(n => n === ctx.me.name ? "you" : n).join(", ")}</b>.</div>)}Each of you sees the same apps and findings and can make the same changes. The change record on each app shows who did what.</Banner>}
      {lead && orphans.length > 0 && (
        <Banner tone="danger" title={`${plural(orphans.length, "app")} in your team ${orphans.length === 1 ? "needs" : "need"} an owner`}>
          {orphans.map(a => <div key={a.id}><b>{a.id} {a.name}</b>: {ctx.userDisabled(a.owner) ? `${a.owner}'s account is disabled.` : a.inUse === "Not mine" ? `${a.owner} says it isn't theirs.` : "no owner stated."} <span onClick={() => ctx.go("app", { appId: a.id, tab: "answers" })} style={{ color: C.kangkong600, fontWeight: 600, cursor: "pointer" }}>Name the owner →</span></div>)}
        </Banner>
      )}
      <Banner tone="pending" title={`Revalidation is under way: ${fmtDate(CYCLE.reviewFrom)} to ${fmtDate(CYCLE.reviewTo)}`}>
        App details and self-check reports were due {fmtDate(CYCLE.updateBy)}. On {fmtDate(CYCLE.publish)}, apps that pass become the approved list; apps found vulnerable are left off until their fixes are done.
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

const Section = ({ title, note, children }) => (
  <div style={{ marginTop: 18 }}>
    <div style={{ fontFamily: FF, fontSize: 14, fontWeight: 700, color: C.mushroom900, marginBottom: 10 }}>{title}{note && <Muted style={{ fontSize: 12, fontWeight: 400, marginLeft: 8 }}>{note}</Muted>}</div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 24px" }}>{children}</div>
  </div>
);
const F = ({ label, hint, wide, children }) => <div style={wide ? { gridColumn: "1 / -1" } : null}><Label>{label}{hint && <Info text={hint} />}</Label>{children}</div>;

export function AnswersTab({ ctx, app, onDone }) {
  const can = ctx.canEdit(app);
  // The link is hidden from people who can't see the app's findings while its status is Act now (PRD §5.4), here as on the facts grid.
  const hideLink = !!app.link && !ctx.canDetail(app) && ctx.statusOf(app).key === "act";
  const inc = incompleteFields(app).map(f => f.key);
  const short = app.priority === "Standard" || app.priority === "Retire / confirm";
  // Nothing is saved until Save is clicked. Cancel throws the changes away.
  const KEYS = ["name", "purpose", "owner", "ownerEmail", "backup", "inUse", "usedBy", "runs", "link", "backend", "data", "ai", "connects"];
  const start = () => ({ ...Object.fromEntries(KEYS.map(k => [k, app[k] ?? ""])), team: app.team });
  const [d, setD] = useState(start);
  const set = (key) => (v) => setD(x => ({ ...x, [key]: v }));
  const changed = KEYS.filter(k => d[k] !== (app[k] ?? ""));
  const move = d.team !== app.team ? d.team : null;
  const dirty = changed.length > 0 || !!move;
  useUnsaved(ctx, dirty);
  const save = () => {
    if (changed.length && !ctx.actions.updateApp(app.id, Object.fromEntries(changed.map(k => [k, d[k]])))) return;
    if (move) { const id = ctx.actions.changeTeam(app.id, move); if (id) return ctx.go("app", { appId: id }, true); return; }
    ctx.say("Changes saved."); onDone && onDone();
  };
  const buttons = (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <Btn kind="primary" disabled={!dirty} onClick={save}>{move ? "Save and move team" : "Save"}</Btn>
      <Btn onClick={() => { setD(start()); onDone && onDone(); }}>Cancel</Btn>
      <Muted style={{ fontSize: 12 }}>{dirty ? `${changed.length + (move ? 1 : 0)} unsaved change${changed.length + (move ? 1 : 0) === 1 ? "" : "s"}. Nothing is saved until you click Save.` : "No changes yet."}</Muted>
    </div>
  );
  const field = (key) => { const f = FIELDS.find(x => x.key === key); return (
    <F key={key} label={f.label} hint={f.hint}>
      {key === "link" && hideLink ? <Muted style={{ fontSize: 12, display: "block", padding: "8px 0" }}>Hidden while its data may be reachable without sign-in</Muted>
        : f.text ? <Input value={d[key]} disabled={!can} onChange={set(key)} /> : <Select value={d[key]} options={f.options} warn={inc.includes(key) && d[key] === app[key]} disabled={!can} onChange={set(key)} />}
    </F>); };
  return (
    <>
      {inc.length > 0 && can && <Banner tone="pending" title={`${plural(inc.length, "answer")} still to confirm`}>The highlighted answers came from the lists we collected and say “not confirmed” or “not stated”. Replace each with the real answer. “I don't know” is fine: ask your team lead or SecOps.</Banner>}
      {short && <Banner tone="info">This is a <b>{app.priority}</b> app. Only <b>Owner</b> and <b>Still in use?</b> are needed; the rest is optional.</Banner>}
      {!can && <Banner tone="info">Anyone at Sprout can correct the <b>app name</b>, <b>team</b>, <b>owner email</b> and <b>what it does</b>. The other details are for the owner, the backup, their team lead and SecOps.</Banner>}
      {can && ctx.isLead && !ctx.isMine(app) && <Banner tone="info">You're editing this as <b>team lead for {app.team}</b>. To hand the app to someone else, change <b>Owner</b> below.</Banner>}
      <Card>
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-end", paddingBottom: 14, marginBottom: 4, borderBottom: `1px solid ${C.mushroom100}` }}>
          <div><Label>Grove ID</Label><AppId id={app.gid} /></div>
          <div><Label>Team ID</Label><AppId id={app.id} />{app.formerIds?.length > 0 && <Muted style={{ fontSize: 12, marginLeft: 6 }}>was {app.formerIds.join(", ")}</Muted>}</div>
          <div><Label>Priority</Label><PriorityBadge p={app.priority} /></div>
          <div><Label>Link check</Label><Muted>{app.linkCheck}</Muted></div>
          <div><Label>Review status</Label><ReviewBadge s={app.review} /></div>
          <Muted style={{ fontSize: 12, marginLeft: "auto" }}>Kept by Technology Operations. The Grove ID never changes.</Muted>
        </div>
        <Section title="About the app">
          <F label="App name"><Input value={d.name} onChange={set("name")} /></F>
          <F label="Team" hint="Moving the app to another team gives it a new team ID. The Grove ID stays."><Select value={d.team} options={ctx.teams.filter(t => !t.disabled || t.code === app.team).map(t => t.code)} onChange={set("team")} />
            {move && <div style={{ marginTop: 8, background: C.mango100, border: `1px solid ${C.mango500}`, borderRadius: DS.radius.md, padding: "10px 12px", fontSize: 13, lineHeight: 1.5 }}>
              Saving will move this app to <b>{move}</b>. The team ID changes from <b>{app.id}</b> to <b>{nextAppId(ctx.apps, move, ctx.teams)}</b>. The Grove ID <b>{app.gid}</b> stays, so its self-checks and findings stay with it. The {move} team lead takes over.</div>}</F>
          <F wide label="What it does"><Input value={d.purpose} onChange={set("purpose")} placeholder="One line on what the app is for" /></F>
        </Section>
        <Section title="Owner and backup">
          <F label="Owner" hint="Who owns the app now. Replace “Not stated” or a wrong name."><Input value={d.owner} disabled={!can} onChange={set("owner")} /></F>
          <F label="Owner email"><Input type="email" value={d.ownerEmail} onChange={set("ownerEmail")} placeholder="name@sprout.ph" /></F>
          <F label="Backup" hint="Needed for Critical and High apps."><Input value={d.backup} disabled={!can} onChange={set("backup")} placeholder="Who can run or switch it off if the owner is away" /></F>
        </Section>
        <Section title="Use and hosting">{["inUse", "usedBy", "runs", "link"].map(field)}</Section>
        <Section title="Data and connections">{["backend", "data", "ai", "connects"].map(field)}</Section>
        <div style={{ borderTop: `1px solid ${C.mushroom100}`, paddingTop: 14, marginTop: 6 }}>{buttons}</div>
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

export function CheckTab({ ctx, app, sc, setTab }) {
  const [msg, setMsg] = useState(null); const [over, setOver] = useState(false); const [copied, setCopied] = useState(false); const [pending, setPending] = useState(null);
  const canUpload = !ctx.frozen(app) && (ctx.manages(app) || ctx.isSecops);
  const sample = [app.id, ...(app.formerIds || [])].map(i => SAMPLES[i]).find(Boolean);
  const earlier = ctx.allSc(app.id).slice(0, -1);
  const prompt = `Run the Sprout App Security Self-Check in the attached file on this app.\nApp ID: ${app.gid}\nTeam ID: ${app.id}\nRegister row: App = ${app.name} · Priority = ${app.priority} · Team = ${app.team} · Owner = ${app.owner} · Still in use? = ${app.inUse} · Used by = ${app.usedBy} · Where it runs = ${app.runs} · Link = ${app.link || "none"} · Backend and sign-in = ${app.backend} · Data it touches = ${app.data} · Sends data to AI? = ${app.ai} · Connects to = ${app.connects || "none"}\nAgent notes: ${app.secopsNotes || "none"}`;
  const take = (fileName, text, report) => {
    const res = report ? { ok: true, report } : validateUpload(fileName, text, app, ctx.checkFile.version, ctx.settings.reportIds);
    if (!res.ok) { ctx.actions.logRejected(app, fileName, res.error.split(". ")[0]); return setMsg({ tone: "danger", title: "Not accepted", text: res.error, file: fileName }); }
    setMsg(null); setPending({ fileName, report: { ...res.report, app_id: app.id }, warn: res.warn });
  };
  const save = () => {
    if (ctx.actions.upload(app, pending.fileName, pending.report)) setMsg({ tone: "success", title: "Self-check saved", text: `${pending.fileName} is saved and the results are below. SecOps can see it now and will contact you about what to fix and by when.` });
    setPending(null);
  };
  const onFile = async (file) => file && take(file.name, await file.text());

  if (!canSelfCheck(app)) return <Card><H2>No self-check needed</H2><Muted>Self-checks are for apps that are still in use. This app is{app.inUse ? ` “${app.inUse}”` : " retired"}. If that's wrong, tell SecOps.</Muted></Card>;
  return (
    <>
      {!needsSelfCheck(app) && <Banner tone="info" title="Optional for this app">The self-check is required for Critical and High apps. This app is <b>{app.priority}</b>, so it's your choice, and you can run it any time. If you upload a report, its findings are tracked like any other app's.</Banner>}
      {canUpload && (
        <Card style={{ marginBottom: 16 }}>
          <H2 right={<Muted style={{ fontSize: 12 }}>About 30–45 minutes · nothing in your app gets changed · “I don't know” is a fine answer</Muted>}>{sc ? "Run it again" : "Run the self-check"}</H2>
          <div style={{ display: "flex", gap: 12 }}>
            <Step n={1} title="Get the check" done={!!sc}>
              Download the check file and copy the prompt. The prompt already has this app's ID and app details.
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
                <Mono style={{ fontSize: 11, color: C.mushroom500 }}>SECURITY-CHECK_{app.gid}_…md</Mono>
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
              {sc.mismatches.length > 0 && <Card><H2>App details vs what the app shows</H2>
                {sc.mismatches.map((m, i) => <div key={i} style={{ padding: "8px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none", fontSize: 13, lineHeight: 1.5 }}>
                  <b>{m.field}</b><br /><Muted>Register says:</Muted> {m.owner_said}<br /><Muted>The check found:</Muted> {m.found}</div>)}
                {ctx.canEdit(app) && <div style={{ marginTop: 8 }}><Btn small onClick={() => setTab("answers")}>Update the app details</Btn></div>}</Card>}
              {sc.cantTell.length > 0 && <Card><H2>Couldn't be checked</H2>{sc.cantTell.map((c, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}><Mono>{c.check}</Mono> · Missing: {c.missing_fact}</div>)}</Card>}
              {sc.notesAnswers.length > 0 && <Card><H2>Answers to SecOps notes</H2>{sc.notesAnswers.map((n, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5 }}><Muted>{n.note}</Muted><div style={{ marginTop: 4 }}>{n.answer}</div></div>)}</Card>}
              <Card><H2>Personal data map</H2><PdMap pd={sc.pd} /><MapNotes ctx={ctx} sc={sc} app={app} /></Card>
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

// Deadlines count Monday to Friday only. This points out public holidays so the date can be adjusted by hand.
export function HolidayNote({ from = TODAY, to }) {
  if (!to || to < from) return null;
  const days = holidaysBetween(from, to), onIt = HOLIDAYS[to];
  if (!days.length) return null;
  return <div style={{ fontFamily: FF, fontSize: 12, lineHeight: 1.45, color: C.mango600, background: C.mango100, borderRadius: DS.radius.sm, padding: "6px 9px", marginTop: 6 }}>
    {onIt ? <><b>{fmtDate(to)} is a public holiday ({onIt}).</b> </> : null}
    {days.length === 1 ? "1 public holiday falls" : `${days.length} public holidays fall`} on a working day up to this date: {days.map(d => `${fmtDate(d)} (${HOLIDAYS[d]})`).join(", ")}. Grove doesn't move the date for holidays; change it if the owner needs the extra time.</div>;
}
// Dated corrections beside the locked personal data map. SecOps adds them; nobody edits the map itself.
function MapNotes({ ctx, sc, app }) {
  const [t, setT] = useState("");
  useUnsaved(ctx, !!t.trim());
  const notes = sc.pdNotes || [], can = ctx.isSecops && !ctx.frozen(app);
  return (
    <div style={{ borderTop: `1px solid ${C.mushroom100}`, marginTop: 10, paddingTop: 10 }}>
      <Label>Corrections from SecOps{notes.length ? ` (${notes.length})` : ""}</Label>
      {notes.length === 0 && <Muted style={{ fontSize: 12 }}>None. The map above is exactly what the report said and can't be edited.</Muted>}
      {notes.map((n, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5, padding: "4px 0" }}>{n.text}<Muted style={{ fontSize: 11, display: "block" }}>{n.by} · {fmtDate(n.date)}</Muted></div>)}
      {can && <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <Input value={t} onChange={setT} placeholder="e.g. Legal reviewed the retention period on 12 Dec" />
        <Btn small kind="primary" disabled={!t.trim()} onClick={() => ctx.actions.addMapNote(sc, t) && setT("")}>Add</Btn>
        <Btn small disabled={!t} onClick={() => setT("")}>Cancel</Btn></div>}
    </div>
  );
}
function ConfirmFixBy({ ctx, f }) {
  const [d, setD] = useState(f.deadline || TODAY);
  return (
    <><div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 10 }}>
      <div style={{ width: 170 }}><Label>{f.confirmed ? "Fix-by (confirmed)" : "Fix-by (SLA reference)"}</Label><Input type="date" value={d} onChange={setD} /></div>
      <Btn small kind={f.confirmed ? "secondary" : "primary"} disabled={!d || (f.confirmed && d === f.deadline)} onClick={() => ctx.actions.confirmFixBy(f, d)}>{f.confirmed ? "Save new date" : "Confirm fix-by"}</Btn>
      {d !== (f.deadline || TODAY) && <Btn small onClick={() => setD(f.deadline || TODAY)}>Cancel</Btn>}
    </div>
    <HolidayNote to={d} /></>
  );
}

// One comment on a finding: who wrote it and when. Only its author can edit or delete it; automatic entries can't be changed.
function Comment({ ctx, f, n, i }) {
  const [draft, setDraft] = useState(null);
  const [asking, setAsking] = useState(false);
  const link = (color) => ({ fontSize: 12, fontWeight: 600, color, cursor: "pointer" });
  const mine = !n.auto && n.by === ctx.me.name && ctx.canWork(ctx.appById(f.appId));
  const save = () => ctx.actions.editNote(f, i, draft) && setDraft(null);
  return (
    <div style={{ padding: "8px 0", borderTop: `1px solid ${C.mushroom100}`, fontFamily: FF }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
        <b style={{ color: C.mushroom900 }}>{n.by}</b>
        <Muted style={{ fontSize: 12 }}>{fmtDate(n.date)}{n.edited && ` · edited ${fmtDate(n.edited)}`}{n.auto && " · automatic"}</Muted>
        {mine && draft === null && !asking && <span style={{ marginLeft: "auto", display: "inline-flex", gap: 12 }}>
          <span onClick={() => setDraft(n.text)} style={link(C.kangkong600)}>Edit</span><span onClick={() => setAsking(true)} style={link(C.tomato600)}>Delete</span></span>}
        {mine && asking && <span style={{ marginLeft: "auto", display: "inline-flex", gap: 12, alignItems: "center" }}>
          <Muted style={{ fontSize: 12 }}>Delete this comment? It can't be brought back.</Muted>
          <span onClick={() => { setAsking(false); ctx.actions.deleteNote(f, i); }} style={link(C.tomato600)}>Yes, delete</span><span onClick={() => setAsking(false)} style={link(C.mushroom600)}>Cancel</span></span>}
      </div>
      {draft === null ? <div style={{ fontSize: 13, color: C.mushroom800, lineHeight: 1.5, marginTop: 2 }}>{n.text}</div> : (
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <Input value={draft} onChange={setDraft} onEnter={save} />
          <Btn small kind="primary" disabled={!draft.trim() || draft.trim() === n.text} onClick={save}>Save</Btn>
          <Btn small onClick={() => setDraft(null)}>Cancel</Btn>
        </div>
      )}
    </div>
  );
}

// What an upload will change, shown before anything is saved (as in Grove Lite).
function UploadPreview({ ctx, app, pending, onSave, onCancel }) {
  const out = ingest(pending.report, pending.fileName, ctx.findings, ctx.me.name, TODAY, ctx.selfChecks);
  const ch = out.changes, byId = (id) => out.findings.find(f => f.id === id);
  const before = ctx.fFor(app.id), after = out.findings.filter(f => f.appId === app.id);
  const added = after.filter(f => !before.some(b => b.id === f.id));
  const kept = after.filter(f => f.lastSeen === pending.fileName && before.some(b => b.id === f.id));
  const gone = after.filter(f => f.status === "Not reproduced on re-run" && before.find(b => b.id === f.id)?.status !== "Not reproduced on re-run");
  const Line = ({ children }) => <div style={{ fontSize: 13, padding: "3px 0", lineHeight: 1.5 }}>{children}</div>;
  const List = ({ title, rows, tone }) => rows.length > 0 && (
    <div style={{ marginTop: 10 }}><Label>{title}</Label>{rows.map(f => <div key={f.id} style={{ fontSize: 13, padding: "3px 0", display: "flex", gap: 8, alignItems: "center" }}><ResultBadge r={f.result} /><span style={{ color: tone }}>{f.title}</span></div>)}</div>
  );
  return (
    <div style={{ marginTop: 12, border: `1px solid ${C.blueberry400}`, background: C.blueberry100, borderRadius: DS.radius.lg, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Nothing is saved yet. This is what the report will change:</div><VerdictBadge sc={out.sc} />
      </div>
      <div style={{ fontSize: 13, marginTop: 6 }}><Mono>{pending.fileName}</Mono> · run {fmtDate(out.sc.runDate)} by {out.sc.runBy}{before.length ? " · re-check" : " · first check for this app"}</div>
      {ch.late && <div style={{ fontSize: 13, marginTop: 10, padding: "8px 10px", background: C.mango100, borderRadius: DS.radius.md, lineHeight: 1.5 }}>
        <b>This report is older than one already on file.</b> It will be kept in the check history, but it won't change any finding or the app's status.</div>}
      {!ch.late && <><div style={{ fontSize: 13, marginTop: 8 }}><b>{added.length}</b> new · <b>{kept.length}</b> still there · <b>{gone.length}</b> no longer reported (SecOps confirms those are fixed)</div>
      <List title="New findings" rows={added} tone={C.mushroom900} />
      <List title="Still there (keep their dates and comments)" rows={kept} tone={C.mushroom700} />
      <List title="No longer reported" rows={gone} tone={C.mushroom500} />
      {ch.reworded.length > 0 && <div style={{ marginTop: 10 }}><Label>Reworded, treated as the same finding</Label>
        {ch.reworded.map(r => <Line key={r.id}><Mono>{fnum(byId(r.id))}</Mono> “{r.from}” is now “{r.to}”. It keeps its number, date and comments.</Line>)}</div>}
      {ch.reopened.length > 0 && <div style={{ marginTop: 10 }}><Label>Reported again after being closed</Label>
        {ch.reopened.map(r => <Line key={r.id}><Mono>{fnum(byId(r.id))}</Mono> {byId(r.id).title}: was {r.was}, will reopen for SecOps.</Line>)}</div>}
      {ch.rerated.length > 0 && <div style={{ marginTop: 10 }}><Label>Rating changed</Label>
        {ch.rerated.map(r => <Line key={r.id}><Mono>{fnum(byId(r.id))}</Mono> {byId(r.id).title}: now <ResultBadge r={byId(r.id).result} /> {byId(r.id).impact}{r.worse ? ". SecOps confirms the fix-by date again." : "."}</Line>)}</div>}</>}
      {pending.warn && <div style={{ fontSize: 12, color: C.mango700, marginTop: 8 }}>{pending.warn}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><Btn kind="primary" onClick={onSave}>Save this self-check</Btn><Btn onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}

export function FindingCard({ ctx, f, showApp, page }) {
  const [note, setNote] = useState("");
  // Status and DPO decision are saved only when Save is clicked.
  const [st, setSt] = useState(f.status); const [dd, setDd] = useState(f.dpoDecision);
  const [legalOk, setLegalOk] = useState(false); const [legalName, setLegalName] = useState("");
  const dirty = st !== f.status || dd !== f.dpoDecision;
  const needLegal = dd === "Cleared" && dd !== f.dpoDecision;   // clearing a DPO finding needs Legal to have been consulted
  const legalMissing = needLegal && !(legalOk && legalName.trim());
  useUnsaved(ctx, dirty || !!note.trim());
  const saveF = () => { if (st !== f.status && !ctx.actions.setFindingStatus(f, st)) return; if (dd !== f.dpoDecision && !ctx.actions.setDpoDecision(f, dd, legalOk ? legalName : "")) return; setLegalOk(false); setLegalName(""); ctx.say("Changes saved."); };
  const app = ctx.appById(f.appId);
  const can = ctx.canWork(app);   // owner, backup, team lead or SecOps, and the app is not frozen. Admin only reads.
  const sec = ctx.isSecops && !ctx.frozen(app);   // SecOps controls are off while the app is frozen
  const options = ctx.isSecops ? SECOPS_STATUSES : OWNER_STATUSES;
  const closed = !isOpen(f);
  return (
    <Card style={{ opacity: closed && f.result !== "note" ? 0.8 : 1, borderLeft: `4px solid ${{ blocker: C.tomato500, fix_by: C.mango500, cant_tell: C.ubas400, note: C.mushroom300 }[f.result]}` }}>
      {!page && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
            {showApp && <span onClick={() => ctx.go("app", { appId: app.id, tab: "findings" })} style={{ cursor: "pointer" }}><AppId id={app.id} /></span>}
            <span onClick={() => ctx.go("finding", { findingId: f.id })} title="Open this finding" style={{ cursor: "pointer", textDecoration: "underline" }}><Mono>{fnum(f)}</Mono></span><ResultBadge r={f.result} />{f.dpo && <Badge label="DPO" tone="info" />}<Mono style={{ color: C.mushroom500 }}>{f.check} · {CHECK_NAMES[f.check]}</Mono>
          </div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{f.title}</div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {f.result !== "note" && <><Label>Fix by</Label><Deadline f={f} /></>}
        </div>
      </div>}
      <div style={{ margin: page ? "0 0 12px" : "12px 0" }}>
        <DL items={[!page && f.result !== "note" && ["Impact", <span><ImpactText f={f} /> <Muted style={{ fontSize: 12 }}>· fix within: {SLA_LABEL[f.impact]}</Muted></span>],
          ["Evidence", <span style={{ fontFamily: MONO, fontSize: 12 }}>{f.evidence}</span>], [page ? "Suggested fix" : "Fix", f.fix], ["Sprout rule", f.rule]]} />
      </div>
      {f.check === "C2" && f.result === "blocker" && <Banner tone="pending">Order matters: <b>1)</b> create a new key and revoke the old one, <b>2)</b> then remove it from the code. Deleting it from the code alone isn't enough.</Banner>}
      {f.result !== "note" && (
        <div style={{ borderTop: `1px solid ${C.mushroom100}`, paddingTop: 12 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ width: 230 }}><Label>Status</Label>
              {can && (sec || OWNER_STATUSES.includes(f.status)) ? <Select value={st} options={options} onChange={setSt} /> : <StatusBadge s={f.status} />}</div>
            {f.dpo && <div style={{ width: 180 }}><Label>DPO decision</Label>
              {sec ? <Select value={dd} options={DPO_DECISIONS} onChange={setDd} /> : <Badge label={f.dpoDecision} tone={f.dpoDecision === "Cleared" ? "success" : f.dpoDecision === "Pending" ? "neutral" : "pending"} />}</div>}
            {(sec || (can && OWNER_STATUSES.includes(f.status))) && <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Btn small kind="primary" disabled={!dirty || legalMissing} onClick={saveF}>Save</Btn><Btn small disabled={!dirty} onClick={() => { setSt(f.status); setDd(f.dpoDecision); setLegalOk(false); setLegalName(""); }}>Cancel</Btn>
              {dirty && <Muted style={{ fontSize: 12 }}>{legalMissing ? "Confirm Legal was consulted to save." : "Not saved yet."}</Muted>}</div>}
          </div>
          {sec && needLegal && <div style={{ marginTop: 10, background: C.blueberry100, borderRadius: DS.radius.md, padding: "10px 12px" }}>
            <label style={{ fontFamily: FF, fontSize: 13, fontWeight: 600, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={legalOk} onChange={e => setLegalOk(e.target.checked)} /> Legal was consulted on this finding</label>
            <div style={{ maxWidth: 320, marginTop: 8 }}><Label>Who in Legal</Label><Input value={legalName} onChange={setLegalName} placeholder="Name of the person in Legal" /></div>
            <Muted style={{ fontSize: 12, display: "block", marginTop: 6 }}>A DPO finding can be cleared only after Legal has been consulted. The name, the date and your name are kept on the finding.</Muted></div>}
          {f.dpo && f.legalConsulted && <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>Legal consulted: <b>{f.legalConsulted.name}</b> · {fmtDate(f.legalConsulted.date)} · recorded by {f.legalConsulted.by}</Muted>}
          {isOpen(f) && (sec ? <ConfirmFixBy ctx={ctx} f={f} /> : !f.confirmed && <Muted style={{ fontSize: 12, display: "block", marginTop: 10 }}>SecOps will agree the fix and its date with the owner. The date shown is the reference from the SLA.</Muted>)}
          <div style={{ marginTop: 14 }}><Label>Comments{f.notes.length ? ` (${f.notes.length})` : ""}</Label>
            {f.notes.length === 0 && <Muted style={{ fontSize: 12 }}>No comments yet.</Muted>}
            {f.notes.map((n, i) => <Comment key={i} ctx={ctx} f={f} n={n} i={i} />)}
          </div>
          {can && <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <Input value={note} onChange={setNote} placeholder="Add a comment" onEnter={() => note.trim() && ctx.actions.addNote(f, note.trim()) && setNote("")} />
            <Btn small disabled={!note.trim()} onClick={() => ctx.actions.addNote(f, note.trim()) && setNote("")}>Add</Btn></div>}
        </div>
      )}
    </Card>
  );
}

// The change record, read-only. Who and when are filled in by Grove from the signed-in person; nobody can edit a row.
export function ChangeLog({ rows, showApp }) {
  const when = (d, t) => `${fmtDate(d)}${t ? ", " + t : ""}`;
  return (
    <Table head={["When", "Who", ...(showApp ? ["App"] : []), "What changed"]} empty={rows.length ? null : "Nothing yet."}>
      {rows.map((r, i) => <Row key={i}><td style={{ ...td, whiteSpace: "nowrap" }}>{when(r.date, r.time)}</td>
        <td style={{ ...td, whiteSpace: "nowrap" }}>{r.by}{r.role && <Muted style={{ fontSize: 11, display: "block" }}>{r.role}</Muted>}</td>
        {showApp && <td style={{ ...td, whiteSpace: "nowrap" }}>{r.appId || "—"}</td>}<td style={td}>{r.text}</td></Row>)}
    </Table>
  );
}
export function HistoryTab({ ctx, app }) {
  return <><Muted style={{ fontSize: 12, display: "block", marginBottom: 10 }}>Every change to this app and its findings. Grove records who and when automatically; this list can't be edited.</Muted>
    <ChangeLog rows={ctx.activity.filter(a => a.appId === app.id).slice().reverse()} /></>;
}

// ── Approved list ─────────────────────────────────────────────────────────────
export function ApprovedList({ ctx }) {
  const ok = ctx.apps.filter(a => a.review.startsWith("Approved"));
  const out = ctx.apps.filter(a => a.review === "Fixes required");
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
      <H2 style={{ marginTop: 32 }}>Fixes required</H2>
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
            <li>SecOps reviews and decides, including the privacy (DPO) findings. Every DPO finding is treated as critical.</li>
          </ol></Card>
        <Card><H2>What priority means</H2>
          <DL items={[[<PriorityBadge p="Critical" />, "Hosted, and holds credentials to a company system, exposes an API, is used outside Sprout, or stores or sends employee data. Every question, plus the self-check. SecOps reviews."],
            [<PriorityBadge p="High" />, "Hosted or automated for internal use, runs at a client with credentials, or hosting not yet known. Every question, plus the self-check. SecOps spot-checks."],
            [<PriorityBadge p="Standard" />, "Runs only on a computer or in the browser, with no backend. Owner and Still in use? only."],
            [<PriorityBadge p="Retire / confirm" />, "Discontinued, client deactivated, or handed to another team. Confirm the owner and Still in use?"]]} /></Card>
        <Card><H2>What the review status means</H2>
          <DL items={[[<ReviewBadge s="Not started" />, "SecOps hasn't looked at the app yet."],
            [<ReviewBadge s="In review" />, "SecOps is reading the app details, the self-check and its findings."],
            [<ReviewBadge s="Approved" />, "On the approved list. Nothing to fix."],
            [<ReviewBadge s="Approved + fix-by" />, "On the approved list, with fixes to finish by the dates SecOps confirmed on each finding."],
            [<ReviewBadge s="Fixes required" />, "Not on the approved list until its Blockers are fixed. Fix them, run the self-check again and upload the new report."],
            [<ReviewBadge s="Retired" />, "No longer in use. Kept on record, not reviewed."]]} />
          <P> </P><Muted>SecOps sets this on the app's page, with a reason the owner can read.</Muted></Card>
        <Card><H2>What the results mean</H2>
          <DL items={[[<ResultBadge r="blocker" />, "Matches a Sprout exclusion rule. The app can't be approved until it's fixed."], [<ResultBadge r="fix_by" />, "Can be approved, with a date to fix it."],
            [<ResultBadge r="cant_tell" />, "Couldn't be checked. The report says exactly what's missing."], [<ResultBadge r="note" />, "Worth knowing. No fix required."]]} />
          <P> </P><Muted>The self-check suggests a verdict. It is never approval: SecOps makes the final call.</Muted></Card>
        <Card><H2>How long you have to fix things</H2>
          <DL items={Object.entries(SLA_LABEL).map(([k, v]) => [<b style={{ textTransform: "capitalize" }}>{k}</b>, k === "critical" ? "Immediately: start today; take the app offline or behind sign-in if that's what it takes" : k === "low" ? `${v}, or SecOps accepts the risk` : v])} />
          <P> </P><Muted>Counted in working days (Monday to Friday) from the day of the check. That date is a reference until SecOps confirms it, or changes it, on each finding. The confirmed date is the one that counts.</Muted></Card>
      </div>
    </>
  );
}
