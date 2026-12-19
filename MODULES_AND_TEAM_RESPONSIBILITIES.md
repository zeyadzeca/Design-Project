# Modules & Team Responsibilities

Six-member split mapped to actual code. Each member owns a vertical slice:
routes → controller → service → repository → dto.

## Member 1 — Auth, Users, Trainings, Eligibility
- `modules/auth` — register (bcrypt), login (JWT), me, profile update,
  forgot-password placeholder; duplicate-email → 409.
- `modules/users` — admin list/detail/update/status/roles.
- `modules/trainings` — catalog CRUD + assign completed/expired training.
- `modules/eligibility` — rules (required training, max minutes, min notice,
  max advance days, requires approval) + `checkEligibility()` returning
  `{eligible, reasons[], rules[]}`.
- Patterns: Singleton (db pool), Proxy (`reservationProxy` gates bookings).

## Member 2 — Resource Catalog
- `modules/resources` — BUILDING→ROOM→EQUIPMENT hierarchy CRUD + status,
  features, operating hours (ISO 1–7, closed days), maintenance periods,
  search/filter/sort/pagination, `/tree`.
- Patterns: Composite (`ResourceNode` tree), Builder (`ResourceBuilder`
  fluent + validate).

## Member 3 — Reservations & Availability
- `modules/reservations` — availability endpoint, create/update/cancel,
  my/all lists, history, check-in (id or QR token), no-show.
- Concurrency: `UPDLOCK, HOLDLOCK` tx; overlap `Start<ReqEnd AND End>ReqStart`;
  idempotency keys; Strategy per resource type; State transitions.

## Member 4 — Approvals
- `modules/approvals` — auto-created request+steps (student→FACULTY→ADMIN),
  pending list, decide (APPROVED/REJECTED), history via getActions.
- Pattern: Chain of Responsibility (`SequenceApprovalHandler` →
  `RoleApprovalHandler`).

## Member 5 — Waitlist, Check-in, Notifications
- `modules/waitlist` — join/leave/my/get/respond; FIFO offers with 15-min
  expiry; `expireOffers()` lazy sweep; accept reuses `reservationProxy`.
- `shared/services/notification.service.ts` + `modules/notifications` —
  in-app notifications for all lifecycle events.
- Pattern: Observer (`eventBus`; `reservation.cancelled` → offerNext).

## Member 6 — Calendar, Reports, Integration
- `modules/calendar` — events, ICS export, mock-provider import (Adapter),
  `/reports/utilization` (booked count/minutes, cancellations, no-shows).
- Frontend `Calendar.tsx` — day/week/month grouped views + report table.

## Shared infrastructure
`shared/middleware` (authenticate, requirePermission, validate),
`shared/errors`, `shared/utils` (jwt, password, response, asyncHandler),
`shared/patterns` (observer, proxy, state, strategy), `database/db.ts`.
