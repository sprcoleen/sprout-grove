import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { CYCLE, TODAY, STATUS, fmtDate, daysBetween, needsSelfCheck, isOpen, isOverdue } from "./mock.js";
import { Card, H1, H2, Muted, Table, Row, td, TeamChip } from "./ui.jsx";

const ORDER = ["act", "answer", "passed", "none"];
const LIST_TITLE = { act: "Attend to now", answer: "Needs an answer", passed: "Check passed", none: "Not checked yet" };

// Security posture of Critical and High apps — modelled on the Grove Lite dashboard.
export function Dashboard({ ctx }) {
  const [sel, setSel] = useState("act");
  const [by, setBy] = useState("team");
  const need = ctx.apps.filter(needsSelfCheck).map(a => ({ a, s: ctx.statusOf(a), sc: ctx.scFor(a.id) }));
  const count = (k, rows = need) => rows.filter(x => x.s.key === k).length;
  const checked = need.length - count("none");
  const pct = need.length ? Math.round((checked / need.length) * 100) : 0;
  const listed = need.filter(x => x.s.key === sel);
  const groups = (key) => [...new Set(need.map(x => x.a[key]))].map(g => ({ g, rows: need.filter(x => x.a[key] === g) }))
    .map(x => ({ ...x, none: count("none", x.rows) })).sort((a, b) => b.none - a.none);
  const fs = ctx.findings.filter(f => ctx.canDetail(ctx.appById(f.appId)));
  const open = fs.filter(isOpen);
  // The proportion the old bar chart carried, kept as one cell per row.
  const MiniBar = ({ rows }) => (
    <span title={ORDER.map(k => `${count(k, rows)} ${STATUS[k].label.toLowerCase()}`).join(", ")}
      style={{ display: "flex", width: 96, height: 6, borderRadius: DS.radius.full, overflow: "hidden", gap: 1, background: C.mushroom100 }}>
      {ORDER.map(k => count(k, rows) > 0 ? <span key={k} style={{ flex: count(k, rows), background: STATUS[k].color }} /> : null)}
    </span>
  );
  const Tile = ({ big, label, sub, dark }) => (
    <div style={{ flex: 1, minWidth: 200, background: dark ? C.kangkong800 : C.white, border: `1px solid ${dark ? C.kangkong800 : C.mushroom200}`, borderRadius: DS.radius.lg, padding: "16px 18px", boxShadow: DS.shadow.sm }}>
      <div style={{ fontFamily: FF, fontSize: 34, fontWeight: 700, lineHeight: 1.1, color: dark ? C.kangkong200 : C.mushroom900 }}>{big}</div>
      <div style={{ fontFamily: FF, fontSize: 13, color: dark ? C.white : C.mushroom800, marginTop: 4 }}>{label}</div>
      <div style={{ fontFamily: FF, fontSize: 12, color: dark ? C.kangkong200 : C.mushroom500, marginTop: 2 }}>{sub}</div>
    </div>
  );
  return (
    <>
      <H1 sub="Critical and High apps that are still in use. Standard and retired apps don't need a self-check.">Security posture of team-built apps</H1>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <Tile big={`${pct}%`} label="of Critical and High apps have a self-check in" sub={`${checked} of ${need.length}`} />
        <Tile big={count("passed")} label={`of those ${checked} passed their check`} sub={`${count("act")} act now, ${count("answer")} need an answer`} />
        <Tile dark big={Math.max(0, daysBetween(TODAY, CYCLE.publish))} label="days to the approved list" sub={fmtDate(CYCLE.publish)} />
      </div>
      <div style={{ display: "flex", height: 10, borderRadius: DS.radius.full, overflow: "hidden", gap: 2, marginBottom: 10 }}>
        {ORDER.map(k => count(k) > 0 && <div key={k} onClick={() => setSel(k)} title={STATUS[k].label} style={{ flex: count(k), background: STATUS[k].color, cursor: "pointer" }} />)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        {ORDER.map(k => (
          <button key={k} onClick={() => setSel(k)} style={{ fontFamily: FF, fontSize: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 11px", borderRadius: DS.radius.full, cursor: "pointer",
            background: sel === k ? C.mushroom900 : C.white, color: sel === k ? C.white : C.mushroom800, border: `1px solid ${sel === k ? C.mushroom900 : C.mushroom300}` }}>
            <span style={{ width: 7, height: 7, borderRadius: DS.radius.full, background: STATUS[k].color }} /><b>{count(k)}</b> {STATUS[k].label.toLowerCase()}
          </button>
        ))}
        <Muted style={{ fontSize: 12 }}>Click a colour to list those apps.</Muted>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        <Card>
          <H2 right={<Muted style={{ fontSize: 12 }}>{listed.length} app{listed.length === 1 ? "" : "s"}</Muted>}>{LIST_TITLE[sel]}</H2>
          {listed.length === 0 && <Muted>None.</Muted>}
          {listed.map(({ a, s, sc }, i) => (
            <div key={a.id} onClick={() => ctx.go("app", { appId: a.id })} style={{ display: "flex", gap: 10, padding: "9px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none", cursor: "pointer" }}>
              <span style={{ width: 8, height: 8, borderRadius: DS.radius.full, background: STATUS[s.key].color, marginTop: 6, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 14 }}><b>{a.id}</b> {a.name}</div>
                <Muted style={{ fontSize: 12 }}>{[ctx.canDetail(a) && s.reason, a.team, a.owner, sc && `checked ${fmtDate(sc.runDate)}`].filter(Boolean).join(" · ")}</Muted>
              </div>
            </div>
          ))}
        </Card>
        <Card>
          <H2 right={(ctx.isSecops || ctx.isLead) && <span onClick={() => ctx.go("findings")} style={{ fontSize: 12, fontWeight: 600, color: C.kangkong600, cursor: "pointer" }}>Open findings →</span>}>Findings</H2>
          {[[open.length, "open findings"], [open.filter(f => f.impact === "critical").length, "open critical findings, including ones to confirm"],
            [open.filter(f => !f.confirmed).length, "waiting for SecOps to confirm (no fix-by date yet)"], [fs.filter(isOverdue).length, "past their fix-by date"],
            [fs.filter(f => f.status === "Fixed – awaiting SecOps").length, "fixed by the owner, waiting for SecOps to verify"]].map(([n, label], i) => (
            <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 14, padding: "9px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none" }}>
              <span style={{ width: 34, fontSize: 20, fontWeight: 700 }}>{n}</span><span style={{ fontSize: 13, color: C.mushroom800 }}>{label}</span>
            </div>
          ))}
          {!ctx.isSecops && <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>Counts cover only the apps whose findings you can see.</Muted>}
        </Card>
        {/* One breakdown, not two: this replaced a "Not checked yet" bar chart
            that showed the same per-team split as this table's last column. The
            bar keeps the proportion the chart gave; the columns keep the
            numbers. The by-owner toggle came from the chart. */}
        <div style={{ gridColumn: "1 / -1" }}>
          <H2 right={
            <span style={{ display: "inline-flex", background: C.mushroom100, borderRadius: DS.radius.md, padding: 2 }}>
              {[["team", "By team"], ["owner", "By owner"]].map(([k, l]) => (
                <button key={k} onClick={() => setBy(k)} style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, padding: "5px 12px", border: "none", borderRadius: DS.radius.sm, cursor: "pointer",
                  background: by === k ? C.white : "transparent", color: by === k ? C.kangkong600 : C.mushroom500, boxShadow: by === k ? DS.shadow.sm : "none" }}>{l}</button>
              ))}
            </span>
          }>{by === "team" ? "By team" : "By owner"}</H2>
          <Table head={[by === "team" ? "Team" : "Owner", "Apps", "Spread", "Act now", "Needs answer", "Passed", "Not checked"]}>
            {groups(by).map(({ g, rows }) => (
              <Row key={g}>
                <td style={td}>{by === "team" ? <TeamChip team={g} /> : <span style={{ fontWeight: 600 }}>{g || "Not stated"}</span>}</td>
                <td style={td}>{rows.length}</td>
                <td style={td}><MiniBar rows={rows} /></td>
                {ORDER.map(k => <td key={k} style={{ ...td, fontWeight: count(k, rows) ? 600 : 400, color: count(k, rows) ? (k === "act" ? C.tomato600 : C.mushroom900) : C.mushroom300 }}>{count(k, rows)}</td>)}
              </Row>
            ))}
          </Table>
        </div>
      </div>
    </>
  );
}
