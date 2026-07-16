# Shared Types

Pure TypeScript types matching the API contract. Imported by both `backend/` and `frontend/` via TypeScript path aliases (no build step, no workspace tooling).

- Backend `tsconfig.json`: `"paths": { "@shared/*": ["../shared/*"] }`
- Frontend `tsconfig.json`: `"paths": { "@shared/*": ["../shared/*"] }`

These types are the contract. If the backend changes a response shape, update this file first, then the implementation on both sides.
