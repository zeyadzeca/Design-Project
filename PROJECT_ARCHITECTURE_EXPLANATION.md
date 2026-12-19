# Project Architecture Explanation

## Overview
Campus Facilities & Equipment Reservation System — a full-stack app letting
STUDENT/FACULTY/STAFF/ADMIN users browse campus resources, check eligibility,
reserve time slots, route approvals, join waitlists, check in, and view
calendar/utilization reports.

## High-level
```
React SPA (Vite, :5173) ──axios /api──> Express API (:4000)
                                          │  auth → rbac → zod validate
                                          ▼
                          modules/* controllers → services → repositories
                                          │            ▲
                                          ▼            │ design patterns
                                    shared/patterns, middleware, utils
                                          │
                                          ▼
                          db.ts Singleton pool ──> SQL Server CampusReservationDB
                                          (msnodesqlv8, Windows Auth, ODBC 17)
```

## Backend layering (per module)
- **routes** — Express router; `authenticate` + `requirePermission` +
  `validateBody/Query` (zod) + `asyncHandler` wrapping.
- **controllers** — thin; map req→service→`success()` envelope.
- **services** — business logic + pattern orchestration (proxy, strategy,
  state, chain, observer, builder, composite).
- **repositories** — parameterized SQL only; transactions where needed.
- **dto** — zod schemas = single source of validation.

## Module map
| Module | Responsibility |
|---|---|
| auth | register/login/me/profile, JWT, bcrypt |
| users | admin user CRUD, roles, status |
| trainings | catalog + user training assignments/expiry |
| eligibility | rules engine → structured eligibility result |
| resources | hierarchy CRUD, features, hours, maintenance |
| reservations | availability, CRUD, overlap tx, check-in, no-show |
| approvals | requests, steps, chain decisions, history |
| waitlist | FIFO queue, offers, accept/decline/leave |
| calendar | events, ICS export, mock import, utilization |
| notifications | in-app notification list/read |

## Frontend
`src/App.tsx` routes (public auth pages; protected `Layout` shell with
sidebar/topbar); `context/AuthContext` stores JWT+user, exposes
`hasPermission`; `services/api.ts` single Axios instance (base
`VITE_API_URL`, Bearer interceptor, error normalization); `pages/*` one per
feature; `components/ui.tsx` shared primitives (Card, Button, Badge, tables).

## Cross-cutting
- **Errors:** `AppError` + central `errorHandler` → consistent JSON errors.
- **Response:** `success()/paginated()` helpers.
- **Config:** `config/index.ts` singleton from env (`.env`, never committed
  secrets beyond local dev defaults).
- **Docs:** Swagger generated from `config/openapi.ts` at `/api/docs`.

## Data flow example (booking)
`POST /api/reservations` → authenticate → requirePermission → zod →
`reservationProxy.create` → EligibilityService → Strategy.validate →
`reservationRepository.create` (transaction: conflict SELECT UPDLOCK →
INSERT → ReservationHistory) → APPROVED|PENDING_APPROVAL → approval steps
or notification → `{success,data}`.
