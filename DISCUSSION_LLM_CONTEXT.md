# DISCUSSION LLM CONTEXT — Campus Reservation System

> You are my university project discussion tutor. Explain the project using the
> actual source code and the evidence in this document. Teach me from the
> overall architecture down to individual classes, methods, and important
> lines of code. Explain why each design decision was made, how components
> communicate, and how every design pattern is used in a real workflow.
> Never invent implementation details. If something is missing or unverified,
> explicitly say so.

## Project overview
Campus Facilities & Equipment Reservation System — students/faculty/staff book
campus buildings→rooms→equipment with eligibility checks, approvals, waitlists,
check-in, notifications, calendar and utilization reports.

## Stack
- Backend: Node.js + Express 4 + TypeScript, `mssql`/`msnodesqlv8` (Windows
  Auth, ODBC 17), bcryptjs, jsonwebtoken, zod, swagger-ui-express.
- Frontend: React 18 + TypeScript + Vite 5 + Tailwind + React Router 6 + Axios.
- DB: SQL Server `CampusReservationDB` on `DESKTOP-4QSLVGF\SQLEXPRESS`,
  24 tables + 3 views, Windows Integrated Security.
- Monorepo: npm workspaces, ONE root `node_modules`.

## Architecture
Modular monolith, feature-based. `backend/src/modules/{auth,users,trainings,
eligibility,resources,reservations,approvals,waitlist,calendar,notifications}`
each with controller/service/repository/dto/routes as needed.
`backend/src/shared/` holds middleware (auth, rbac, validate), errors,
utils (jwt, password, response, asyncHandler), services (notification),
patterns (observer, proxy, state, strategy). DB singleton in
`database/db.ts`. Frontend `src/pages/*` + `components/{Layout,ui}.tsx` +
`context/AuthContext.tsx` + `services/api.ts`.

## Key files
- `backend/src/app.ts` — route registration, CORS, Swagger, error handler.
- `backend/src/database/db.ts` — Singleton pool + `query()`/`transaction()`.
- `backend/src/shared/middleware/{auth,rbac,validate}.middleware.ts`.
- `modules/eligibility/services/eligibility.service.ts` — structured
  eligibility (training, duration, notice, advance days, approval flag).
- `modules/resources/services/{resource.service,resource-builder,
  resource-composite}.ts`.
- `modules/reservations/{services/repository/controller}` — overlap check
  inside `UPDLOCK, HOLDLOCK` transaction; idempotency keys.
- `modules/approvals/services/{approval.service,approval-chain}.ts`.
- `modules/waitlist/services/waitlist.service.ts` — FIFO offers (15 min),
  subscribes to `reservation.cancelled`.
- `modules/calendar/services/calendar-adapter.ts` — mock provider + ICS.
- `shared/services/notification.service.ts` — in-app notifications.

## Flows
- **Auth:** register→bcrypt hash→JWT(roles+permissions in payload);
  `authenticate` middleware loads user; `requirePermission(key)` enforces RBAC.
- **Reservation:** POST /reservations → `reservationProxy.create` →
  EligibilityService → Strategy.validate → repository.create (transaction:
  UPDLOCK conflict check → INSERT → history) → status APPROVED or
  PENDING_APPROVAL (+approval steps) → notification.
- **Approval:** student request → steps FACULTY(1)→ADMIN(2); each decision
  runs ApprovalChain (sequence→role handlers); final approve → reservation
  APPROVED; reject → REJECTED + notification.
- **Waitlist:** join → WAITING by QueuePosition; on cancel, Observer emits
  event → offerNext() → OFFERED+expiry+notification → accept re-enters
  reservationProxy → new reservation; decline/expire → next candidate.
- **Check-in:** POST /checkins (reservationId or qrToken) → CheckIns row +
  status CHECKED_IN. No-show endpoint → NO_SHOW + notification.
- **Reports:** `/reports/utilization` aggregates real reservations
  (booked count/minutes, cancellations, no-shows) per resource.

## Nine patterns (all real)
Singleton(db.ts), Builder(resource-builder.ts), Composite(resource-composite.ts),
Proxy(shared/patterns/proxy.ts → eligibility gate), Adapter(calendar-adapter.ts),
Strategy(shared/patterns/strategy.ts → per-type validation), State(state.ts →
status transitions), Chain of Responsibility(approval-chain.ts), Observer
(observer.ts eventBus → waitlist/notifications).

## Verified evidence
Backend `tsc` build PASS; frontend `vite build` PASS; `db:test` PASS;
live API tests: 409 duplicate email, 401 bad login, 403 RBAC, 422 ineligible,
201 reservation, 409 overlap (also 2 parallel creates → one wins),
PENDING_APPROVAL→APPROVED via 2 steps, waitlist OFFERED→ACCEPTED→reservation,
check-in→CHECKED_IN, no-show→NO_SHOW, utilization report real data.

## Known limitations
Mock calendar provider; forgot-password placeholder (no SMTP); offer expiry
lazy (on read, no scheduler); times stored UTC; no automated tests suite
(verification was manual API testing).
