import React, { useEffect, useState } from "react";
import { DS, C, FF } from "./tokens.js";
import { Btn, GroveBackground } from "./ui.jsx";
import { Motion, rise } from "./motion.jsx";
import GroveV2 from "./GroveV2.jsx";
import { allowedEmail, dryLive, getSession, loadLive, onAuthChange, save, signIn, signOut } from "./live.js";

// Grove v2 on real data (?v=2&live=1). Uses the same Google sign-in as Grove v1 and reads the reg_ tables.
// The register saves (apps, team moves, users, teams, cycles, settings). Self-checks, findings and decisions are not live yet.
export default function GroveLive({ dry = false }) {
  const [fake] = useState(() => dry ? dryLive() : null);
  return fake ? <GroveV2 live={fake} /> : <Signed />;
}
function Signed() {
  const [session, setSession] = useState(undefined);   // undefined = still checking
  const [live, setLive] = useState(null);
  useEffect(() => {
    getSession().then(setSession);
    const sub = onAuthChange(setSession);
    return () => sub.unsubscribe();
  }, []);
  const email = session?.user?.email || "";
  useEffect(() => {
    if (!session || !allowedEmail(email)) { setLive(null); return; }
    let on = true;
    setLive(null);
    loadLive(session).then(r => on && setLive(r), e => on && setLive({ status: "error", message: String(e?.message || e) }));
    return () => { on = false; };
  }, [email]);

  // After a save: read everything again. If this person can no longer get in, start over from the sign-in checks.
  const reload = async () => { const r = await loadLive(session); if (r.status === "ready") return r.state; setLive(r); return null; };
  if (live?.status === "ready") return <GroveV2 live={{ me: live.me, state: live.state, signOut, save, reload }} />;

  // The sign-in page gets the same background as the rest of v2, so it is the
  // first thing a person sees rather than a plain grey card.
  const Box = ({ title, children }) => (
    <div className="gv2" style={{ fontFamily: FF, minHeight: "100vh", background: C.mushroom50, color: C.mushroom900, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Motion />
      <GroveBackground />
      <div style={{ position: "relative", zIndex: 1, width: 520, background: C.white, border: `1px solid ${C.mushroom200}`, borderRadius: DS.radius.lg, padding: 28, boxShadow: DS.shadow.lg, ...rise() }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: C.kangkong600, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Grove | Team-Built Apps</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{title}</div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: C.mushroom700 }}>{children}</div>
      </div>
    </div>
  );
  const out = <div style={{ marginTop: 16 }}><Btn onClick={signOut}>Sign out</Btn></div>;

  if (session === undefined) return <Box title="Checking your sign-in…">One moment.</Box>;
  if (!session) return <Box title="Sign in to Grove">Use your Sprout Google account. This is the same sign-in as the current Grove.
    <div style={{ marginTop: 16 }}><Btn kind="primary" onClick={signIn}>Sign in with Google</Btn></div></Box>;
  if (!allowedEmail(email)) return <Box title="This account can't open Grove">Only @sprout.ph and @sproutsolutions.io accounts can sign in. You are signed in as {email}.{out}</Box>;
  if (!live) return <Box title="Loading the register…">Signed in as {email}.</Box>;
  if (live.status === "setup") return <Box title="The new tables are not set up yet">You are signed in as {email}, but the Grove v2 tables don't exist in the database yet.
    An Admin needs to run <b>supabase/migrations/27-reg-phase1.sql</b> in the Supabase SQL editor. It only adds new tables; the current Grove is not changed.{out}</Box>;
  if (live.status === "disabled") return <Box title="Your account is disabled">You can't open Grove with this account. Nothing of yours was deleted. If you think this is a mistake, ask a Grove Admin to enable your account.{out}</Box>;
  return <Box title="Something went wrong">Grove couldn't load the register: {live.message}{out}</Box>;
}
