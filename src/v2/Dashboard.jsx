import React, { useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { CYCLE, TODAY, STATUS, fmtDate, daysBetween, needsSelfCheck, isOpen, isOverdue } from "./mock.js";
import { Card, H1, H2, Muted, Table, Row, td, TeamChip } from "./ui.jsx";
import { rise, sweep, useCountUp } from "./motion.jsx";

const ORDER = ["act", "answer", "passed", "none"];
const LIST_TITLE = { act: "Attend to now", answer: "Needs an answer", passed: "Check passed", none: "Not checked yet" };

// A number that counts up to its value. Its own component so the hook runs
// once per number rather than in a loop.
const Num = ({ n, style }) => <span style={style}>{useCountUp(n)}</span>;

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
  const MiniBar = ({ rows, delay = 0 }) => (
    <span title={ORDER.map(k => `${count(k, rows)} ${STATUS[k].label.toLowerCase()}`).join(", ")}
      style={{ display: "flex", width: 96, height: 6, borderRadius: DS.radius.full, overflow: "hidden", gap: 1, background: C.mushroom100, ...sweep(delay, 600) }}>
      {ORDER.map(k => count(k, rows) > 0 ? <span key={k} style={{ flex: count(k, rows), background: STATUS[k].color }} /> : null)}
    </span>
  );
  const Tile = ({ value, suffix = "", label, sub, dark, delay = 0 }) => {
    const [hover, setHover] = useState(false);
    return (
      <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{ flex: 1, minWidth: 200, background: dark ? C.kangkong800 : C.white, border: `1px solid ${dark ? C.kangkong800 : C.mushroom200}`,
          borderRadius: DS.radius.lg, padding: "16px 18px", boxShadow: hover ? DS.shadow.md : DS.shadow.sm,
          transform: hover ? "translateY(-2px)" : "none", transition: "transform 0.18s ease, box-shadow 0.18s ease", ...rise(delay) }}>
        <div style={{ fontFamily: FF, fontSize: 34, fontWeight: 700, lineHeight: 1.1, color: dark ? C.kangkong200 : C.mushroom900 }}>
          <Num n={value} />{suffix}
        </div>
        <div style={{ fontFamily: FF, fontSize: 13, color: dark ? C.white : C.mushroom800, marginTop: 4 }}>{label}</div>
        <div style={{ fontFamily: FF, fontSize: 12, color: dark ? C.kangkong200 : C.mushroom500, marginTop: 2 }}>{sub}</div>
      </div>
    );
  };
  // One filter pill. "Act now" gets a slow ring while it still holds apps and
  // you are not already looking at them — the one thing on the page that moves
  // on its own, so it stays a signal rather than decoration.
  const Pill = ({ k }) => {
    const [hover, setHover] = useState(false);
    const on = sel === k;
    const urgent = k === "act" && count(k) > 0 && !on;
    return (
      <button onClick={() => setSel(k)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{ fontFamily: FF, fontSize: 12, display: "inline-flex", alignItems: "center", gap: 7, padding: "4px 11px", borderRadius: DS.radius.full, cursor: "pointer", transition: "all 0.15s",
          background: on ? C.mushroom900 : hover ? C.mushroom100 : C.white, color: on ? C.white : C.mushroom800,
          border: `1px solid ${on ? C.mushroom900 : hover ? C.mushroom400 : C.mushroom300}` }}>
        <span style={{ position: "relative", display: "inline-flex", width: 7, height: 7, flexShrink: 0 }}>
          {urgent && <span style={{ position: "absolute", inset: 0, borderRadius: DS.radius.full, background: STATUS[k].color, animation: "gv2-ping 2.2s ease-out infinite" }} />}
          <span style={{ position: "relative", width: 7, height: 7, borderRadius: DS.radius.full, background: STATUS[k].color }} />
        </span>
        <b>{count(k)}</b> {STATUS[k].label.toLowerCase()}
      </button>
    );
  };
  return (
    <>
      <H1 sub="Critical and High apps that are still in use. Standard and retired apps don't need a self-check.">Security posture of team-built apps</H1>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <Tile value={pct} suffix="%" label="of Critical and High apps have a self-check in" sub={`${checked} of ${need.length}`} />
        <Tile value={count("passed")} delay={80} label={`of those ${checked} passed their check`} sub={`${count("act")} act now, ${count("answer")} need an answer`} />
        <Tile dark delay={160} value={Math.max(0, daysBetween(TODAY, CYCLE.publish))} label="days to the approved list" sub={fmtDate(CYCLE.publish)} />
      </div>
      <div style={{ display: "flex", height: 10, borderRadius: DS.radius.full, overflow: "hidden", gap: 2, marginBottom: 10, ...sweep(220) }}>
        {ORDER.map(k => count(k) > 0 && <div key={k} onClick={() => setSel(k)} title={STATUS[k].label} style={{ flex: count(k), background: STATUS[k].color, cursor: "pointer" }} />)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        {ORDER.map(k => <Pill key={k} k={k} />)}
        <Muted style={{ fontSize: 12 }}>Click a colour to list those apps.</Muted>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        <Card style={rise(120)}>
          <H2 right={<Muted style={{ fontSize: 12 }}>{listed.length} app{listed.length === 1 ? "" : "s"}</Muted>}>{LIST_TITLE[sel]}</H2>
          {listed.length === 0 && <Muted>None.</Muted>}
          {listed.map(({ a, s, sc }, i) => (
            <ListRow key={a.id} i={i} onClick={() => ctx.go("app", { appId: a.id })} color={STATUS[s.key].color}
              title={<><b>{a.id}</b> {a.name}</>}
              sub={[ctx.canDetail(a) && s.reason, a.team, a.owner, sc && `checked ${fmtDate(sc.runDate)}`].filter(Boolean).join(" · ")} />
          ))}
        </Card>
        <Card style={rise(180)}>
          <H2 right={(ctx.isSecops || ctx.isLead) && <span onClick={() => ctx.go("findings")} style={{ fontSize: 12, fontWeight: 600, color: C.kangkong600, cursor: "pointer" }}>Open findings →</span>}>Findings</H2>
          {[[open.length, "open findings"], [open.filter(f => f.impact === "critical").length, "open critical findings, including ones to confirm"],
            [open.filter(f => !f.confirmed).length, "waiting for SecOps to confirm (no fix-by date yet)"], [fs.filter(isOverdue).length, "past their fix-by date"],
            [fs.filter(f => f.status === "Fixed – awaiting SecOps").length, "fixed by the owner, waiting for SecOps to verify"]].map(([n, label], i) => (
            <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 14, padding: "9px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none", ...rise(220 + i * 50) }}>
              <Num n={n} style={{ width: 34, fontSize: 20, fontWeight: 700 }} /><span style={{ fontSize: 13, color: C.mushroom800 }}>{label}</span>
            </div>
          ))}
          {!ctx.isSecops && <Muted style={{ fontSize: 12, display: "block", marginTop: 8 }}>Counts cover only the apps whose findings you can see.</Muted>}
        </Card>
        {/* One breakdown, not two: this replaced a "Not checked yet" bar chart
            that showed the same per-team split as this table's last column. The
            bar keeps the proportion the chart gave; the columns keep the
            numbers. The by-owner toggle came from the chart. */}
        <div style={{ gridColumn: "1 / -1", ...rise(260) }}>
          <H2 right={
            <span style={{ display: "inline-flex", background: C.mushroom100, borderRadius: DS.radius.md, padding: 2 }}>
              {[["team", "By team"], ["owner", "By owner"]].map(([k, l]) => (
                <button key={k} onClick={() => setBy(k)} style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, padding: "5px 12px", border: "none", borderRadius: DS.radius.sm, cursor: "pointer", transition: "all 0.15s",
                  background: by === k ? C.white : "transparent", color: by === k ? C.kangkong600 : C.mushroom500, boxShadow: by === k ? DS.shadow.sm : "none" }}>{l}</button>
              ))}
            </span>
          }>{by === "team" ? "By team" : "By owner"}</H2>
          <Table head={[by === "team" ? "Team" : "Owner", "Apps", "Spread", "Act now", "Needs answer", "Passed", "Not checked"]}>
            {groups(by).map(({ g, rows }, i) => (
              <Row key={g}>
                <td style={td}>{by === "team" ? <TeamChip team={g} /> : <span style={{ fontWeight: 600 }}>{g || "Not stated"}</span>}</td>
                <td style={td}>{rows.length}</td>
                <td style={td}><MiniBar rows={rows} delay={300 + Math.min(i, 10) * 45} /></td>
                {ORDER.map(k => <td key={k} style={{ ...td, fontWeight: count(k, rows) ? 600 : 400, color: count(k, rows) ? (k === "act" ? C.tomato600 : C.mushroom900) : C.mushroom300 }}>{count(k, rows)}</td>)}
              </Row>
            ))}
          </Table>
        </div>
      </div>
    </>
  );
}

// A row in the "Attend to now" list. Lifted out so it can hold its own hover
// state, and staggered so the list arrives top-down.
function ListRow({ i, onClick, color, title, sub }) {
  const [hover, setHover] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "flex", gap: 10, padding: "9px 8px 9px 0", borderTop: i ? `1px solid ${C.mushroom100}` : "none", cursor: "pointer",
        borderRadius: DS.radius.sm, background: hover ? C.mushroom50 : "transparent", transform: hover ? "translateX(3px)" : "none",
        transition: "background 0.15s, transform 0.15s", ...rise(160 + Math.min(i, 12) * 40) }}>
      <span style={{ width: 8, height: 8, borderRadius: DS.radius.full, background: color, marginTop: 6, flexShrink: 0 }} />
      <div>
        <div style={{ fontSize: 14 }}>{title}</div>
        <Muted style={{ fontSize: 12 }}>{sub}</Muted>
      </div>
    </div>
  );
}
