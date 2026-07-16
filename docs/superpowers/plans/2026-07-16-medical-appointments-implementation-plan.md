# Medical Appointments — Implementation Plan

**Date:** 2026-07-16
**Source spec:** [`2026-07-16-medical-appointments-design.md`](../specs/2026-07-16-medical-appointments-design.md)
**Status:** Ready to execute

---

## TL;DR

We are building a small full-stack app to manage medical appointment slots ("turnos") with filters. Two independent apps live side by side in a simple monorepo: a **NestJS + TypeORM** backend and a **Next.js + shadcn/ui** frontend, plus a **Playwright** E2E suite that drives the full stack from a real browser. Three specialized sub-agents (backend, frontend, QA) work **in parallel** once the API contract is agreed and the monorepo skeleton exists. The frontend can move against a typed mock while the backend is still cooking, which is what makes true parallelism possible.

---

## Architecture in plain English

Before assigning work, here are the key concepts the three agents need to share. None of this is deep — it's the shape of the system.

### 1. Simple monorepo, two independent apps

```
challenge-smartway/
├── backend/   NestJS + TypeORM    (port 3001)
├── frontend/  Next.js App Router  (port 3000)
├── e2e/       Playwright tests    (boots both servers)
└── README.md
```

Each app has its own `package.json` and its own `node_modules`. No workspace tooling (no Nx, no Turborepo, no pnpm workspaces). The trade-off: slightly more duplication, but **each agent can work in its own folder without stepping on the others** and there is zero cross-build complexity.

### 2. The "slot" is the heart of the system

A **Slot** = one 30-minute block for one professional. There are 2 professionals and working hours of 09:00–18:00, so each day produces 18 slots per professional = 36 slots/day. The total number of slots is potentially huge, so we don't pre-generate them. Instead, the backend **lazily generates** slots the first time the frontend asks for a date range (max 31 days). After that they live in the database.

Each slot has a **capacity of 5 simultaneous reservations** — this is a constant, not a column. It's a "group session" style: multiple patients can book the same time slot with the same doctor.

### 3. The state machine (the part that gets tested the most)

A slot moves through these states:

```
pending ──first reservation──▶ reserved ──last reservation cancelled──▶ pending
   │                              │
   │  (daily cron, past)          │  (daily cron, past)
   ▼                              ▼
missing (terminal)            done (terminal)

pending | reserved ──slot cancel──▶ cancelled (terminal, cascades to active reservations)
```

**Why this matters for parallelization:** all these transitions live in **one backend service** (`SlotsService`). That service is the single source of truth for the business rules, and it has a comprehensive Jest unit-test suite. The frontend never has to reason about the state machine — it just calls the API and renders what comes back. The QA agent never has to test the state machine in the browser — it trusts the unit tests and only verifies the *visible behavior* in the UI (badges, disabled buttons, error toasts).

### 4. Database: SQLite by default, Postgres optional

TypeORM with `synchronize: true` (auto-creates tables from entities) — this is a **documented challenge simplification**. By default the backend uses a local `better-sqlite3` file. If you set the `DATABASE_URL` env var, it switches to Postgres. This means:
- Local dev and E2E tests: zero setup, just `npm run start`.
- Production: set `DATABASE_URL` to a Postgres connection string.

The booking endpoint uses a **transaction with pessimistic lock** on Postgres (and SQLite serializes writes anyway) so two concurrent reservations can't both squeeze into the 5th seat.

### 5. Scheduled job: a single cron, re-registered when settings change

A daily job runs at a configurable hour (default 20:00) and transitions past slots: `pending → missing` and `reserved → done`. When the user changes the hour in `/configuracion`, the backend **deregisters and re-registers the cron** at the new time via NestJS's `SchedulerRegistry`. No restart needed.

### 6. URL is the source of truth for filters

On the frontend, every filter (date range, status, professional, patient search) is reflected in the URL as a search param. This means:
- Links are shareable.
- Back/forward buttons work as expected.
- Refresh keeps the same view.
- The frontend is essentially a **view layer over the URL state** — TanStack Query is the data layer, search params are the state layer.

### 7. The API contract is the contract

The full API is already specified in the design doc (7 routes, all under `/api`). The frontend and the QA agent both depend on this contract. **No agent can change it without updating the others.** This is why Phase 0 below is short but non-negotiable.

---

## The three sub-agents

| Agent | Skill loaded | Owns | Does NOT touch |
|---|---|---|---|
| **backend-engineer** | `nestjs-best-practices` | `backend/**` — entities, services, controllers, DTOs, scheduled job, Jest unit tests, Swagger, seed | `frontend/`, `e2e/` |
| **frontend-engineer** | `next-best-practices` | `frontend/**` — pages, components, shadcn/ui, TanStack Query hooks, forms, URL state | `backend/`, `e2e/` |
| **qa-engineer** | `playwright-best-practices` | `e2e/**` — Playwright config, Page Object Models, fixtures, spec files, `globalSetup` (DB reset + seed) | `backend/`, `frontend/` |

Each agent reads the design spec first. The QA agent does not start writing tests until the backend and frontend are runnable, but **sets up infrastructure in parallel** while they scaffold.

---

## Phased execution plan

The key insight: **the API contract is agreed up front (it's already in the design spec), so backend and frontend can scaffold in parallel against a typed mock**, and the QA agent can build its infrastructure in parallel with both.

### Phase 0 — Foundation (sequential, ~30 min, you or one agent)

**Goal:** the repo has a skeleton everyone can work inside.

- Create the three top-level folders: `backend/`, `frontend/`, `e2e/`.
- Add a root `README.md` with how to run both apps, env vars, and the design decision log.
- Optionally add a tiny `shared/` folder with TypeScript types matching the API DTOs (Professional, Slot, Reservation, Settings). Both agents can import from it.
- Initialize git in each subfolder only if not already (here it's already a single repo).

**Exit criteria:** `ls backend frontend e2e` shows three folders; the design spec is the only thing that needs to exist for the agents to start.

---

### Phase 1 — Parallel scaffolding (all 3 agents, ~1–2 hours)

This is where parallelism starts. All three agents work **simultaneously** in their own folder. The contract is the spec, so they can move without blocking each other.

| Agent | What it does in parallel |
|---|---|
| **backend-engineer** | `nest new` inside `backend/`, install TypeORM + `better-sqlite3` + `class-validator` + `@nestjs/schedule` + `@nestjs/swagger` + `jest`. Create feature modules (`professionals/`, `slots/`, `reservations/`, `settings/`, `shared/`). Define entities. Wire Swagger. Add a healthcheck route. Set up Jest with in-memory SQLite. |
| **frontend-engineer** | `create-next-app` inside `frontend/` with TypeScript, Tailwind, App Router. `npx shadcn@latest init`. Install TanStack Query. Add the route skeleton: `/` → redirect to `/turnos`, `app/turnos/page.tsx`, `app/configuracion/page.tsx`. Create the API client with a **typed mock** (in-memory fixtures matching the API contract) so screens render before the backend exists. |
| **qa-engineer** | `npm init` Playwright in `e2e/`. Write `playwright.config.ts` with a `webServer` block that boots `backend/` and `frontend/` (in-memory SQLite + a known seed). Write `globalSetup.ts` that truncates tables and re-seeds 2 professionals + a small slot range. Create base Page Object Models (`TurnosPage`, `ConfiguracionPage`, `ReservationModal`) with stub methods. Add a smoke spec that just visits `/turnos` and asserts it renders. |

**Why this works in parallel:** the backend hasn't built routes yet, the frontend hasn't integrated yet, but the **QA infrastructure doesn't need either to be done** — it just needs them to be runnable. By the end of Phase 1, the QA agent has a working `npx playwright test` that boots both apps and runs a single passing smoke test.

**Exit criteria:** `npm run start:dev` works in `backend/` (even if it only returns a healthcheck), `npm run dev` works in `frontend/` (mocked data renders), and `npx playwright test` in `e2e/` runs the smoke test green.

---

### Phase 2 — Implementation (all 3 agents, ~3–5 hours)

Still parallel, but now the work is meatier. The backend and frontend converge on the real contract; the QA agent starts writing real specs.

| Agent | What it does |
|---|---|
| **backend-engineer** | Implements the full API: `SlotsService` (state machine + lazy generation + capacity), `ReservationsService` (transactional booking + cancel), `SettingsService` (re-registers cron via `SchedulerRegistry`), seed script (2 professionals on first boot). Spanish error messages. **Comprehensive Jest unit tests** for every state transition and capacity rule. |
| **frontend-engineer** | Replaces the mock with real API calls via TanStack Query. Builds the filter bar bound to URL search params, the slot list with Spanish status badges, the reservation modal, the cancel confirmations, the settings form, toast notifications, empty states. |
| **qa-engineer** | Writes the full E2E suite in parallel against the running stack: slot listing + filters, reservation creation, capacity enforcement (5 ok, 6 rejected), reservation cancel, slot cancel cascade, settings persistence, Spanish badge labels, validation errors, empty states. Each test uses a unique patient name (`e2e-<uuid>`) so they're order-independent. |

**Coordination point (lightweight, async):** the backend and frontend agents don't need to sync if the contract is stable. The QA agent is the **integration witness** — if a contract is wrong, E2E tests fail, the responsible agent fixes it. No meetings.

**Exit criteria:** all 7 API routes are implemented with tests; the frontend renders every flow; the E2E suite is green.

---

### Phase 3 — Integration hardening (all 3 agents converge, ~1 hour)

The QA agent's E2E suite is now the integration test. The agents iterate in short cycles:

- QA runs the full suite, reports failures.
- Backend fixes if it's a server-side issue.
- Frontend fixes if it's a UI / data-shape issue.
- Repeat until green.

**Exit criteria:** all 8 critical user flows from the design spec pass, in any order.

---

### Phase 4 — Polish & handoff (sequential, ~30 min)

- Backend: README section on env vars, Swagger URL, the `synchronize: true` trade-off.
- Frontend: README section on `NEXT_PUBLIC_API_URL`, how to point at a deployed backend.
- Root README: top-level run instructions (`npm install` in each folder, then start each).
- Smoke check: `git clone`, follow the README, both apps start, `/turnos` loads, one reservation is created, E2E suite passes.

---

## Visual timeline

```
        Phase 0    Phase 1            Phase 2                Phase 3    Phase 4
        (30m)      (1-2h)             (3-5h)                 (1h)       (30m)
        ─────      ─────────────────   ─────────────────────  ─────      ─────
human   ████       ·                  ·                      ·          ·        (you)
backend ·          ████████████       ████████████████████   ████       ·        (1)
front  ·          ████████████       ████████████████████   ████       ·        (1)
qa     ·          ████████████       ████████████████████   ████       ████     (1)
                                                                        
parallelism ──────────────────────┬───────────────────────────────────┬──────
                                  ↑ Phase 1: full 3-way                ↑ Phase 3: convergence
```

Wall-clock estimate with the 3 agents working fully in parallel from Phase 1 onward: **~6–8 hours of agent time, ~4–5 hours of wall-clock**.

---

## What each agent delivers

### backend-engineer
- Working `npm run start:dev` in `backend/` hitting SQLite.
- All 7 endpoints under `/api` with Swagger at `/api/docs`.
- Seed of 2 professionals on first boot.
- Daily cron registered via `SchedulerRegistry`, re-registered on settings change.
- Jest unit tests covering: capacity (5 ok / 6 rejected), booking past/cancelled slots rejected, reservation cancel returns slot to `pending` only when last, slot cancel cascades, daily job transitions.
- Spanish error messages in 400/404/409 responses.

### frontend-engineer
- Working `npm run dev` in `frontend/` talking to the backend.
- `/turnos` with filter bar, slot list, status badges in Spanish, reservation modal, cancel confirmations.
- `/configuracion` with settings form bound to `/settings`.
- All filters in URL search params; back/forward works.
- TanStack Query with proper invalidation on mutations.
- Toast errors and inline form errors.
- Empty states.

### qa-engineer
- `e2e/playwright.config.ts` with `webServer` booting both apps and in-memory SQLite.
- `e2e/globalSetup.ts` truncates tables and seeds known state.
- Page Object Models in `e2e/pages/`.
- Specs covering all 8 critical flows from the design spec.
- `npx playwright test` exits 0 from a clean checkout.
- All tests use unique `e2e-<uuid>` patient names for order independence.

---

## Risk register

| Risk | Likelihood | Mitigation |
|---|---|---|
| API contract drift between backend and frontend | Medium | Contract is the spec; QA's E2E suite catches drift; no agent changes routes/types without telling the others. |
| Capacity race condition (two concurrent bookings both squeeze into the 5th seat) | Medium | Transactional booking with pessimistic lock on Postgres; SQLite serializes writes. Backend unit test covers the concurrent case. |
| Lazy slot generation creates duplicates if the same range is requested twice | Low | Unique index on `(professionalId, startsAt)`; generation is idempotent. |
| Time-zone bugs in the cron job | Medium | Backend stores datetimes in UTC; cron runs in the same TZ the app runs in; document this in the README. |
| Frontend mocks diverge from real backend responses | Medium | Both reference the same shared types (Phase 0); QA's E2E catches divergence the moment the frontend switches off the mock. |
| Playwright `webServer` flakiness on first boot (backend not ready when frontend loads) | Medium | `webServer` with `reuseExistingServer`, `timeout: 120_000`, and the backend's `/api/professionals` as a readiness check. |

---

## Definition of done

The implementation is done when **all** of these are true:

- [ ] A fresh clone, after following the root README, can run both apps with two commands.
- [ ] `/turnos` lists slots with default date range = today, with all 4 filter types.
- [ ] Booking a reservation increments occupancy and flips the slot to `reserved` on the first one.
- [ ] The 5th reservation succeeds; the 6th is rejected with a visible Spanish error.
- [ ] Cancelling the last active reservation returns the slot to `pendiente`.
- [ ] Cancelling a slot cancels all its active reservations and disables the action.
- [ ] `/configuracion` persists changes to `autoUpdateHour`, `workStart`, `workEnd`.
- [ ] All status badges render in Spanish (pendiente / reservado / realizado / perdido / cancelado).
- [ ] `npx jest` in `backend/` is green; coverage of the state machine and capacity rules is comprehensive.
- [ ] `npx playwright test` in `e2e/` is green for all 8 critical flows.
- [ ] No `any` types in API contracts; both sides use the shared types.
- [ ] No Docker, no CI, no auth, no i18n framework, no pagination (all per design spec out-of-scope).

---

## Out of scope (per design spec, do not add)

- Authentication, patient CRUD, notifications.
- Pagination (queries are date-range-bounded).
- i18n framework (UI strings hardcoded in Spanish).
- Docker, CI/CD pipelines.
- Frontend component/unit tests (correctness carried by backend unit tests + E2E).
