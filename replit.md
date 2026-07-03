# Society Maintenance Tracker

A full-stack residential society management app where residents can file maintenance complaints and admins manage them, with role-based dashboards, email notifications, and a notice board.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Seed Credentials

- **Admin:** `admin@society.com` / `password123`
- **Resident:** `john.doe@example.com` / `password123`
- **Resident:** `priya.sharma@example.com` / `password123`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + shadcn/ui
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: JWT (bcryptjs + jsonwebtoken), stored in localStorage as `smt_token`
- File uploads: multer (local disk storage at `artifacts/api-server/uploads/`)
- Emails: Nodemailer (configure SMTP_USER/SMTP_PASS env vars)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/db/src/schema/` — Drizzle table definitions (users, complaints, complaint_history, notices, system_config)
- `artifacts/api-server/src/routes/` — Express route handlers (auth, complaints, notices, dashboard)
- `artifacts/api-server/src/lib/` — auth.ts (JWT), email.ts (Nodemailer), overdue.ts
- `artifacts/society-tracker/src/pages/` — React pages (login, register, resident/dashboard, admin/dashboard, admin/notices)
- `artifacts/society-tracker/src/lib/auth.ts` — token management (localStorage key: `smt_token`)

## Architecture decisions

- JWT auth stored in localStorage; `setAuthTokenGetter` wires it into generated API hooks automatically
- Complaint overdue detection is computed at query time (not stored): `now - createdAt > threshold_days AND status != resolved`
- Complaint history uses a ledger model (append-only `complaint_history` table) — every status/priority change creates a new row with actor and timestamp
- File uploads use local multer storage served at `/api/uploads/*`; imageUrl stored as `/api/uploads/<filename>`
- Email notifications fire asynchronously (non-blocking) — server responds immediately and email errors are only logged

## Product

- Residents can register, file complaints (with optional photo), and view their complaint history with a timeline modal
- Admins see a dashboard with stat cards (Open/In Progress/Overdue/Resolved), filterable complaint table with overdue highlighting, and a detail panel to update status/priority/notes
- Notices board with pinned "important" notices visible to all authenticated users; admins can post and delete notices
- Important notices trigger email notifications to all residents

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Run `pnpm run typecheck:libs` after any schema change in `lib/*` before typechecking artifacts
- Re-run codegen (`pnpm --filter @workspace/api-spec run codegen`) after every OpenAPI spec change
- `JWT_SECRET` env var controls token signing — defaults to a hardcoded dev value if not set
- Overdue threshold is stored in `system_config` table (default: 3 days); cached in memory per server restart

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
