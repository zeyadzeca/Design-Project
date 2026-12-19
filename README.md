# Campus Facilities & Equipment Reservation System

Full-stack reservation platform for campus buildings, rooms, and equipment.
React + TypeScript + Vite frontend, Express + TypeScript modular monolith backend,
SQL Server (`CampusReservationDB`) via `mssql`/`msnodesqlv8` with Windows Authentication.

## Repository structure

- `frontend/` — React + Vite + Tailwind client (feature pages under `src/pages`).
- `backend/` — Express + TypeScript modular monolith.
  - `backend/src/modules/` — auth, users, trainings, eligibility, resources,
    reservations, approvals, waitlist, calendar/reports, notifications.
  - `backend/src/shared/` — middleware, errors, utils, design patterns.
- `database/` — migrations and seed scripts.
- `docs/` — architecture, UML, and design-pattern documentation.

## Prerequisites (Windows)

- Node.js 18+ and npm
- SQL Server Express with `CampusReservationDB` already created
  (server `DESKTOP-4QSLVGF\SQLEXPRESS`, Windows Authentication)
- ODBC Driver 17 for SQL Server installed

## Database

The app connects to the existing `CampusReservationDB`. Do **not** recreate it.
Non-destructive migration applied: `database/migrations/001_performance_indexes.sql`.

Backend `.env` (already configured locally; see `backend/.env.example`):

```
PORT=4000
DB_SERVER=DESKTOP-4QSLVGF\SQLEXPRESS
DB_DATABASE=CampusReservationDB
DB_TRUSTED_CONNECTION=true
DB_TRUST_SERVER_CERTIFICATE=true
DB_DRIVER=ODBC Driver 17 for SQL Server
JWT_SECRET=<secret>
SEED_ADMIN_PASSWORD=ChangeMe!123
```

Verify connectivity:

```
cd backend
npm run db:test     # prints "SQL Server connection successful"
npm run db:seed     # seeds roles/permissions/admin if missing (idempotent)
```

## Run the apps

Dependencies are managed once at the repo root via npm workspaces
(single `node_modules`):

```
npm install            # installs backend + frontend deps (run once)

npm run dev:backend    # backend on http://localhost:4000
npm run dev:frontend   # frontend on http://localhost:5173 (proxies /api -> :4000)
```

Or individually: `cd backend && npm run dev` / `cd frontend && npm run dev`.
Production build: `npm run build` (root) builds both.

API docs (Swagger UI): http://localhost:4000/api/docs · Health: `GET /api/health`

## Demo accounts

- Admin: `admin@campus.edu` / `ChangeMe!123` (all permissions)
- Student: register any account from the UI, or use an existing test user.

## Feature summary

- **Auth/RBAC**: register, login (bcrypt + JWT), profile, user management,
  roles STUDENT/FACULTY/STAFF/ADMIN, server-side permission checks.
- **Trainings & eligibility**: training catalog, user assignments/expiry,
  resource rules (required training, max duration, notice, advance days,
  approval flag) with structured eligibility results.
- **Resources**: BUILDING → ROOM → EQUIPMENT hierarchy, CRUD, features,
  operating hours (ISO day 1=Mon..7=Sun), maintenance periods, search/filter.
- **Reservations**: availability check, create/update/cancel, idempotency keys,
  conflict prevention inside a SQL transaction with UPDLOCK/HOLDLOCK,
  operating-hours and maintenance validation, history, check-in (manual/QR token).
- **Approvals**: multi-stage chain (Chain of Responsibility), approve/reject with history.
- **Waitlist**: FIFO queue, leave waitlist, automatic slot offers on
  cancellation (Observer), 15-minute offer expiry, accept/decline.
- **Check-in/no-show**: manual or QR-token check-in (sets CHECKED_IN),
  no-show marking with notification.
- **Calendar/reports**: day/week/month grouped event views, ICS export,
  mock-provider import (Adapter), utilization/cancellation/no-show reports.
- **Notifications**: in-app notifications for reservation lifecycle events.

## Design patterns (all used in real flows)

| Pattern | Where |
|---|---|
| Singleton | `backend/src/database/db.ts` — single shared connection pool |
| Proxy | `shared/patterns/proxy` — `reservationProxy` gates booking behind auth + eligibility |
| Composite | `modules/resources/.../resource-composite` — recursive building/room/equipment tree |
| Builder | `modules/resources/.../resource-builder` — validated resource construction |
| Strategy | `shared/patterns/strategy` — per-resource-type reservation validation |
| State | `shared/patterns/state` — reservation status transition rules |
| Chain of Responsibility | `modules/approvals/services/approval-chain` — approval steps |
| Observer | `shared/patterns/observer` — `eventBus` drives waitlist offers/notifications |
| Adapter | `modules/calendar` — external calendar provider adapter (mock provider) |

## Verified test results (this checkout)

- `npm run build` (backend & frontend): pass
- `db:test`: SQL Server connection successful
- Auth: register/login OK; duplicate email → 409; bad password → 401;
  missing token → 401; student → admin endpoint → 403
- Resources: tree, CRUD, features, operating hours (PUT), maintenance
  create/cancel, filtered search — all return real DB data
- Reservations: create APPROVED, idempotent retry returns same record,
  overlapping slot → 409 CONFLICT, back-to-back allowed,
  missing required training → 422 RESERVATION_INELIGIBLE with reasons
- Waitlist: join on occupied slot → OFFERED after cancellation → ACCEPTED
  creates a new reservation
- Check-in: manual check-in on APPROVED reservation OK
- Calendar events, ICS export path, utilization report: return real data
- Notifications: created for confirm/cancel events

## Known limitations

- Calendar import uses a documented mock provider (no external credentials).
- Password reset is a placeholder workflow (no email infrastructure).
- No-show marking is time/status based; there is no automated scheduler.
- Times are stored/returned in UTC; the UI displays raw values.

## Tests
```
cd backend && npm test      # 16 pattern/behavior tests (no database needed)
```
See `DESIGN_PATTERNS_INDEX.md` and `TESTING_REPORT.md`.
