import React, { useEffect, useRef, useState } from "react";

// Motion for v2. Keyframes have to live in a stylesheet — inline styles can't
// declare them — so the shell mounts one <style> tag and everything else
// applies the animation inline, the way the rest of v2 styles things.
//
// Nothing here is mounted by v1: GroveV2 renders <Motion />, and v1 and v2 are
// never on the page together. The reset below is still scoped to .gv2 so that
// stays true even if that ever changes.

export const reduceMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CSS = `
@keyframes gv2-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
@keyframes gv2-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes gv2-sweep { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes gv2-ping { 0% { opacity: .55; transform: scale(1) } 70%, 100% { opacity: 0; transform: scale(2.6) } }
@keyframes gv2-driftA { 0%, 100% { transform: translate(0, 0) } 50% { transform: translate(26px, 18px) } }
@keyframes gv2-driftB { 0%, 100% { transform: translate(0, 0) } 50% { transform: translate(-30px, 14px) } }

/* Someone who has asked their system for less motion gets none of it. This has
   to be !important: an inline animation beats an ordinary stylesheet rule. */
@media (prefers-reduced-motion: reduce) {
  .gv2, .gv2 *, .gv2 *::before, .gv2 *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
  }
}
`;

export const Motion = () => <style>{CSS}</style>;

// Content arriving: a short lift into place. `delay` staggers a list so the eye
// follows it down the page instead of everything landing at once.
export const rise = (delay = 0) => ({
  animation: `gv2-rise 420ms cubic-bezier(.22,.8,.3,1) ${delay}ms both`,
});
export const fade = (delay = 0) => ({ animation: `gv2-fade 500ms ease ${delay}ms both` });

// A bar that draws itself from its left edge.
export const sweep = (delay = 0, ms = 700) => ({
  transformOrigin: "left center",
  animation: `gv2-sweep ${ms}ms cubic-bezier(.22,.8,.3,1) ${delay}ms both`,
});

// Counts up to `target` on mount and on every change, easing out so the last
// few numbers settle rather than stop dead. Returns `target` immediately when
// the person has asked for reduced motion.
export function useCountUp(target, ms = 900) {
  const safe = Number.isFinite(target) ? target : 0;
  const [n, setN] = useState(() => (reduceMotion() ? safe : 0));
  const from = useRef(0);
  useEffect(() => {
    if (reduceMotion()) { from.current = safe; setN(safe); return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(a + (safe - a) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = safe;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safe, ms]);
  return n;
}
