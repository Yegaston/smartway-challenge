# Frontend — Turnos

Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query.

Spanish UI, no auth, no i18n framework.

## Stack

- **Next.js 15** (App Router, TypeScript)
- **Tailwind CSS 3** + shadcn/ui patterns
- **TanStack Query 5** for server state
- **date-fns 4** with `es` locale
- **zod 4** + **react-hook-form** for validation
- **sonner** for toasts
- **lucide-react** for icons

## Run

```bash
cd frontend
npm install
npm run dev
```

The app starts on http://localhost:3000 and redirects `/` to `/turnos`.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the dev server on port 3000. |
| `npm run build` | Production build. |
| `npm run start` | Run the production build on port 3000. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run `tsc --noEmit`. |

## Environment variables

| Var | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api` | Base URL the browser uses to call the backend. Must be reachable from the browser, not from the dev server. |

Copy `.env.example` to `.env.local` to override.

## Layout

```
frontend/
├── app/
│   ├── layout.tsx            # Root layout with Providers + AppHeader
│   ├── providers.tsx         # QueryClientProvider + Toaster
│   ├── page.tsx              # / → redirect to /turnos
│   ├── globals.css           # Tailwind base + shadcn theme tokens
│   ├── not-found.tsx         # 404
│   ├── global-error.tsx      # Top-level error boundary
│   ├── turnos/
│   │   ├── page.tsx          # Server entry; wraps client view in Suspense
│   │   └── turnos-view.tsx   # Client view: filter bar + slot list
│   └── configuracion/
│       ├── page.tsx          # Server entry; wraps client view in Suspense
│       └── configuracion-view.tsx  # Settings form
├── components/
│   ├── ui/                   # shadcn primitives (button, input, dialog, …)
│   ├── app-header.tsx        # Top nav between /turnos and /configuracion
│   ├── status-badge.tsx      # Spanish status badge
│   └── turnos/
│       ├── filter-bar.tsx
│       ├── slots-list.tsx
│       ├── slot-reservations.tsx
│       ├── reservation-modal.tsx
│       └── confirm-dialog.tsx
└── lib/
    ├── utils.ts              # cn helper
    └── api/
        ├── client.ts              # fetch wrapper, ApiError
        ├── use-professionals.ts
        ├── use-slots.ts           # useSlots + useCancelSlot
        ├── use-reservations.ts    # useCreateReservation + useCancelReservation
        └── use-settings.ts        # useSettings + useUpdateSettings
```

## Notes

- Filters are reflected in URL search params (`from`, `to`, `status`, `professionalId`, `patient`) and are shareable. Patient search is debounced 300 ms.
- All API calls go through TanStack Query. Mutations invalidate the relevant queries on success.
- Server errors with Spanish `message` are surfaced directly as toasts and inline form errors.
- The Spanish status labels live in `shared/types.ts` (`SLOT_STATUS_LABELS`).
- Capacity is a constant (`SLOT_CAPACITY = 5` from shared types).
- The default date range is "today" — applied in `turnos-view.tsx` when the URL is missing `from`/`to`.

## Data flow

1. The server page (`app/turnos/page.tsx`) is a Server Component that renders a Suspense fallback.
2. Inside the Suspense boundary, `TurnosView` (a Client Component) reads URL search params, holds the local debounced search input, and triggers TanStack Query hooks.
3. Mutations call the API; on success they invalidate the slots query and on error they toast the backend's Spanish `message`.
4. `useSearchParams` forces this layout because Next.js 15 bails out of static rendering whenever a client component reads search params; wrapping in Suspense gives a sensible loading state.

## Decisions

- **Tailwind v3** (not v4) — keeps the shadcn theme variables in a familiar `tailwind.config.ts` and avoids the v4 CSS-first config migration.
- **shadcn components are vendored**, not generated via the CLI. The CLI requires an interactive init; the files here are byte-equivalent to what `shadcn add` would produce.
- **date-fns locale: `es`** — used for the day headers in the slot list.
- **Query stale time: 30 s** — slots/settings can change after mutations; 30 s is short enough to feel fresh but long enough to avoid a refetch on every navigation.
- **API error extraction** — handles both NestJS's default `{ message: "string" }` shape and class-validator's `{ message: ["msg1", "msg2"] }` shape; joined to a single Spanish string.
