import React from "react";
import { DS, C, FF } from "./tokens.js";
import { Card, H2, Muted, ReviewBadge } from "./ui.jsx";

// Who does what, in order. `col` is the stage (1–6); `n` is the step number people follow.
const LANES = [
  { id: "owner",  label: "App owner", sub: "you",                 color: C.kangkong500,  bg: C.kangkong50 },
  { id: "grove",  label: "Grove",     sub: "automatic",           color: C.mushroom600,  bg: C.mushroom100 },
  { id: "secops", label: "SecOps",    sub: "Technology Operations", color: C.blueberry500, bg: C.blueberry100 },
  { id: "dpo",    label: "DPO",       sub: "Legal & Data Protection", color: C.ubas500,   bg: C.ubas100 },
];
const STAGES = ["Register", "Self-check", "Results", "Review", "Fix", "Approved list"];
const STEPS = [
  { n: 1,  lane: "owner",  col: 1, text: <>Find your app in <b>My apps</b> (or add it) and answer the questions.</> },
  { n: 2,  lane: "grove",  col: 1, text: <>Gives the app an ID and suggests a priority.</> },
  { n: 3,  lane: "secops", col: 1, text: <>Confirms the priority: Critical, High, Standard or Retire.</> },
  { n: 4,  lane: "owner",  col: 2, text: <>Critical and High apps: run the self-check in Claude (30–45 min), then upload the report.</> },
  { n: 5,  lane: "grove",  col: 3, text: <>Checks the file, shows the suggested verdict, and lists findings with fix-by dates.</>,
    urgent: <>Data open without sign-in? Alerts SecOps at once, and the DPO if it's personal data.</> },
  { n: 6,  lane: "secops", col: 4, text: <>Reviews the report and records the decision.</> },
  { n: 7,  lane: "dpo",    col: 4, text: <>Decides the [DPO] privacy items. Possible breach: decides within 72 hours.</> },
  { n: 8,  lane: "owner",  col: 5, text: <>Fixes each finding by its date. Sets status to <b>Fixing</b>, then <b>Fixed</b>.</> },
  { n: 9,  lane: "secops", col: 5, text: <>Verifies each fix, or accepts the risk.</> },
  { n: 10, lane: "grove",  col: 6, text: <>Shows approved apps on the <b>Approved list</b>.</> },
  { n: 11, lane: "owner",  col: 6, text: <>Runs the check again after a big change, or at the next revalidation.</> },
];

const Num = ({ n, color }) => (
  <span style={{ flexShrink: 0, width: 20, height: 20, borderRadius: DS.radius.full, background: color, color: C.white, fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
);
const Arrow = ({ color = C.mushroom400, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M3 8h10m-4-4 4 4-4 4" stroke={color} strokeWidth="1.800" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default function ProcessFlow() {
  return (
    <Card style={{ marginBottom: 16 }} pad={20}>
      <H2 right={<Muted style={{ fontSize: 12 }}>Follow the numbers. Each row is one person or team.</Muted>}>How an app gets on the approved list</H2>
      <div style={{ overflowX: "auto" }}>
        <div role="img" aria-label="Process flow from registering an app to the approved list, by role"
          style={{ display: "grid", gridTemplateColumns: "112px repeat(6, minmax(140px, 1fr))", minWidth: 980, rowGap: 6, columnGap: 6, fontFamily: FF }}>
          {/* Stage header */}
          <div />
          {STAGES.map((s, i) => (
            <div key={s} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, background: C.mushroom900, color: C.white, borderRadius: DS.radius.sm, padding: "7px 10px", fontSize: 12, fontWeight: 600 }}>
              <span>{s}</span>{i < STAGES.length - 1 && <Arrow color={C.mushroom400} size={14} />}
            </div>
          ))}
          {/* Lanes */}
          {LANES.map(l => (
            <React.Fragment key={l.id}>
              <div style={{ background: l.bg, borderLeft: `4px solid ${l.color}`, borderRadius: DS.radius.sm, padding: "10px 10px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.mushroom900 }}>{l.label}</span>
                <span style={{ fontSize: 10, color: C.mushroom600, lineHeight: 1.3 }}>{l.sub}</span>
              </div>
              {STAGES.map((_, i) => {
                const steps = STEPS.filter(s => s.lane === l.id && s.col === i + 1);
                return (
                  <div key={i} style={{ position: "relative", minHeight: 84, background: C.mushroom50, borderRadius: DS.radius.sm, padding: 6, display: "flex", flexDirection: "column", gap: 6, justifyContent: "center" }}>
                    {steps.length === 0 && <div style={{ position: "absolute", left: 8, right: 8, top: "50%", borderTop: `1px dashed ${C.mushroom300}` }} />}
                    {steps.map(s => (
                      <div key={s.n} style={{ position: "relative", background: C.white, border: `1px solid ${C.mushroom200}`, borderTop: `3px solid ${l.color}`, borderRadius: DS.radius.sm, padding: "8px 9px", boxShadow: DS.shadow.sm }}>
                        <div style={{ display: "flex", gap: 7, alignItems: "flex-start" }}>
                          <Num n={s.n} color={l.color} />
                          <span style={{ fontSize: 12, lineHeight: 1.45, color: C.mushroom900 }}>{s.text}</span>
                        </div>
                        {s.urgent && (
                          <div style={{ marginTop: 7, background: C.tomato100, borderRadius: DS.radius.sm, padding: "6px 8px", fontSize: 11, lineHeight: 1.4, color: C.mushroom900 }}>
                            <b style={{ color: C.tomato600 }}>URGENT · </b>{s.urgent}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* What the decision at step 6 leads to */}
      <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${C.mushroom100}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}><Num n={6} color={C.blueberry500} /> What the SecOps decision means</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          {[
            ["Approved", C.kangkong500, ["On the approved list", "Nothing more to do"]],
            ["Approved + fix-by", C.mango500, ["On the approved list", "Fix the listed items by their dates", "SecOps verifies"]],
            ["Excluded (fixes required)", C.tomato500, ["Off the list", "Fix the Blockers", "Run the check again", "Back to review"]],
          ].map(([status, color, path]) => (
            <div key={status} style={{ border: `1px solid ${C.mushroom200}`, borderLeft: `4px solid ${color}`, borderRadius: DS.radius.md, padding: "10px 12px" }}>
              <ReviewBadge s={status} />
              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
                {path.map((p, i) => <React.Fragment key={p}>{i > 0 && <Arrow size={13} />}<span style={{ fontSize: 12, color: C.mushroom800 }}>{p}</span></React.Fragment>)}
              </div>
            </div>
          ))}
        </div>
        <Muted style={{ display: "block", fontSize: 12, marginTop: 12 }}>
          Standard and Retire / confirm apps stop after step 3: only <b>Owner</b> and <b>Still in use?</b> are needed, and there is no self-check.
        </Muted>
      </div>
    </Card>
  );
}
