---
name: designsystem
description: >
  Use this skill whenever building, editing, or reviewing any UI component, screen, page, or
  artifact for the SproutAIGarden project or any Sprout internal tool. Triggers include: building
  new components, adding UI to the garden app, editing existing JSX/TSX, creating modals, cards,
  buttons, badges, chips, filters, or any visual element. Also triggers on phrases like
  "add a component", "build a screen", "make it look consistent", "use the design system",
  or any request to change how something looks inside SproutAIGarden. Do NOT skip this skill
  for "small" UI changes — every pixel should use Sprout tokens.
---

# Sprout Design System Skill

When building any UI for Sprout tools, Claude **must** follow the Sprout Design System.
Never invent colors, fonts, radii, or shadows from scratch.

> **Source of truth.** The code wins. [CLAUDE.md](../../../CLAUDE.md) is the build authority and
> [MD/PRD.md](../../../MD/PRD.md) the product authority. This file is a convenience copy —
> if it disagrees with either, they are right and this file needs fixing.
> Last verified against the code: **15 Dec 2026**.

---

## 0. Which app are you in?

The repo holds two apps. They share the token values but not the files.

| | v1 — the garden | v2 — the register |
|---|---|---|
| Entry | `/` | `/v2` (also `?v=2`) |
| Code | `src/App.jsx` (single ~10k-line file) | `src/v2/*.jsx` (modular) |
| Tokens | `const DS` at `src/App.jsx:9` | `src/v2/tokens.js` |
| Primitives | defined inline in `App.jsx` | `src/v2/ui.jsx` |
| Subject | AI projects moving through stages | team-built apps and their security checks |

**Known drift:** the two token blocks are *separate copies*. Forty of forty-three colour values
match; `App.jsx` additionally defines `mango200/300/400`, which `tokens.js` does not. Adding a
colour to one does not add it to the other. v2 does not import from `App.jsx`, by design — that
is what keeps v2 from being able to break v1.

---

## 1. Design Token Reference

### Colors (`DS.colors` / `C`)

| Scale        | 50        | 100       | 200       | 300       | 400       | 500       | 600       | 700       | 800       | 900       |
|-------------|-----------|-----------|-----------|-----------|-----------|-----------|-----------|-----------|-----------|-----------|
| kangkong    | #f0faf0   | #d6f0d6   | #aadcaa   | #77c277   | #4aaa4a   | **#2d8c2d** | #1f6e1f | #165216   | #0e380e   | #082008   |
| mushroom    | #fafaf8   | #f2f1ed   | #e4e2da   | #ccc9bc   | #b0ac9c   | #928e7c   | #736f5e   | #565244   | #3a372e   | #201e18   |
| tomato      | —         | #fed7d7   | —         | —         | —         | #e53e3e   | #c53030   | —         | —         | —         |
| mango       | #fffff0   | #fefcbf   | —         | —         | —         | #d69e2e   | #b7791f   | #975a16   | —         | —         |
| carrot      | —         | #feebc8   | —         | —         | —         | #dd6b20   | —         | —         | —         | —         |
| wintermelon | —         | #e6fffa   | —         | —         | #38b2ac   | #2c7a7b   | —         | —         | —         | —         |
| blueberry   | —         | #ebf8ff   | —         | —         | #63b3ed   | #3182ce   | —         | —         | —         | —         |
| ubas        | —         | #faf5ff   | —         | —         | #9f7aea   | #805ad5   | —         | —         | —         | —         |

**One-offs:** `white: #ffffff`, `gold: #c8960c`, `mushroom950: #111009`
**v1 only:** `mango200: #faf089`, `mango300: #f6e05e`, `mango400: #ecc94b`

**Semantic mapping:**
- Primary action / brand green → `kangkong500`, hover → `kangkong600`
- Page background → `mushroom50` · Card background → `white`
- Borders → `mushroom200`, subtle → `mushroom300`
- Body text → `mushroom900` · Muted → `mushroom600`
- Danger → `tomato500` / `tomato100` · Warning → `mango500` / `mango100`
- Info → `blueberry500` / `blueberry100` · Success → `kangkong600` / `kangkong100`
- Accent → `ubas500` / `ubas100` · Warn (v2 only) → `carrot500` / `carrot100`

### Typography

```
Font family (main):  "Rubik, system-ui, sans-serif"   →  FF or DS.fonts.main
Font family (mono):  "Roboto Mono, monospace"          →  MONO or DS.fonts.mono
```

Set `fontFamily: FF` on every styled element. Never use `system-ui` alone.

### Border Radius

```
sm → 6px (chips, small tags)   md → 10px (buttons, inputs, dropdowns)
lg → 14px (cards, panels)      xl → 18px (large surfaces)   full → 9999px (pills, dots)
```

### Shadows

```
sm  → "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)"
md  → "0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)"
lg  → "0 8px 24px rgba(0,0,0,0.10), 0 4px 8px rgba(0,0,0,0.04)"
xl  → "0 16px 48px rgba(0,0,0,0.12), 0 8px 16px rgba(0,0,0,0.06)"
```

`sm` for cards at rest, `md` for hover lift, `lg` for modals, `xl` for dialogs over a scrim.

---

## 2. Component Patterns

**Do not duplicate these — extend them.**

### v1 primitives (`src/App.jsx`)

```jsx
<Chip label="LLM" active={capFilter==="LLM"} onClick={...} color={optionalAccentColor} />
<Badge label="Active" tone="success" size="sm" />          // sm | lg
<StageBadge stage="nursery" />                              // renders "Rooting"
<CountryBadge country="PH" size="sm" />                     // sm | lg
<ActiveFilterChip label="LLM" onRemove={...} color={...} icon={...} />
<ProjectImage project={project} width="100%" height={120} />
```

`Badge` tones: `neutral | success | danger | pending | info | accent`.

`ProjectImage` draws a gradient SVG cover from `COVER_COLORS[project.builtBy]`, the project's
initials, and its first `toolUsed` entry. It does **not** read stage or department colours.

`CountryBadge` sizes — `sm`: text 9px, flag 16×11 · `lg`: text 11px, flag 20×14.

### v2 primitives (`src/v2/ui.jsx`)

```jsx
<Badge label="Open" tone="warn" dot title="..." />   // adds: warn tone, dot, title
<Btn kind="primary" small onClick={...}>Save</Btn>   // primary | secondary | danger | ghost | onDark
<Card pad={18} onClick={...}>…</Card>                // hover lifts to shadow.md when clickable
<Table head={[…]} empty="No apps match." />          // + <Row onClick> for clickable rows
<Tabs tabs={[{id,label,count}]} value={tab} onChange={setTab} />
<Banner tone="danger" title="…">…</Banner>           // danger | pending | info | success
<Info text="What this field means" />                // hover/focus tooltip
<AppMark team="MPS" size={52} />                     // Grove sprout in the team's colour
<TeamChip team="MPS" />
<Signal label="Link check" value="Exposed" tone="danger" sub="…" />
<CycleStrip live={false} />                          // the revalidation strip, once per page
<PriorityBadge p="Critical" /> <ReviewBadge s="Approved" /> <AppId id="MPS-04" />
<GroveBackground />                                  // the fixed leaf background — once per root
```

Team colours come from `teamColor(team)` — a fixed map for known teams, and a stable hash for
unknown ones. Never assign a team colour by hand.

`kind="onDark"` is for the green header, where a white button on white would vanish.

### Header and menu (v2)

The header is one flat `kangkong600` — the same green the sprout in the logo is drawn in — across
both rows. No gradient, and no darker band behind the menu: the active item's own highlight
separates the rows. The logo is inverted, a white tile with a `kangkong600` sprout. On the green,
muted text is `kangkong200` and chrome is `rgba(255,255,255,…)`, never a mushroom token, which has
no contrast there.

The brand sits full width at 24px, in the window's corner. The menu sits in the centred 1252
column (`padding: 0 28px`) so it lines up with the cards and tables below. The two rows do not
share a left edge — that is deliberate.

The menu is grouped: **Your work** (myapps, queue, findings, dpo) · **The register** (register,
approved, dashboard) · **Manage** (admin), with `guide` pushed to the right as help. The map is
`NAV_GROUP` in `GroveV2.jsx` and is **presentation only** — the order inside `NAV` still decides
which view a role lands on (`access()` returns `nav[0]` as home). An id missing from `NAV_GROUP`
falls back to "Your work" rather than disappearing from the menu.

### Motion (`src/v2/motion.jsx`)

```jsx
<Motion />                       // the <style> tag with the keyframes — once per root
style={{ ...rise(120) }}         // entrance; the arg staggers a list
style={{ ...fade(0) }}           // entrance without the lift
style={{ ...sweep(220, 600) }}   // a bar drawing itself from its left edge
const n = useCountUp(value)      // a number that counts up, eased
```

Rules: the root element carries `className="gv2"`, which is what the reduced-motion reset is
scoped to — without it, nothing respects `prefers-reduced-motion`. Keep looping animation to one
thing per screen that genuinely means "look here"; everything else animates once on arrival.
Cap a stagger (`Math.min(i, 12) * 40`) so a long list doesn't crawl in.

### View mode switcher

Background `mushroom100`, `radius.md`, padding 2. Active: white bg + `shadow.sm` +
`kangkong600` text. Inactive: transparent + `mushroom500`.

---

## 3. Stages (v1)

```js
const STAGES = ["seedling","nursery","sprout","bloom","thriving"];
const STAGE_LABELS = {
  seedling:"Seedling", nursery:"Rooting", sprout:"Sprout", bloom:"Bloom", thriving:"Thriving",
};
const STAGE_DESC = {
  seedling:"Someone's building it", nursery:"Leadership review",
  sprout:"Readying to go live",     bloom:"Live & used", thriving:"Making an impact",
};
const STAGE_COLORS = {
  seedling: {bg:C.mushroom100,    text:C.mushroom600,    border:C.mushroom300,    dot:C.mushroom400},
  nursery:  {bg:C.mango100,       text:C.mango600,       border:C.mango500,       dot:C.mango500},
  sprout:   {bg:C.wintermelon100, text:C.wintermelon500, border:C.wintermelon400, dot:C.wintermelon400},
  bloom:    {bg:C.kangkong100,    text:C.kangkong600,    border:C.kangkong200,    dot:C.kangkong500},
  thriving: {bg:C.blueberry100,   text:C.blueberry500,   border:C.blueberry400,   dot:C.blueberry500},
};
```

- **`nursery` is the stored value; "Rooting" is only ever the label.** Never persist "Rooting".
- **`seed` is not a stage.** Seeds live in the Wishlist. A Project record never has `stage:"seed"`.
- Lifecycle (`active | inactive | discontinued | decommissioned`) is **separate** from stage.
- Never hardcode a stage in a form — use `form.stage`.

**Tier** is derived, never chosen: no backend → Tier 1 whatever the audience; backend + internal
→ Tier 2; backend + external/both → Tier 3; either answer missing → `null`, shown as Unclassified.

---

## 4. Department & Country

```js
const COUNTRY_MAP = {"sprout.ph":"PH", "sproutsolutions.io":"TH"};
```

`DEPT_COLORS` (`src/App.jsx:399`) and `COVER_COLORS` (`:982`) are fixed maps — use them, never
add an ad-hoc colour for a department.

Country is derived from the email domain at signup and is **immutable forever**. Never render a
control that edits it. An unrecognised domain is rejected at sign-in.

---

## 5. Roles

**Two DB roles only.** Everything else is a display label.

| Shown as | What it is | Can do |
|---|---|---|
| **Gardener** | any authenticated Sprout employee | submit/edit own Seed, upvote, claim, add/edit own Plant, move own Plant one stage |
| **Groundskeeper** | Project Support & DevOps (Raffy, Coleen, Nikki, Blaise) — **not a DB role**, ordinary users | same as Gardener |
| **Release Manager** | Belle Asis, Diane Litan — same DB row as Admin | approve/reject stage advancement |
| **Admin** | `profiles.is_admin = true` | everything, plus edit/delete anything and skip stages |

In v2 these map onto `secops | team_lead | admin | system_admin` in `reg_roles`, and any v1 admin
is a v2 Admin.

**System admin** carries everything Admin carries, plus the "view as" switcher, and is the only
role that can grant or remove itself. Enforced in the database, not only here: `reg_is_admin()`
returns true for a `system_admin` row, and the `reg_roles` insert/delete policies refuse a
`system_admin` row unless `reg_is_system_admin()`. In the app, read `ctx.isAdmin` (true for both)
or `ctx.isSysAdmin` (true for System admin only) — never `acc.held.includes("Admin")` on its own,
which silently excludes System admins.

**"View as" (live mode) is a preview, not a grant.** Only a real Admin is offered it; while it is
on, `ctx.actions` is a Proxy that refuses every call, and `ctx.previewing` is true. It changes the
menu and the page affordances, never what anyone may do — and it can reveal nothing, because the
client only holds what the signed-in person's own RLS returned. Never read `role`/`viewAs` to
decide whether something is allowed; read `isAdmin` / `isSecops` / `isLead`, which come from
`acc.held`, and let RLS have the final say.

**Check permissions before every mutation.** On failure: do not mutate, show the error, log it.
Silent failures are not acceptable. Enforce in Supabase RLS too, not only in React.

---

## 6. Anti-Patterns

| ❌ Don't | ✅ Do instead |
|---------|-------------|
| Emoji flags (🇵🇭 🇹🇭) | `<FlagSVG country="PH">` / `<CountryBadge>` |
| `<img>` or an external URL on a project card | `<ProjectImage project={…}>` — inline SVG only |
| Invent a colour, radius or shadow | take it from `DS` / `C` |
| `system-ui` alone | always `FF` (Rubik first) |
| Persist `"Rooting"` | persist `nursery`, label it "Rooting" |
| `stage: "seed"` on a project | seeds are Wishlist rows |
| Hardcode a stage in a form | `form.stage` |
| Mutate before a permission check | check, then mutate |
| `localStorage` / `sessionStorage` | React state. The Supabase SDK's own session is the one exception |
| Delete a fulfilled wish | mark it, keep it visible |
| Add `<>` stage buttons to the Board | drag-and-drop only |
| Edit `src/App.jsx` for a v2 change | v2 lives in `src/v2/` and must not import from `App.jsx` |

---

## 7. design-system-next MCP

**Not currently connected.** The token tables above are the fallback. If it is connected, call
`list_components` before building and `get_component` for each component used; its output
overrides this file for component-level detail.

```json
{ "mcpServers": { "design-system-next": { "command": "npx", "args": ["mcp-design-system-next@latest"] } } }
```
