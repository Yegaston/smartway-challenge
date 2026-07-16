# Backend — Medical Appointments (NestJS)

NestJS 10 + TypeORM API for the medical appointments app. Serves on port **3001** under the global prefix `/api`. SQLite by default (file `data.sqlite`); set `DATABASE_URL` to switch to Postgres.

## Quick start

```bash
npm install
npm run start:dev          # http://localhost:3001/api
```

On first boot the database is created from entities and two professionals are seeded (`Dra. María González`, `Dr. Juan Pérez`).

## Scripts

| Script | What it does |
|---|---|
| `npm run start:dev` | `ts-node` + `tsconfig-paths/register` — runs `src/main.ts` directly, honors the `@shared/*` path alias. |
| `npm run start:dev:watch` | `ts-node-dev` with auto-restart on file changes. |
| `npm run start:debug` | Same as `start:dev` but with the Node inspector on port 9229. |
| `npm run start` | `node -r tsconfig-paths/register dist/main` — runs the built output. |
| `npm run build` | `nest build` + flatten + `tsc-alias` + path-fix. See "Why the build pipeline is non-trivial" below. |
| `npm run start:prod` | `node dist/main` (no path registration — the build pipeline already rewrote the alias). |
| `npm test` | Jest unit tests against in-memory SQLite. |
| `npm run test:watch` | Jest in watch mode. |
| `npm run test:cov` | Jest with coverage. |

## Environment variables

| Var | Default | Description |
|---|---|---|
| `PORT` | `3001` | HTTP port. |
| `DATABASE_URL` | _unset_ | When set, switches the driver from SQLite to Postgres. Example: `postgres://user:pass@localhost:5432/turnos`. Without it a local `data.sqlite` file is used (auto-created). |
| `NODE_ENV` | _unset_ | Only affects log level (Nest default). |

## API

All routes are under `/api`. Swagger UI is at **`/api/docs`**.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/health` | Returns `{ status: "ok", timestamp }`. |
| `GET` | `/api/professionals` | List professionals. |
| `GET` | `/api/slots?from&to&status&professionalId&patient` | Lazy-generates 30-min slots in the range, returns with `professional`, `activeCount`, `reservations`. `from`/`to` are inclusive date strings (`YYYY-MM-DD`). Max range 31 days. |
| `POST` | `/api/slots/:id/reservations` | Body: `{ patientName, patientEmail, patientPhone }`. 201 on success, 409 with Spanish message on rejection. |
| `PATCH` | `/api/slots/:id/cancel` | Cancels the whole slot and cascades to all its active reservations. |
| `PATCH` | `/api/reservations/:id/cancel` | Cancels a single reservation. Slot returns to `pending` if it was the last active one. |
| `GET` | `/api/settings` | Returns the singleton settings row (auto-created on first read). |
| `PATCH` | `/api/settings` | Updates `autoUpdateHour` / `workStart` / `workEnd`. Re-registers the daily cron if `autoUpdateHour` changed. |

### Spanish error messages

- Slot full: `El turno ya tiene 5 reservas activas.`
- Slot past: `No se puede reservar un turno que ya pasó.`
- Slot not bookable: `El turno no está disponible para reservar.`
- Slot not found: `Turno no encontrado.`
- Reservation not found: `Reserva no encontrada.`

## State machine

All transitions live in `SlotsService` and `ReservationsService`.

```
pending   ──1st active reservation──▶ reserved
reserved  ──last active reservation──▶ pending
pending   ──daily job, past──▶ missing  (terminal)
reserved  ──daily job, past──▶ done     (terminal)
pending|reserved ──slot cancel──▶ cancelled (terminal; cascades to active reservations)
```

## Slot generation

- 30-min blocks between `settings.workStart` and `settings.workEnd` (default `09:00`–`18:00`).
- Idempotent: unique index on `(professionalId, startsAt)` + `INSERT OR IGNORE` (SQLite) / `ON CONFLICT DO NOTHING` (Postgres via TypeORM's `orIgnore()`).
- Generated lazily on the first `GET /api/slots?from&to` for that day. Future calls re-use existing rows.

## Scheduled job

- Reads `settings.autoUpdateHour` (default `20:00`) on boot.
- Registers a daily cron at `0 <minute> <hour> * * *` (server local time) via `@nestjs/schedule`'s `SchedulerRegistry`.
- Body: `pending` slots with `startsAt < now` → `missing`; `reserved` slots with `startsAt < now` → `done`.
- On `PATCH /api/settings`, if `autoUpdateHour` changed, the cron is deregistered and re-registered at the new time.

## Database

- `synchronize: true` (documented simplification; in production this would be migrations).
- `better-sqlite3` by default; `pg` when `DATABASE_URL` is set.
- Capacity is the constant `5` (`SLOT_CAPACITY` in `shared/types.ts`), not a column.
- Unique constraint on `slots(professionalId, startsAt)` to make lazy generation idempotent.
- Unique constraint on `professionals(name)` to make seeding idempotent.

## Project layout

```
backend/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── config/typeorm.config.ts
│   ├── professionals/   # entity + module + service + controller
│   ├── slots/           # entity + service (state machine, lazy gen) + controller + DTOs + tests
│   ├── reservations/    # entity + service (transactional booking/cancel) + controller + DTOs
│   ├── settings/        # entity + service (re-registers cron) + controller + DTOs
│   └── infrastructure/  # health + seed
├── scripts/
│   ├── flatten-dist.js  # post-build helper (see below)
│   └── fix-shared-paths.js
├── package.json
├── tsconfig.json
├── tsconfig.build.json
└── README.md
```

### Why the build pipeline is non-trivial

`shared/types.ts` lives one level above `backend/`. Using the documented `@shared/*` path alias in source, then compiling with `tsc`, would put compiled output under `dist/backend/src/...` and `dist/shared/...`. The build runs:

1. `nest build` — emits to `dist/backend/src/...` and `dist/shared/...`.
2. `scripts/flatten-dist.js` — flattens `dist/backend/src/...` (and any leftover `dist/backend/`) into `dist/`, preserving the `dist/shared/` (the compiled workspace types).
3. `tsc-alias -p tsconfig.build.json` — rewrites `@shared/types` imports in the compiled JS to relative paths.
4. `scripts/fix-shared-paths.js` — corrects the relative path produced by `tsc-alias` (which was computed against the pre-flatten layout) to the new `../shared/types` it needs at runtime.

The result: `npm run start:prod` works (`node dist/main`), and the dev flow (`npm run start:dev`) doesn't need any of this because `ts-node` honors the path alias directly.

## Testing

`npm test` runs `src/slots/slots.service.spec.ts` — 12 cases covering:

1. 5 reservations OK, 6th rejected (`ConflictException`).
2. Past slot rejected.
3. Cancelled / done / missing slot rejected (parameterized).
4. Cancelling last active reservation returns slot to `pending`.
5. Cancelling a non-last reservation leaves slot `reserved`.
6. Slot cancel cascades to all active reservations.
7. Daily job: `pending` past → `missing`, `reserved` past → `done`, future untouched.
8. Lazy generation: calling `list` twice for the same range does not create duplicates.
9. Patient filter matches name / email / phone against active reservations.
10. Date range > 31 days is rejected (`BadRequestException`).

The test setup uses `better-sqlite3` with `database: ':memory:'` and seeds the two professionals in `beforeEach`.
