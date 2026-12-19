# API & Workflow Explanation

Base `/api`; envelope `{success,data,meta?}` / `{success:false,error:{code,message}}`.
Full list: `docs/api/api-routes.md`; interactive: `/api/docs` (Swagger).

## Auth workflow
`POST /auth/register` → zod → bcrypt hash → Users+UserRoles(STUDENT) → JWT.
`POST /auth/login` → verify hash → sign JWT{userId,email,roles,permissions}.
Every protected route: `authenticate` (verify JWT, load user) →
`requirePermission('x.y')` → `validateBody(schema)` → `asyncHandler` →
controller → service → repository.

## Eligibility flow
`POST /eligibility/check {userId,resourceId,start,end}` →
`EligibilityService.checkEligibility` loads active rules for resource →
checks: required training completed & unexpired (UserTrainings vs
Trainings.ValidityMonths), duration ≤ MaxBookingMinutes, start ≥ now +
MinimumNoticeMinutes, start ≤ now + MaximumAdvanceDays, RequiresApproval →
returns structured reasons. Reservation create calls the same service via
`reservationProxy` — frontend can never bypass it.

## Reservation workflow
1. `GET /reservations/availability?resourceId&start&end` → details +
   conflicts + maintenance + bookable flag/reason.
2. `POST /reservations` → proxy(eligibility) → strategy.validate →
   repository.create tx (UPDLOCK conflict check → INSERT → history) →
   APPROVED or PENDING_APPROVAL → approval steps / notification.
3. `PATCH /:id` re-validates eligibility+bookable inside tx; `DELETE /:id`
   → CANCELLED + history + `eventBus.emit('reservation.cancelled')`.
4. `POST /checkins` → CheckIns row + status CHECKED_IN;
   `POST /:id/no-show` → NO_SHOW (both via State transitions).

## Approval workflow
Create → `ApprovalRequests` + `ApprovalSteps` per required role
(student→FACULTY order1, ADMIN order2; faculty→ADMIN; admin→auto-approve).
`GET /approvals/pending` uses `vwPendingApprovals` filtered by caller roles.
`PATCH /approvals/:stepId/decision` → `ApprovalChain.validate`
(Sequence: prev steps approved + step/request PENDING; Role: required role/
assignee/self-approval, ADMIN bypass) → decideStep writes
ApprovalActions(APPROVE/REJECT — CHECK constraint) → next step or final:
APPROVED→reservation APPROVED + notification; REJECTED→reservation
REJECTED + notification.

## Waitlist workflow
`POST /waitlists/join` → find/create OPEN waitlist for exact slot →
entry WAITING at max(QueuePosition)+1. On cancellation, Observer →
`handleReservationCancelled` → matching waitlists → `offerNext`:
first WAITING → OFFERED + OfferExpiresAt(+15m) + notification.
`POST /entries/:id/respond` ACCEPTED → `reservationProxy.create`
(idempotency `waitlist-{id}`) → entry ACCEPTED+ReservationID; DECLINED or
expiry → next candidate. `DELETE /entries/:id` → CANCELLED (leave).

## Calendar & reports
`GET /calendar/events?from&to` → reservations joined to resources/users.
`GET /calendar/export` → text/calendar ICS. `POST /calendar/import` →
Adapter(MOCK provider) normalizes external events.
`GET /reports/utilization?from&to` → per-resource SUM of approved/
checked-in reservations: count, minutes, cancellations, no-shows — all
real SQL aggregates, no mock data.

## Notifications
`notification.service.create` inserts IN_APP rows on: submitted, confirmed,
approved, rejected, cancelled, waitlist offer, no-show. `GET
/notifications` lists own; `PATCH /:id/read` marks READ.
