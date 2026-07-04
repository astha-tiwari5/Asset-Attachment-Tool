# Society Maintenance Tracker

A full-stack residential society management platform where residents can raise and track maintenance complaints, admins manage them through a structured workflow, and everyone stays informed via a notice board and email notifications.

## Features

- **Resident portal** — register, log in, raise complaints (with category, description, optional photo), and track status history with a timeline view
- **Admin dashboard** — view all complaints, filter by category/status/date, set priority (Low/Medium/High), update status (Open → In Progress → Resolved)
- **Complaint history** — every status/priority change is recorded as an immutable log entry with actor, timestamp, and optional note
- **Overdue detection** — complaints open beyond a configurable threshold (default 3 days) are automatically flagged and surfaced at the top of the admin view
- **Notice board** — admins can post notices and pin important ones; important notices trigger email alerts to all residents
- **Email notifications** — residents are notified by email when their complaint status changes or an important notice is posted
- **Dashboard analytics** — stat cards for total complaints by status, category breakdown, and overdue count

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | pnpm workspaces |
| Runtime | Node.js 24, TypeScript 5.9 |
| Frontend | React + Vite + Tailwind CSS + shadcn/ui |
| Backend API | Express 5 |
| Database | PostgreSQL + Drizzle ORM |
| Auth | JWT (bcryptjs + jsonwebtoken) |
| File uploads | Multer (local disk storage) |
| Email | Nodemailer (SMTP) |
| Validation | Zod + drizzle-zod |
| API codegen | Orval (generates hooks/schemas from OpenAPI spec) |
| Build | esbuild |

## Project Structure

```
├── lib/
│   ├── api-spec/          # OpenAPI spec (source of truth for API contract)
│   │   └── openapi.yaml
│   └── db/
│       └── src/schema/    # Drizzle table definitions
│           # users, complaints, complaint_history, notices, system_config
├── artifacts/
│   ├── api-server/
│   │   └── src/
│   │       ├── routes/    # auth, complaints, notices, dashboard
│   │       └── lib/       # auth.ts (JWT), email.ts (Nodemailer), overdue.ts
│   └── society-tracker/
│       └── src/
│           ├── pages/     # login, register, resident/dashboard, admin/dashboard, admin/notices
│           └── lib/auth.ts # token management
```

## Getting Started

### Prerequisites

- Node.js 24+
- pnpm
- PostgreSQL database

### Setup

1. Clone the repository
   ```bash
   git clone <your-repo-url>
   cd <repo-folder>
   ```

2. Install dependencies
   ```bash
   pnpm install
   ```

3. Copy the environment file and fill in values
   ```bash
   cp .env.example .env
   ```

4. Push the database schema
   ```bash
   pnpm --filter @workspace/db run push
   ```

5. Run the API server
   ```bash
   pnpm --filter @workspace/api-server run dev
   ```
   The server runs on `http://localhost:5000`.

### Useful commands

| Command | Purpose |
|---|---|
| `pnpm --filter @workspace/api-server run dev` | Run the API server (port 5000) |
| `pnpm run typecheck` | Typecheck across all packages |
| `pnpm run build` | Typecheck + build all packages |
| `pnpm --filter @workspace/api-spec run codegen` | Regenerate API hooks/Zod schemas from the OpenAPI spec |
| `pnpm --filter @workspace/db run push` | Push DB schema changes (dev only) |

> After changing anything in `lib/*`, run `pnpm run typecheck:libs` before typechecking artifacts. Re-run `codegen` after every OpenAPI spec change.

## Environment Variables (`.env.example`)

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/society_tracker

# Auth
JWT_SECRET=change-this-to-a-long-random-string

# Email (SMTP via Nodemailer)
SMTP_USER=your-email@example.com
SMTP_PASS=your-smtp-password
```

> If `JWT_SECRET` is not set, it defaults to a hardcoded dev value — always set this in production.

## Seed Credentials (for testing)

| Role | Email | Password |
|---|---|---|
| Admin | admin@society.com | password123 |
| Resident | john.doe@example.com | password123 |
| Resident | priya.sharma@example.com | password123 |

## API Documentation

The full API contract is defined in [`lib/api-spec/openapi.yaml`](lib/api-spec/openapi.yaml), which is the single source of truth. Frontend API hooks and Zod validation schemas are auto-generated from this spec via Orval.

Main route groups (in `artifacts/api-server/src/routes/`):

- **`auth`** — register, login, JWT issuance
- **`complaints`** — create, list, filter, update status/priority, view history
- **`notices`** — create, list, pin, delete
- **`dashboard`** — aggregate stats (by status, by category, overdue count)

## Database Schema

Defined via Drizzle ORM in `lib/db/src/schema/`:

- **`users`** — resident/admin accounts, role-based access
- **`complaints`** — category, description, photo URL, current status, priority
- **`complaint_history`** — append-only ledger; every status/priority change creates a new row with `actor`, `timestamp`, and optional `note`
- **`notices`** — notice board entries, with an `important` (pinned) flag
- **`system_config`** — configurable values, e.g. overdue threshold in days (default: 3)

## System Design Notes

- **Complaint history model:** Uses an append-only ledger (`complaint_history` table) rather than mutating the complaint row. Every status or priority change inserts a new record with actor, timestamp, and note — giving a complete, auditable timeline per complaint.
- **Overdue detection:** Computed at query time rather than stored: `now - createdAt > threshold_days AND status != 'resolved'`. The threshold itself is configurable via the `system_config` table and cached in memory per server restart.
- **Photo handling:** Uploads are handled by Multer with local disk storage under `artifacts/api-server/uploads/`, served at `/api/uploads/*`. The complaint's `imageUrl` field stores the relative path.
- **Notification flow:** Email notifications (via Nodemailer/SMTP) fire asynchronously and are non-blocking — the API responds immediately to the client, and any email delivery errors are only logged, not surfaced to the user.
- **Auth:** JWT-based, issued on login/register, stored client-side in `localStorage` under the key `smt_token`, and wired into generated API hooks via `setAuthTokenGetter`.

## License

Add your license here.
