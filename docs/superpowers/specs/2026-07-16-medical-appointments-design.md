# Medical Appointments (Turnos) — Design

**Date:** 2026-07-16
**Status:** Approved (user approved Section 1 and requested implementation)

## Overview

A web app to list and manage medical appointment slots ("turnos") with filters. No authentication. Next.js frontend, NestJS backend, TypeORM with SQLite by default and Postgres via env var. UI in Spanish.

## Requirements (from challenge spec, clarified)

- List appointment slots with filters: status, professional, date range, patient name search.
- Statuses: `pending`, `reserved`, `done`, `missing`, `cancelled`.
- Slots are 30 minutes each; every 30-min block within working hours has one slot per professional; there are 2 professionals (seeded).
- Each slot has a **capacity of 5 simultaneous reservations** (group-session style).
- Reservations carry patient name + contact info (email, phone). No login.
- Slots can be cancelled (whole slot) and individual reservations can be cancelled.
- A slot that is past and unreserved becomes `missing` automatically.
- A slot that is past and reserved becomes `done` automatically.
- The UI can configure the hour of day at which the automatic status job runs.

## Architecture

```
challenge-smartway/
├── backend/     NestJS + TypeORM (SQLite default, Postgres via DATABASE_URL)
├── frontend/    Next.js (App Router) + TypeScript + Tailwind + TanStack Query
├── e2e/         Playwright end-to-end tests (full stack)
└── README.md    How to run both, env vars, design decisions
```

- Classic REST: NestJS exposes the API with Swagger docs at `/api/docs`; Next.js consumes it from client components with TanStack Query. Filters live in URL search params.
- Simple monorepo: two independent apps, each with its own `package.json`. No workspace tooling.
- DB: TypeORM `synchronize: true` (documented in README as a challenge simplification). `better-sqlite3` file DB by default; setting `DATABASE_URL` switches to Postgres.

## Data model

- **Professional** — `id`, `name`, `specialty`. Two seeded on first boot.
- **Slot** — `id`, `professionalId` (FK), `startsAt` (datetime), `status` (enum). Unique on `(professionalId, startsAt)`. Capacity is the constant `5`, not a column.
- **Reservation** — `id`, `slotId` (FK), `patientName`, `patientEmail`, `patientPhone`, `status` (`active` | `cancelled`), `createdAt`, `cancelledAt`.
- **Settings** — single row: `autoUpdateHour` (default `"20:00"`), `workStart` (`"09:00"`), `workEnd` (`"18:00"`). Working hours are read at generation time; changing them affects only days not yet generated.

## Slot state machine

```
pending ──1st active reservation──▶ reserved
reserved ──last active reservation cancelled──▶ pending
pending ──daily job (past)──▶ missing        (terminal)
reserved ──daily job (past)──▶ done          (terminal)
pending|reserved ──slot cancel──▶ cancelled  (terminal; cancels its active reservations)
```

Booking rules: only future slots in `pending`/`reserved` with fewer than 5 active reservations. All transition logic lives in one backend service so rules are testable in one place.

## API (global prefix `/api`)

| Method | Route | Behavior |
|---|---|---|
| GET | `/professionals` | List the professionals. |
| GET | `/slots?from&to&status&professionalId&patient` | Lazily generates slots for the requested date range (max 31 days), then returns slots with professional, active-reservation count, and reservations. `patient` matches reservation name/email/phone. |
| POST | `/slots/:id/reservations` | Body: `patientName`, `patientEmail`, `patientPhone`. 201 on success; 409 if full, past, or slot not bookable. Transactional with capacity check (pessimistic lock on Postgres; SQLite serializes writes). Sets slot to `reserved`. |
| PATCH | `/reservations/:id/cancel` | Cancels one reservation; if it was the slot's last active one and the slot is `reserved`, slot returns to `pending`. |
| PATCH | `/slots/:id/cancel` | Cancels the whole slot (`pending`/`reserved` → `cancelled`) and all its active reservations. |
| GET | `/settings` | Returns the settings row. |
| PATCH | `/settings` | Updates `autoUpdateHour` / `workStart` / `workEnd`. Re-registers the cron job dynamically via `SchedulerRegistry`. |

Validation with `class-validator` DTOs; errors returned as structured HTTP errors (400/404/409).

## Scheduled job

- On boot, read `autoUpdateHour` and register a daily cron via `@nestjs/schedule` `SchedulerRegistry`.
- On settings change, deregister + re-register at the new hour.
- Job body: `pending` slots with `startsAt < now` → `missing`; `reserved` slots with `startsAt < now` → `done`.

## Frontend (Spanish UI)

- `/` redirects to `/turnos`.
- **`/turnos`** — main list. Filter bar: date range (default today), status, professional, patient search — all reflected in URL search params. Slots shown grouped by day/time with professional, status badge (pendiente/reservado/realizado/perdido/cancelado), `X/5` occupancy, and actions: **Reservar** (modal form: name, email, phone), **Cancelar turno** (with confirmation), and expandable reservation list with per-reservation cancel.
- **`/configuracion`** — settings form: auto-update hour, working hours.
- Mutations invalidate queries via TanStack Query; errors surface as toasts; forms validate client-side and rely on server 4xx messages otherwise; empty states for no-results.

## Error handling

- Backend: DTO validation (400), not-found (404), business-rule conflicts such as slot full / past / not bookable (409) with descriptive Spanish messages the frontend can display directly.
- Frontend: toast on mutation failure, inline field errors on forms, disabled actions where state makes them invalid (e.g., no Reservar button on terminal slots).

## Testing

- **Backend (required):** Jest unit tests against in-memory SQLite for the core rules — booking capacity (5th ok, 6th rejected), booking past/cancelled slots rejected, reservation cancel returns slot to pending only when last active one, slot cancel cascades, daily job transitions (pending→missing, reserved→done, future slots untouched).
- **Frontend E2E (Playwright, required):** End-to-end tests that drive a real browser against a running backend + frontend to confirm the app works as a whole, and to give confidence to refactor after the first version.
  - Tool: `@playwright/test`. Tests live in `e2e/` at the repo root (full-stack).
  - Setup: Playwright `webServer` boots the backend (in-memory SQLite + seed) and the frontend. `globalSetup` truncates DB tables and re-seeds professionals + a small slot range so every run starts from a known state.
  - Critical user flows covered:
    1. `/turnos` loads with filter bar and default date range = today.
    2. Filters update URL search params and the list (status, professional, patient search, date range).
    3. Book a reservation via the modal → slot becomes `reserved`, `X/5` increments, reservation appears in expanded list.
    4. Capacity: 5th reservation succeeds, 6th rejected with visible error.
    5. Cancel a single reservation; cancelling the last active one returns the slot to `pending`.
    6. Cancel a whole slot → `cancelled`, all its reservations cancelled, cancel action disabled afterwards.
    7. `/configuracion` persists changes to `autoUpdateHour` / working hours.
    8. Status badges render in Spanish: pendiente / reservado / realizado / perdido / cancelado.
  - Tests use unique patient names per test (e.g. `e2e-<uuid>`) so they're order-independent.
  - No component/unit tests required for the frontend; correctness is carried by backend unit tests + e2e.

## Out of scope

Authentication, patient CRUD, notifications, pagination (queries are range-bounded), i18n framework (hardcoded Spanish strings), Docker, CI.
