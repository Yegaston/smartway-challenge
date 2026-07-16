# Medical Appointments (Turnos)

A small full-stack app to list and manage medical appointment slots ("turnos") with filters. No authentication. UI in Spanish.

## Structure

```
challenge-smartway/
├── backend/   NestJS + TypeORM (SQLite default, Postgres via DATABASE_URL) — port 3001
├── frontend/  Next.js (App Router) + shadcn/ui + TanStack Query              — port 3000
├── e2e/       Playwright end-to-end tests (boots both servers)
├── shared/    TypeScript types shared by backend and frontend
└── docs/      Design spec and implementation plan
```

Two independent apps, each with its own `package.json`. No workspace tooling.

## Quick start

In three terminals:

```bash
# 1) Backend
cd backend
npm install
npm run start:dev

# 2) Frontend
cd frontend
npm install
npm run dev

# 3) E2E (boots both servers automatically)
cd e2e
npm install
npx playwright test
```

Open:
- App: <http://localhost:3000/turnos>
- API: <http://localhost:3001/api>
- Swagger: <http://localhost:3001/api/docs>

## Environment variables

| Var | Where | Default | Description |
|---|---|---|---|
| `PORT` | backend | `3001` | Backend HTTP port |
| `DATABASE_URL` | backend | _unset_ | If set, switches from SQLite to Postgres. Without it, a local `data.sqlite` file is used. |
| `NEXT_PUBLIC_API_URL` | frontend | `http://localhost:3001/api` | Base URL the browser uses to call the backend. |

## Design decisions

- **TypeORM `synchronize: true`** — auto-creates tables from entities. This is a documented challenge simplification; in a real production app you'd use migrations.
- **SQLite by default, Postgres optional** — local dev and E2E tests need zero setup. Set `DATABASE_URL` to switch.
- **Capacity is a constant (`5`), not a column** — group-session style, multiple patients per slot.
- **Lazy slot generation** — slots are created the first time a date range is requested (max 31 days). After that they live in the DB.
- **Daily cron** — past `pending` slots become `missing`, past `reserved` slots become `done`. The hour is configurable in `/configuracion` and the cron is re-registered on every settings change via `SchedulerRegistry`. No restart needed.
- **URL is the source of truth for filters** — every filter is reflected in the URL as a search param. Links are shareable, back/forward works.
- **Spanish UI strings are hardcoded** — no i18n framework (out of scope).
- **No auth, no Docker, no CI** — all per design spec out-of-scope.

See [`docs/superpowers/specs/2026-07-16-medical-appointments-design.md`](docs/superpowers/specs/2026-07-16-medical-appointments-design.md) for the full design and [`docs/superpowers/plans/2026-07-16-medical-appointments-implementation-plan.md`](docs/superpowers/plans/2026-07-16-medical-appointments-implementation-plan.md) for the implementation plan.
