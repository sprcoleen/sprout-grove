# Grove — Intent and Features

**Product:** Grove (SproutAIGarden)
**Live URL:** https://grove.sprout.solutions
**Owner:** Belle Asis · Sprout Product Team
**Last reviewed:** 2026-12-01, against `master` @ `a93b7d1`

This is the plain-language overview: why Grove exists and what it does today.
For the rules behind each feature see [PRD.md](PRD.md); for how it is built see
[TECHNICAL.md](TECHNICAL.md).

---

## 1. Intent

### The problem

AI projects at Sprout were being built everywhere and tracked nowhere:

1. **Duplicate effort** — two teams solving the same problem with no way to find each other.
2. **No governance** — tools touching payroll or customer data shipped without anyone reviewing auth, data sensitivity, or where the data was being sent.
3. **Invisible good work** — useful internal tools stayed inside one team.

### What Grove is for

Grove is the single shared record of every AI initiative across Sprout's
Philippines (PH) and Thailand (TH) offices, from a one-line idea to a production
system with a sign-off trail. It is meant to do four things:

| Goal | How Grove serves it |
|---|---|
| **Make work visible** | Every idea and project is listed, searchable and attributed to a builder and team |
| **Prevent duplication** | Overlap detection at creation, related-project matching, and an "I'm working on something similar" signal |
| **Govern in proportion to risk** | A tier derived from two questions decides how much review a project needs. Low-risk projects move freely; projects with a backend or external users go through a release review |
| **Lower the barrier to contribute** | Anyone can post an idea without building it, and anyone can claim an idea someone else posted |

### The garden metaphor

| Term | Meaning |
|---|---|
| **Seed** | An idea. No builder required |
| **Plant** | A project someone is actually building |
| **Gardener** | Any Sprout employee who owns or builds a project |
| **Groundskeeper** | Project Support & DevOps — helps projects get hosted and go live |
| **Release Manager / Admin** | Reviews releases, moderates records |
| **Approver** | Leadership / ExCom — signs off at the Rooting gate |
| **Tool Shed** | Where infrastructure support requests are tracked |

### What Grove is deliberately not

- Not a project management tool. Delivery work stays in Jira; Grove links to it.
- Not a hosting platform. It records where a project resides; it does not deploy it.
- Not realtime. Users refresh to sync.
- Not multi-tenant. Two email domains, two countries; adding a third is a product decision.

---

## 2. The model in one page

**Seeds** live in the Seeds view and have no stage. **Plants** always sit at exactly
one of five stages:

| Stage | Meaning | What gates the way out |
|---|---|---|
| **Seedling** | Someone's building it | Tier must be classified |
| **Rooting** (`nursery` in the DB) | Leadership review | An approver's decision — entry is by submission form only |
| **Sprout** | Readying to go live | Security & data classification complete; Tier 2/3 need an approved release review |
| **Bloom** | Live and used | Tier 2/3 need a second approved release review |
| **Thriving** | Making an impact | — |

**Tier** is derived, never set by hand:

| Has a backend? | Target users | Tier | Consequence |
|---|---|---|---|
| No | any | **1 — Static / Internal** | Hosted on Markup by the owner; no release review |
| Yes | internal | **2 — Internal App** | Sprout Vercel / Azure; IS / ExCom approval; release review before Bloom and Thriving |
| Yes | external or both | **3 — External-Facing** | As Tier 2, plus full sign-off, DPO / privacy review, and an automatic Jira ticket on review submission |

If either question is unanswered the project is **Unclassified** and cannot leave Seedling.

---

## 3. Features

### 3.1 Access and identity

- Google SSO, locked to `@sprout.ph` (PH) and `@sproutsolutions.io` (TH). Any other domain is signed straight back out with an error.
- Country is derived from the email domain at first login and never changes.
- Admins are listed in `src/config/roles.js` and synced to `profiles.is_admin` on login.
- First-time welcome modal with shortcuts to plant a seed or add a project; can be dismissed permanently.
- Profile modal: your projects, seeds you posted, seeds you claimed, and role badges.
- Deep links (`?view=`, `?project=`) with working browser back / forward.

### 3.2 Overview

The landing dashboard.

- **Pipeline funnel** — live counts of seeds and of plants at each stage; each stage opens the Garden board filtered to that stage.
- **Your projects** — your own plants, with a warning on any not updated in 30+ days.
- **Momentum feed** — recent activity (projects added, stages moved, seeds planted and fulfilled, approvals, release reviews). Deletion events are hidden from this feed.
- **Project spotlight** — rotates through a random set of projects every 12 seconds; pauses on hover.
- **Seeds to claim** — the three most-upvoted unclaimed seeds.
- **Builder spotlight** — the most active builders over the last 7 days.
- **Top tools** and **tier breakdown** across all projects.

### 3.3 Garden

The directory of every plant, in four layouts:

| Layout | What it shows |
|---|---|
| **Stages** | Projects grouped under collapsible stage headings |
| **Directory** | Card grid with generated SVG thumbnails |
| **List** | Sortable table — Project, Stage, Tier, Resides, Builder, Country, Built For, Created, Updated |
| **Board** | Kanban by stage; drag-and-drop to move a project |

- **Search** across name, description, team and builder.
- **Filters** — department, stage, builder, country, tier — shown as removable chips.
- **Tier cards** above the list double as filters, including Unclassified.
- **Resides** column shows where a project is hosted: production hosting, then declared hosting, then the demo link's hostname (marked as inferred).
- **Staleness** — projects with no update in 30+ days are flagged; plant illustrations wilt.
- **Board rules** — no arrow buttons, drag only. Rooting cannot be entered by drag. Seedlings with both a prototype and a deck are marked ready for Rooting.
- **Detail side panel** — summary, collaborators, notes, related projects, and the "I'm working on something similar" button.

### 3.4 Seeds

The idea backlog.

- **Plant a seed** in three steps — the idea ("A way to … so that …"), the case (why, and who it's for), review.
- **Upvote** ("I need this") — once per person.
- **Claim** an unclaimed seed to build it; unclaim it if plans change.
- **Mark ready for review** once a claimed seed has been built, so it can be promoted into the Garden — offered only to the claimer or an admin.
- **Fulfilled seeds stay visible forever**, linked to the plant that fulfilled them.
- Stats bar (waiting, now growing, fulfilled, total demand), filter by claimed / unclaimed, sort by votes or recency.

### 3.5 Adding a project

- Quick start: name, team, who it's for, and the two tier questions. The tier is shown before you commit.
- **Overlap detection** — an AI check compares the new project against existing ones and prompts you to connect with that builder instead of starting from scratch.
- **AI summary** — generates a project description from the problem / what was built / what's better now answers.
- New projects are announced to Google Chat.

### 3.6 Project detail page

One page per project, organised by stage so builders only fill in what the current stage needs:

| Tab | What it captures |
|---|---|
| **Seedling** | Basics, the story (problem, what was built, what's better), tier classification |
| **Rooting** | Approver selection and submission for leadership review |
| **Sprout** | Tech stack, hosting, auth, database, security & data classification |
| **Bloom** | Production environment |
| **Thriving** | Impact notes |

- Validation errors link straight to the tab that needs fixing.
- **Automatic risk warnings** — "Privacy review needed" when sensitive data is sent to an external AI provider; "Access control warning" when a project is externally accessible without auth.
- Collaborators, progress notes, milestones (stamped on every stage move), related projects, linked Jira tickets.
- Staleness warning for the owner.
- Request deletion (see 3.10).

### 3.7 Rooting review (leadership gate)

- The builder picks an approver and submits; the project moves to Rooting.
- The approver receives an email with one-click **approve / reject** links — no login needed to decide.
- Approved projects advance to Sprout. Rejected ones return to Seedling with feedback shown to the builder, who can revise and resubmit.
- Builders can withdraw a pending submission.

### 3.8 Release review (stage gate)

- Applies to Tier 2 and 3 before Bloom, and again before Thriving.
- Lifecycle: not requested → pending → approved / rejected.
- Submitting emails the Release Manager; the decision emails the builder. A failed email never blocks the state change.
- Tier 3 submissions also open a Jira ticket automatically.
- An approval is consumed by the move it unlocks — the next gate needs a fresh review.
- Admins bypass the gate.

### 3.9 Tool Shed (infrastructure support)

- **Request Setup Support** from a project: choose request types (GitHub setup or migration, Vercel or Azure setup and migration, database migration, domain change, other), pick a Groundskeeper as assignee, and preview the ticket before it is filed.
- Creates a Jira ticket in project `DEV` with label `Src-Grove`, and notifies Google Chat.
- **Live Jira board** in four columns — To Do, In Progress, For Checking, Done — plus Rooting review tickets.
- Ticket status syncs back to the project page on load; tickets deleted in Jira are hidden.

### 3.10 Deletion

- Nobody deletes directly from the UI. Owners and admins file a **deletion request** with a reason.
- An admin approves or denies it; only approval performs the delete.
- Fulfilled seeds cannot be deleted at all.

### 3.11 Admin dashboard

Admin-only, three tabs:

| Tab | Purpose |
|---|---|
| **Needs Attention** | Projects that are unclassified, stale (30+ days), or both — grouped by creator |
| **Deletions** | Pending and resolved deletion requests |
| **Audit** | All projects, filterable by unclassified, pending release review, or security-flagged |

- **Nudge emails** — select projects and send their creators a reminder; one email per creator covering all of their projects, with editable templates for classification, staleness, or both.
- **Security flags** — external access with no auth; sensitive data sent to an external AI provider.
- **CSV export** of every project with its stack and security answers.

### 3.12 Help and guidance

- **Guide** tab — the process flow from Seed to Thriving, with what each stage requires.
- **Help panel** — FAQ, plus a feedback board where anyone can file a report or ask a question, upvote others', and admins can resolve them.
- **About** modal.
- In-app notifications with an unread badge.

### 3.13 Integrations and operations

| Integration | Used for |
|---|---|
| **Jira** | Support tickets, Tier 3 release tickets, the Tool Shed board, status sync |
| **Email (Gmail)** | Rooting approval requests, release review submissions and decisions, admin nudges |
| **Google Chat** | New-project and support-request announcements; daily health check result |
| **Supabase edge functions** | AI summary, overlap detection |
| **Read-only projects API** | `GET /api/grove-projects` for external consumers. Requires an `x-api-key` header; filters by country, stage and tier; returns public fields only — no emails or admin flags |
| **Health check** | `GET /api/health` pings the database. A daily Vercel cron keeps Supabase from pausing, and a Google Apps Script posts the daily result to Google Chat |

---

## 4. Who can do what

| Action | Gardener | Approver | Admin |
|---|---|---|---|
| Post, upvote, claim a seed | ✅ | ✅ | ✅ |
| Add a plant; edit and move their own | ✅ | ✅ | ✅ |
| Move between adjacent stages only, subject to the gate | ✅ | ✅ | — |
| Decide a Rooting review | ❌ | ✅ | ✅ |
| Edit or move anyone's plant, skip stages, bypass the gate | ❌ | ❌ | ✅ |
| Approve a release review or a deletion | ❌ | ❌ | ✅ |
| Change anyone's country | ❌ | ❌ | ❌ |

Permissions are checked in the UI before every mutation and enforced again by
Supabase row-level security. Known gaps between the two are listed in
[NEXT-STEPS.md](NEXT-STEPS.md) §P0.

---

## 5. Out of scope

Realtime sync · scheduled database jobs · error monitoring (Sentry) · Slack / Teams
integration · mobile-specific layouts.

---

*Keep this current: when a feature ships or a rule changes, update the matching
section here in the same commit.*
