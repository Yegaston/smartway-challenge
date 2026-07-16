# E2E tests — medical appointments (Turnos)

Playwright end-to-end suite that drives a real browser against the
[Next.js frontend](../frontend) and the [NestJS backend](../backend) to
validate the full user flow.

## What it covers

| # | User flow | File | Tag |
|---|---|---|---|
| 1 | `/turnos` loads with the filter bar and a default date range of today | `tests/slot-listing.spec.ts` | `@smoke` `@critical` |
| 2 | Date range, status, professional, and patient filters update the URL **and** the rendered list | `tests/filters.spec.ts` | `@critical` |
| 3 | Booking a reservation via the modal moves the slot `pendiente` → `reservado` and shows `1/5` | `tests/reservation-flow.spec.ts` | `@critical` |
| 4 | Capacity: 5 reservations succeed, 6th rejected (UI button disabled + API 409) | `tests/capacity.spec.ts` | `@critical` |
| 5 | Cancelling the last active reservation returns the slot to `pendiente` | `tests/cancellation.spec.ts` | `@critical` |
| 6 | Cancelling a whole slot moves it to `cancelado` and disables further actions | `tests/cancellation.spec.ts` | `@critical` |
| 7 | `/configuracion` persists changes to `autoUpdateHour` / `workStart` / `workEnd` | `tests/settings.spec.ts` | `@critical` |
| 8 | Status badges render in Spanish (`pendiente` / `reservado` / `realizado` / `perdido` / `cancelado`) | `tests/status-badges.spec.ts` | `@critical` |
| 9 | No-results empty state when filters match nothing | `tests/filters.spec.ts` | `@critical` |

13 tests in 7 files. Run time ≈ 30 s on a warm build.

## Requirements

- Node 22+
- `backend/` and `frontend/` checked out next to `e2e/` and already
  `npm install`'d.
- Chromium installed (Playwright downloads it on first run):
  ```bash
  npx playwright install chromium
  ```
- The backend and frontend should NOT be running before the tests start.
  `webServer` in `playwright.config.ts` boots both, and we use
  `reuseExistingServer: !IS_CI` so local re-runs are fast.

## Quick start

```bash
cd e2e
npm install
npx playwright install chromium   # one-time

# Run everything
npx playwright test

# Just the smoke test
npm run test:smoke
# → e2e/tests/slot-listing.spec.ts

# Open the HTML report after a run
npm run report

# UI / headed modes for debugging
npm run test:ui
npm run test:headed
```

## How the suite wires the two apps together

`playwright.config.ts` boots both apps via `webServer`:

- **Backend** — `npm run build && node dist/main.js` on `http://localhost:3001/api`.
  We avoid `npm run start:dev` (nest --watch) because the monorepo's
  `tsconfig.build.json` places compiled output under `dist/`, but
  `nest start --watch` cleans `dist/` and then races the actual
  `node dist/main` start, intermittently failing with
  `Cannot find module .../dist/main`. Building once and running the
  compiled entry point is deterministic.

- **Frontend** — `npm run dev` on `http://localhost:3000`. First navigation
  triggers a Next.js dev-mode compile, which is why the first test
  takes a few seconds.

`global-setup.ts` waits for `GET /api/health` to return `{ status: 'ok' }`,
then tries a few common test-reset endpoints (`POST /test/reset`,
`DELETE /slots`, etc.) and falls back to per-test isolation if none
are present (the backend doesn't currently expose a reset hook).

## Project structure

```
e2e/
├── fixtures/
│   └── test.ts                 # custom `test` with `api` and `apiCtx` fixtures
├── pages/
│   ├── turnos.page.ts          # /turnos Page Object Model
│   ├── configuracion.page.ts   # /configuracion Page Object Model
│   └── reservation-modal.page.ts
├── tests/
│   ├── slot-listing.spec.ts    # @smoke
│   ├── filters.spec.ts
│   ├── reservation-flow.spec.ts
│   ├── capacity.spec.ts
│   ├── cancellation.spec.ts
│   ├── settings.spec.ts
│   └── status-badges.spec.ts
├── utils/
│   ├── api.ts                  # typed ApiClient using ../shared/types
│   └── seed.ts                 # day helpers, unique tags, local time formatter
├── global-setup.ts             # health check + best-effort DB reset
├── playwright.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Test isolation

The backend uses `better-sqlite3` with `synchronize: true` on a file
DB (`backend/data.sqlite`) by default. There is no per-test DB reset
endpoint, so the suite uses three layers of isolation:

1. **Unique date offsets per test** — every test that mutates state
   picks a distinct `today + N` day (see `dayOffset(N)` in
   `utils/seed.ts`). This guarantees a fresh slot set per test.
2. **Unique patient names per test** — every reservation uses
   `uniquePatientTag()` (a base-36 timestamp + random suffix), so the
   list and search filters never collide.
3. **Settings are restored** — the settings test captures the original
   row in `beforeAll` and restores it in `afterAll`.

## What this suite expects from the backend / frontend

- **No auth** — none of the tests authenticate; the app has no
  authentication by design.
- **Spanish UI** — all visible text is asserted in Spanish
  (`pendiente`, `reservado`, `realizado`, `perdido`, `cancelado`,
  `Reservar`, `Cancelar turno`, `Cancelar reserva`, `Limpiar filtros`,
  etc.). A future i18n refactor will need to update these.
- **URL search params** — `from`, `to`, `status`, `professionalId`,
  `patient` (lowercase English enum for `status`).
- **Lazy slot generation** — the backend generates slots the first time
  they are queried for a given date range. The first GET in a test
  effectively seeds the day's slots, which is why the very first
  test takes a few seconds while Next.js compiles `/turnos`.

### Conventions the suite relies on (data-testid etc.)

| Element | data-testid / selector | Notes |
|---|---|---|
| Slot card | `data-testid="slot-card"` | One per card, no per-slot id — disambiguate by time + professional name |
| `Reservar` button | `data-testid="reservar-button"` | Inside a slot card |
| `Cancelar turno` button | `data-testid="cancelar-turno-button"` | Inside a slot card |
| Reservation list toggle | `data-testid="toggle-reservations"` | Inside a slot card |
| `Cancelar reserva` button | `data-testid="cancelar-reserva-button"` | One per reservation |
| Submit reservation | `data-testid="submit-reservation"` | Inside the modal |
| Confirm dialog button | `data-testid="confirm-button"` | The "Cancelar turno" confirmation |
| Save settings | `data-testid="save-settings"` | Inside the settings form |
| Filter inputs | `getByLabel('Desde' / 'Hasta' / 'Estado' / 'Profesional' / 'Paciente')` | Spanish labels via `<Label htmlFor="…">` |
| Modal inputs | `getByLabel('Nombre del paciente' / 'Email' / 'Teléfono')` | Same |

If the frontend changes any of these, the suite needs a matching
update. See `pages/turnos.page.ts`, `pages/configuracion.page.ts`, and
`pages/reservation-modal.page.ts` for the full locator surface.

## Tagging

Tests are tagged with `@smoke` and `@critical`. Filter runs by tag:

```bash
npx playwright test --grep @smoke
npx playwright test --grep @critical
```

## Known limitations

- No parallel execution (`workers: 1`, `fullyParallel: false`) — the
  SQLite file DB is shared. If/when the backend moves to a per-test
  in-memory DB (e.g. via `DB_IN_MEMORY=true`), bump this to > 1.
- The "realizado" / "perdido" status badge assertions in
  `status-badges.spec.ts` only run if the backend has slots in those
  states (which requires running the daily cron or seeding past slots).
  When no such slots exist, the assertions are vacuous but the test
  still passes.
- Tests are written against a specific frontend (the one in `../frontend`).
  A major UI refactor (component library change, redesign) will need
  matching POM updates.
