# Business Assistant — Project Guide

Multi-tenant business operations platform. .NET 8 microservices backend (Clean Architecture + CQRS, following the pattern in `/Users/boki/Zepp/Zepp.WebApp`), Flutter mobile app (white-label, feature-based), Angular web app (not yet built out).

The goal is to extend existing patterns, not invent new ones. See `README.md` for local run instructions (Docker, database, secrets).

Detailed rules live in `.claude/rules/` and load automatically when you work on matching files. Read the one for the part
you work in before changing anything there:

| Part | Rules |
|---|---|
| `apps/backend/` | `.claude/rules/backend.md`, tests: `.claude/rules/backend-tests.md` |
| `apps/mobile/` | `.claude/rules/mobile.md`, tests: `.claude/rules/mobile-tests.md` |
| `apps/web/` | `.claude/rules/web.md` (incl. tests); plan: `docs/web-dashboards-plan.md` |

---

## How to work

Every code task follows the same loop:

1. **Plan** — state assumptions and a short plan. If something is unclear or has more than one reading, stop and ask.
2. **Implement + tests** — delegate to the owning dev agent (`backend-dev` / `mobile-dev` / `web-dev`). It writes the code **and** its
   tests, builds, runs the tests and fixes failures before reporting.
3. **Review** — run the matching reviewer (`backend-reviewer` / `mobile-reviewer` / `web-reviewer`) on the uncommitted diff.
4. **Fix** — send blocker and should-fix findings back to the dev agent; it fixes them and re-runs the tests.
   Nits: list them for the user, fix only if trivial. Re-review only if the fixes were substantial.
5. **Report** — what changed, tests added and their results, what the reviewer found and what was done with each finding,
   anything left open.

Rules for the loop:
- A change in backend and a client (mobile/web): backend first (endpoint + its tests), then the client against the real contract, then the reviewers.
- Skip agents only for changes with no code: docs, comments, config text. Say that you skipped them.
- Integration tests need Docker. If it is off, say so in the report — never present tests as passing when they did not run.
- Never commit or push unless the user asks.
- Minimum code that solves the task. Touch only what the task needs. Match existing style. Remove only what your own change made unused.

## Agents (`.claude/agents/`)

| Agent | Edits | Use for |
|---|---|---|
| `backend-dev` | `apps/backend/**` | Identity, Business, Gateway, shared — code, migrations, tests |
| `mobile-dev` | `apps/mobile/**` | Flutter app — screens, cubits, API services, translations, tests |
| `backend-reviewer` | nothing | reviewing the backend diff |
| `mobile-reviewer` | nothing | reviewing the mobile diff |
| `web-dev` | `apps/web/**` | Angular workspace — shared lib, super_admin_dashboard, tenant_admin_dashboard, tests |
| `web-reviewer` | nothing | reviewing the web diff |

## Skills (`.claude/skills/`)

Backend: `/new-use-case`, `/new-tenant-entity`, `/new-event`. Mobile: `/new-mobile-screen`.

---

## Cross-cutting notes

- Backend and mobile both isolate Azure Blob Storage per tenant (one container per tenant, `tenant-{tenantId}`) — see `README.md`'s "Blob Storage & Secrets" section for the full local setup.
- When either layer's established pattern doesn't fit a new requirement (e.g. needing a shared `Shared.Presentation.IEndpoint`, needing a message bus, needing a new tenant isolation mechanism), **surface the tradeoff and ask before deciding unilaterally** — these are exactly the kind of cross-cutting architectural choices that should stay a joint decision, not something silently changed mid-task.
- Backend HTTP responses are the mobile app's contract: adding fields is safe; renames, removals and type changes need both sides changed together.
