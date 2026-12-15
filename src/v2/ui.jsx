import React, { useEffect, useId, useState } from "react";
import { DS, C, FF, MONO } from "./tokens.js";
import { fmtDate, isOverdue, isOpen, TODAY, daysBetween, STATUS, CYCLE } from "./mock.js";

const TONES = {
  neutral: [C.mushroom100, C.mushroom700], success: [C.kangkong100, C.kangkong700], danger: [C.tomato100, C.tomato600],
  pending: [C.mango100, C.mango700], info: [C.blueberry100, C.blueberry500], accent: [C.ubas100, C.ubas500], warn: [C.carrot100, C.carrot500],
};

export function Badge({ label, tone = "neutral", size = "sm", dot, title }) {
  const [bg, fg] = TONES[tone] || TONES.neutral;
  return (
    <span title={title} style={{ fontFamily: FF, display: "inline-flex", alignItems: "center", gap: 5, background: bg, color: fg, borderRadius: DS.radius.full,
      padding: size === "sm" ? "2px 9px" : "4px 12px", fontSize: size === "sm" ? 11 : 13, fontWeight: 600, whiteSpace: "nowrap", lineHeight: 1.5 }}>
      {dot && <span style={{ width: 6, height: 6, borderRadius: DS.radius.full, background: fg }} />}{label}
    </span>
  );
}

export function Btn({ children, kind = "secondary", onClick, disabled, small, style }) {
  const [hover, setHover] = useState(false);
  const kinds = {
    primary: { background: hover ? C.kangkong600 : C.kangkong500, color: C.white, border: `1px solid ${hover ? C.kangkong600 : C.kangkong500}` },
    secondary: { background: hover ? C.mushroom100 : C.white, color: C.mushroom800, border: `1px solid ${C.mushroom300}` },
    danger: { background: hover ? C.tomato600 : C.tomato500, color: C.white, border: `1px solid ${C.tomato500}` },
    ghost: { background: hover ? C.mushroom100 : "transparent", color: C.kangkong600, border: "1px solid transparent" },
    // For the green header, where white-on-white would vanish.
    onDark: { background: hover ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.12)", color: C.white, border: "1px solid rgba(255,255,255,0.38)" },
  };
  return (
    <button onClick={disabled ? undefined : onClick} disabled={disabled} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ fontFamily: FF, fontSize: small ? 12 : 13, fontWeight: 600, padding: small ? "5px 10px" : "8px 14px", borderRadius: DS.radius.md,
        cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, transition: "all 0.15s", ...kinds[kind], ...style }}>
      {children}
    </button>
  );
}

export function Card({ children, style, onClick, pad = 18 }) {
  const [hover, setHover] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ fontFamily: FF, background: C.white, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.lg, padding: pad,
        boxShadow: onClick && hover ? DS.shadow.md : DS.shadow.sm, cursor: onClick ? "pointer" : "default", transition: "box-shadow 0.15s", ...style }}>
      {children}
    </div>
  );
}

export const H1 = ({ children, sub, right }) => (
  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, marginBottom: 20 }}>
    <div>
      <h1 style={{ fontFamily: FF, fontSize: 24, fontWeight: 700, color: C.mushroom900, margin: 0 }}>{children}</h1>
      {sub && <div style={{ fontFamily: FF, fontSize: 14, color: C.mushroom600, marginTop: 4, maxWidth: 720 }}>{sub}</div>}
    </div>
    {right}
  </div>
);
export const H2 = ({ children, right, style }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 10px", ...style }}>
    <h2 style={{ fontFamily: FF, fontSize: 15, fontWeight: 700, color: C.mushroom900, margin: 0 }}>{children}</h2>{right}
  </div>
);
export const Label = ({ children }) => <div style={{ fontFamily: FF, fontSize: 11, fontWeight: 600, color: C.mushroom500, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 }}>{children}</div>;
// Tells the app a form has unsaved changes, so leaving it asks first.
export function useUnsaved(ctx, on) {
  const id = useId();
  useEffect(() => { ctx.unsaved(id, !!on); return () => ctx.unsaved(id, false); }, [on]);
}
// An "i" beside a field name. Hovering it, or tabbing to it, shows what the field means.
export function Info({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <span tabIndex={0} role="img" aria-label={typeof text === "string" ? text : "More about this field"} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      style={{ position: "relative", display: "inline-flex", verticalAlign: "middle", marginLeft: 5, cursor: "help", outline: "none" }}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill={open ? C.blueberry100 : "none"} stroke={open ? C.blueberry500 : C.mushroom400} strokeWidth="1.3" /><circle cx="8" cy="4.8" r="0.9" fill={open ? C.blueberry500 : C.mushroom500} /><path d="M8 7.2v4.3" stroke={open ? C.blueberry500 : C.mushroom500} strokeWidth="1.5" strokeLinecap="round" /></svg>
      {open && <span style={{ position: "absolute", left: -6, bottom: "calc(100% + 6px)", zIndex: 20, width: 240, background: C.mushroom900, color: C.white, fontFamily: FF, fontSize: 12, fontWeight: 400, lineHeight: 1.45, letterSpacing: 0, textTransform: "none", padding: "8px 10px", borderRadius: DS.radius.md, boxShadow: DS.shadow.md }}>{text}</span>}
    </span>
  );
}
export const Muted = ({ children, style }) => <span style={{ fontFamily: FF, fontSize: 13, color: C.mushroom600, ...style }}>{children}</span>;
export const Mono = ({ children, style }) => <span style={{ fontFamily: MONO, fontSize: 12, color: C.mushroom800, ...style }}>{children}</span>;

const inputStyle = (warn) => ({ fontFamily: FF, fontSize: 13, color: C.mushroom900, background: warn ? C.mango50 : C.white, border: `1px solid ${warn ? C.mango500 : C.mushroom300}`,
  borderRadius: DS.radius.md, padding: "7px 10px", width: "100%", boxSizing: "border-box", outline: "none" });

export function Select({ value, onChange, options, warn, disabled, style }) {
  const known = options.includes(value);
  return (
    <select value={value || ""} disabled={disabled} onChange={e => onChange(e.target.value)} style={{ ...inputStyle(warn), cursor: disabled ? "not-allowed" : "pointer", ...style }}>
      {!known && <option value={value || ""}>{value || "Choose…"}</option>}
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
export function Input({ value, onChange, placeholder, disabled, style, onEnter, type = "text" }) {
  return <input type={type} value={value || ""} disabled={disabled} placeholder={placeholder} onChange={e => onChange(e.target.value)}
    onKeyDown={e => e.key === "Enter" && onEnter && onEnter()} style={{ ...inputStyle(false), ...style }} />;
}

export function Chip({ label, active, onClick }) {
  return (
    <button onClick={onClick} style={{ fontFamily: FF, fontSize: 12, fontWeight: active ? 600 : 400, padding: "5px 12px", borderRadius: DS.radius.full, cursor: "pointer",
      background: active ? C.kangkong50 : C.white, color: active ? C.kangkong700 : C.mushroom700, border: `1px solid ${active ? C.kangkong500 : C.mushroom300}`, transition: "all 0.15s" }}>
      {label}
    </button>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, borderBottom: `1px solid ${C.mushroom200}`, marginBottom: 20 }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)} style={{ fontFamily: FF, fontSize: 14, fontWeight: value === t.id ? 600 : 400, padding: "10px 14px", cursor: "pointer",
          background: "transparent", border: "none", borderBottom: `2px solid ${value === t.id ? C.kangkong500 : "transparent"}`, color: value === t.id ? C.kangkong700 : C.mushroom600, marginBottom: -1 }}>
          {t.label}{t.count != null && <span style={{ marginLeft: 6, fontSize: 11, background: C.mushroom100, color: C.mushroom700, borderRadius: DS.radius.full, padding: "1px 7px" }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Banner({ tone = "info", title, children, right }) {
  const t = { danger: [C.tomato100, C.tomato500, C.tomato600], pending: [C.mango50, C.mango500, C.mango700], info: [C.blueberry100, C.blueberry400, C.blueberry500], success: [C.kangkong50, C.kangkong300, C.kangkong700] }[tone];
  return (
    <div style={{ fontFamily: FF, background: t[0], border: `1px solid ${t[1]}`, borderRadius: DS.radius.lg, padding: "12px 16px", marginBottom: 16, display: "flex", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
      <div>
        {title && <div style={{ fontSize: 14, fontWeight: 700, color: t[2] }}>{title}</div>}
        <div style={{ fontSize: 13, color: C.mushroom800, marginTop: title ? 2 : 0, lineHeight: 1.5, maxWidth: 820 }}>{children}</div>
      </div>
      {right}
    </div>
  );
}

// ── Table ─────────────────────────────────────────────────────────────────────
export const th = { fontFamily: FF, fontSize: 11, fontWeight: 600, color: C.mushroom600, textTransform: "uppercase", letterSpacing: 0.4, textAlign: "left", padding: "10px 12px", borderBottom: `1px solid ${C.mushroom200}`, background: C.mushroom50, whiteSpace: "nowrap" };
export const td = { fontFamily: FF, fontSize: 13, color: C.mushroom900, padding: "10px 12px", borderBottom: `1px solid ${C.mushroom100}`, verticalAlign: "middle" };
export function Table({ head, children, empty }) {
  return (
    <div style={{ background: C.white, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.lg, overflow: "auto", boxShadow: DS.shadow.sm }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{head.map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <div style={{ fontFamily: FF, fontSize: 13, color: C.mushroom500, padding: 24, textAlign: "center" }}>{empty}</div>}
    </div>
  );
}
export function Row({ children, onClick }) {
  const [hover, setHover] = useState(false);
  return <tr onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} style={{ cursor: onClick ? "pointer" : "default", background: hover && onClick ? C.mushroom50 : "transparent" }}>{children}</tr>;
}
export const Stat = ({ label, value, tone, sub }) => (
  <Card pad={16} style={{ flex: 1, minWidth: 150 }}>
    <Label>{label}</Label>
    <div style={{ fontFamily: FF, fontSize: 28, fontWeight: 700, color: tone === "danger" ? C.tomato600 : tone === "pending" ? C.mango700 : tone === "success" ? C.kangkong600 : C.mushroom900 }}>{value}</div>
    {sub && <Muted style={{ fontSize: 12 }}>{sub}</Muted>}
  </Card>
);

// ── Domain chips ──────────────────────────────────────────────────────────────
export const AppId = ({ id }) => <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 500, color: C.mushroom700, background: C.mushroom100, borderRadius: DS.radius.sm, padding: "2px 6px", whiteSpace: "nowrap" }}>{id}</span>;
export const PriorityBadge = ({ p }) => <Badge label={p} tone={{ Critical: "danger", High: "warn" }[p] || "neutral"} />;
export const ReviewBadge = ({ s }) => <Badge dot label={s} tone={{ "Approved": "success", "Approved + fix-by": "pending", "Fixes required": "danger", "In review": "info" }[s] || "neutral"} />;
const VERDICT = { exclude: ["Exclude: fix before approval", "danger"], secops_review: ["SecOps review needed", "accent"], approve_with_fix_by: ["Approve with fix-by date", "pending"], no_issues: ["No issues found", "success"] };
export const VerdictBadge = ({ sc, size }) => sc ? (
  <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
    <Badge size={size} label={VERDICT[sc.verdict]?.[0] || sc.verdict} tone={VERDICT[sc.verdict]?.[1]} />
    {sc.urgent && <Badge size={size} label="URGENT" tone="danger" dot />}
  </span>
) : null;
export function SelfCheckCell({ status, sc }) {
  if (sc) return <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}><VerdictBadge sc={sc} /><Muted style={{ fontSize: 12 }}>{fmtDate(sc.runDate)}</Muted></span>;
  if (status === "Missing") return <Badge label="Missing (past due)" tone="danger" />;
  if (status === "Not received") return <Badge label="Not received" tone="pending" />;
  return <Muted style={{ fontSize: 12 }}>Not required</Muted>;
}
export const ResultBadge = ({ r }) => <Badge label={{ blocker: "Blocker", fix_by: "Fix-by", cant_tell: "Can't tell", note: "Note", pass: "Pass", not_applicable: "N/A" }[r] || r}
  tone={{ blocker: "danger", fix_by: "pending", cant_tell: "accent", note: "neutral", pass: "success", not_applicable: "neutral" }[r]} />;
export const ImpactText = ({ f }) => <span style={{ fontFamily: FF, fontSize: 12, color: f.impact === "critical" || f.impact === "high" ? C.tomato600 : C.mushroom700, fontWeight: 600 }}>{f.ifConfirmed ? `if confirmed: ${f.impact}` : f.impact}</span>;
export const StatusBadge = ({ s }) => <Badge label={s} tone={{ "Open": "neutral", "Fixing": "info", "Fixed – awaiting SecOps": "pending", "Verified": "success", "Risk accepted": "accent", "Not reproduced on re-run": "pending" }[s]} />;
export function Deadline({ f }) {
  if (!f.deadline) return <Muted style={{ fontSize: 12 }}>No deadline</Muted>;
  if (!isOpen(f)) return <Muted style={{ fontSize: 12 }}>{fmtDate(f.deadline)}</Muted>;
  if (!f.confirmed) return <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}><Badge label="Awaiting SecOps" tone="danger" /><Muted style={{ fontSize: 11 }}>ref. {fmtDate(f.deadline)}</Muted></span>;
  const d = daysBetween(TODAY, f.deadline);
  const over = isOverdue(f);
  return <span style={{ fontFamily: FF, fontSize: 12, fontWeight: 600, color: over || d <= 0 ? C.tomato600 : d <= 7 ? C.carrot500 : C.mushroom800, whiteSpace: "nowrap" }}>
    {f.impact === "critical" && !over ? "Immediately" : fmtDate(f.deadline)}{over ? ` · ${-d} days overdue` : d > 0 ? ` · ${d} days` : ""}
  </span>;
}
export const AppStatus = ({ s, reason }) => (
  <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
    <span style={{ fontFamily: FF, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: C.mushroom900, background: C.mushroom100, borderRadius: DS.radius.full, padding: "2px 10px", whiteSpace: "nowrap" }}>
      <span style={{ width: 7, height: 7, borderRadius: DS.radius.full, background: STATUS[s.key].color }} />{STATUS[s.key].label}
    </span>
    {reason && s.reason && <Muted style={{ fontSize: 11 }}>{s.reason}</Muted>}
  </span>
);
export const DL = ({ items }) => (
  <div style={{ display: "grid", gridTemplateColumns: "170px 1fr", rowGap: 8, columnGap: 12 }}>
    {items.filter(Boolean).map(([k, v], i) => <React.Fragment key={i}><Muted>{k}</Muted><div style={{ fontFamily: FF, fontSize: 13, color: C.mushroom900, lineHeight: 1.5 }}>{v}</div></React.Fragment>)}
  </div>
);

// ── Identity and warmth ───────────────────────────────────────────────────────
// Every app carries its team's colour and the Grove sprout, so the register
// still looks like a Sprout product and a team's apps read as a set. Drawn as
// inline SVG — the same rule as v1's ProjectImage: never an external image.
const TEAM_COLOR = {
  CSM: C.kangkong500, TC: C.blueberry500, HR: C.ubas500,
  MPS: C.wintermelon500, TECH: C.mushroom700, FIN: C.carrot500, PRD: C.mango600,
};
const SPARE = [C.kangkong500, C.blueberry500, C.ubas500, C.wintermelon500, C.carrot500, C.mango600];
// A team we have no colour for still gets a stable one, not a random one per render.
export const teamColor = (team) => TEAM_COLOR[team] ||
  SPARE[[...String(team || "")].reduce((n, ch) => n + ch.charCodeAt(0), 0) % SPARE.length];

export function AppMark({ team, size = 52, title }) {
  const color = teamColor(team);
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" role="img" aria-label={title || `${team || "Unassigned"} app`} style={{ flexShrink: 0, display: "block" }}>
      <rect width="28" height="28" rx="9" fill={color} fillOpacity="0.12" />
      <rect x="0.5" y="0.5" width="27" height="27" rx="8.5" fill="none" stroke={color} strokeOpacity="0.3" />
      <path d="M14 22V12m0 0c0-3 2-5 6-5 0 4-2 6-6 5Zm0 3c0-2.5-1.5-4-5-4 0 3.5 1.5 5 5 4Z"
        stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const TeamChip = ({ team }) => {
  const color = teamColor(team);
  return (
    <span style={{ fontFamily: FF, display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600,
      color, background: `${color}1f`, borderRadius: DS.radius.full, padding: "2px 9px", whiteSpace: "nowrap" }}>
      <span style={{ width: 6, height: 6, borderRadius: DS.radius.full, background: color }} />{team || "No team"}
    </span>
  );
};

// A single headline fact, coloured by what it means. Used for the three signals
// that decide whether an app needs attention: link check, review, self-check.
export function Signal({ label, value, tone = "neutral", sub }) {
  const [bg, fg] = TONES[tone] || TONES.neutral;
  return (
    <div style={{ flex: "1 1 170px", minWidth: 0, background: bg, borderRadius: DS.radius.md, padding: "10px 14px" }}>
      <div style={{ fontFamily: FF, fontSize: 10, fontWeight: 700, color: fg, opacity: 0.8, textTransform: "uppercase", letterSpacing: 0.6 }}>{label}</div>
      <div style={{ fontFamily: FF, fontSize: 14, fontWeight: 700, color: fg, marginTop: 2, lineHeight: 1.3 }}>{value}</div>
      {sub && <div style={{ fontFamily: FF, fontSize: 11, color: C.mushroom600, marginTop: 1 }}>{sub}</div>}
    </div>
  );
}
export const LINK_TONE = { "Exposed": "danger", "Login required": "success", "Not reachable": "neutral", "Not checked": "pending" };
export const REVIEW_TONE = { "Approved": "success", "Approved + fix-by": "pending", "Fixes required": "danger", "In review": "info", "Not started": "neutral", "Retired": "neutral" };

// One line telling you where the revalidation cycle has got to. Replaces the
// pair of chips and the banner that repeated the same dates on My apps.
export function CycleStrip({ live }) {
  const span = daysBetween(CYCLE.reviewFrom, CYCLE.publish) || 1;
  const gone = Math.max(0, Math.min(span, daysBetween(CYCLE.reviewFrom, TODAY)));
  const started = TODAY >= CYCLE.reviewFrom;
  const left = daysBetween(TODAY, CYCLE.publish);
  return (
    <div style={{ fontFamily: FF, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap",
      background: C.white, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.lg, padding: "9px 14px", marginBottom: 16 }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 600, color: C.mushroom900, whiteSpace: "nowrap" }}>
        <span style={{ width: 7, height: 7, borderRadius: DS.radius.full, background: started ? C.kangkong500 : C.mushroom400 }} />
        {CYCLE.name}
        <span style={{ fontWeight: 400, color: C.mushroom600 }}>· {started ? "review under way" : "not started"}</span>
        <Info text={`App details and self-check reports were due ${fmtDate(CYCLE.updateBy)}. On ${fmtDate(CYCLE.publish)}, apps that pass become the approved list; apps found vulnerable are left off until their fixes are done.`} />
      </span>
      <span style={{ flex: "1 1 120px", minWidth: 80, height: 5, borderRadius: DS.radius.full, background: C.mushroom200, overflow: "hidden" }}>
        <span style={{ display: "block", width: `${Math.round((gone / span) * 100)}%`, height: "100%", background: C.kangkong400, borderRadius: DS.radius.full }} />
      </span>
      <span style={{ fontSize: 11, color: C.mushroom600, whiteSpace: "nowrap" }}>
        details due {fmtDate(CYCLE.updateBy)} · approved list {fmtDate(CYCLE.publish)}{left > 0 ? ` (${left} days)` : ""}
      </span>
      <Badge tone={live ? "pending" : "neutral"} label={live ? "Live data · the register saves" : "Prototype · nothing is saved"} />
    </div>
  );
}

// ── Page background ───────────────────────────────────────────────────────────
// A garden behind the register, kept almost out of sight: a green-to-warm
// gradient, leaves scattered at about 5% opacity, and one soft field of green
// that drifts very slowly. Fixed, so it stays put while the page scrolls, and
// aria-hidden with pointer-events off so it reaches neither a screen reader
// nor a click.
//
// Inline SVG, never an external image — the same rule v1's ProjectImage
// follows. Cards sit on white, so this only shows through the gutters. Keep it
// faint: a register of security findings should not look like a landing page.
export function GroveBackground() {
  // One leaf, drawn around its own centre so a tile can place and turn it.
  // Lightly inked rather than filled solid: at this opacity a flat silhouette
  // reads as a scattered grain, an outline with a midrib reads as a leaf.
  const LEAF = "M0 -21c10.5 10 11 26 0 42c-11-16-10.5-32 0-42Z";
  const Leaf = ({ at, turn, o }) => (
    <g transform={`translate(${at}) rotate(${turn})`} opacity={o}>
      <path d={LEAF} fill={C.kangkong600} fillOpacity="0.5" stroke={C.kangkong700} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M0 -15V17" stroke={C.kangkong700} strokeWidth="1.1" strokeLinecap="round" />
    </g>
  );
  return (
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
      <svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
        <defs>
          <linearGradient id="gv2-wash" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0" stopColor={C.kangkong50} />
            <stop offset="0.62" stopColor={C.mushroom50} />
            <stop offset="1" stopColor={C.mushroom50} />
          </linearGradient>
          {/* Two leaves a tile, well apart and at different angles, and the
              whole pattern turned 14°, so it scatters instead of reading as a
              grid. Sparse on purpose — this is texture, not wallpaper. */}
          <pattern id="gv2-leaf" width="196" height="196" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
            <Leaf at="46 52" turn={17} o={0.085} />
            <Leaf at="148 146" turn={-44} o={0.07} />
          </pattern>
          <filter id="gv2-soft" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="115" />
          </filter>
        </defs>
        <rect width="1440" height="900" fill="url(#gv2-wash)" />
        <rect width="1440" height="900" fill="url(#gv2-leaf)" />
        <circle cx="220" cy="20" r="260" fill={C.kangkong400} fillOpacity="0.2" filter="url(#gv2-soft)"
          style={{ animation: "gv2-driftA 30s ease-in-out infinite" }} />
      </svg>
    </div>
  );
}
