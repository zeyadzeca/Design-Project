# Project Discussion Preparation — 40+ Q&A

Answers reflect the actual implementation. Stack: React+TS+Vite+Tailwind
frontend; Express+TS modular monolith; SQL Server via mssql/msnodesqlv8
(Windows Auth); npm workspaces single node_modules.

## Basics
1. **What does the system do?** Lets campus members browse buildings/rooms/
   equipment, check eligibility/training, reserve slots, get approvals,
   waitlist, check in, and view reports.
2. **Why a modular monolith?** One deployable backend keeps it simple for a
   course project while feature folders give module boundaries; can be split
   later.
3. **Frontend framework?** React 18 + TypeScript + Vite + Tailwind +
   React Router + Axios.
4. **Why TypeScript both sides?** Shared type safety, DTO validation via zod.
5. **How many tables?** 24 tables + 3 views in the provided DB.

## Architecture
6. **Layering?** Controller (HTTP) → Service (business + patterns) →
   Repository (SQL) → DB. Controllers never run SQL.
7. **Why feature folders?** Each module owns its routes/controller/service/
   repository/dto — clear ownership for a 6-member team.
8. **What's in `shared/`?** Only genuinely reused code: middleware, errors,
   jwt/password/response utils, notification service, the 4 shared patterns.
9. **Circular dependencies?** Avoided — e.g. ReservationService emits an
   Observer event instead of importing WaitlistService directly.
10. **API style?** REST under `/api/*`, uniform `{success,data,meta}` envelope,
    zod-validated bodies, Swagger at `/api/docs`.

## Database
11. **DB engine/auth?** SQL Server Express, Windows Integrated Security via
    `msnodesqlv8` + ODBC Driver 17 (tedious can't do Windows Auth).
12. **Hierarchy model?** Single `Resources` table, `ParentResourceID`
    self-FK: BUILDING→ROOM→EQUIPMENT.
13. **Overlap prevention?** `StartDateTime < @end AND EndDateTime > @start`
    inside a transaction with `UPDLOCK, HOLDLOCK` — verified: two parallel
    creates → one 201, one 409.
14. **Back-to-back allowed?** Yes — strict `<`/`>` means touching endpoints OK.
15. **Indexes?** `database/migrations/001_performance_indexes.sql` applied.
16. **Idempotency?** `IdempotencyKey` column; retry returns the same
    reservation instead of duplicating.

## Auth/Security
17. **Password storage?** bcryptjs hash; never plaintext.
18. **Token?** JWT signed with `JWT_SECRET`, carries userId+roles+permissions;
    `authenticate` middleware verifies on every protected route.
19. **RBAC where enforced?** Backend `requirePermission()` on every route;
    frontend only hides UI — verified student→`/api/users` = 403.
20. **Logout?** Stateless JWT — client discards token (documented design).
21. **SQL injection?** All queries parameterized via `request.input`.

## Members/modules
22. **M1 eligibility?** `EligibilityService.checkEligibility` returns
    `{eligible, reasons[], rules[]}` — checks required training (completed +
    not expired), max minutes, min notice, max advance days, approval flag.
23. **M2 operating hours?** `OperatingHours` per resource, DayOfWeek 1–7 ISO;
    `assertBookable` rejects closed days/out-of-hours; CHECK constraints
    enforce closed⇒null times.
24. **M3 state machine?** `state.ts` map: PENDING_APPROVAL→APPROVED/REJECTED/
    CANCELLED; APPROVED→CANCELLED/COMPLETED/CHECKED_IN/NO_SHOW.
25. **M4 approval chain?** Student request → FACULTY step then ADMIN step;
    `ApprovalChain` handlers: Sequence (order enforced) + Role (role/
    assignee/self-approval; ADMIN bypass). Verified end-to-end.
26. **M5 waitlist?** FIFO `QueuePosition`; cancel emits Observer event →
    `offerNext` → OFFERED with 15-min expiry → accept reuses reservationProxy
    → new reservation; decline/expire → next candidate.
27. **M5 check-in?** `POST /checkins` by reservationId or qrToken → CheckIns
    row + status CHECKED_IN; `/reservations/:id/no-show` → NO_SHOW.
28. **M6 calendar/reports?** `/calendar/events` + ICS export + mock-provider
    import (Adapter); `/reports/utilization` returns real aggregates
    (booked count/minutes, cancellations, no-shows).

## Design patterns (likely deep questions)
29. **Singleton?** `database/db.ts` — one ConnectionPool; `connect()` guards
    re-entry; all repos share `database`.
30. **Builder?** `ResourceBuilder` fluent setters + `validate()` before
    `build()` — prevents invalid resource payloads.
31. **Composite?** `ResourceNode` tree built from flat rows; recursive
    children for `/resources/tree` and catalog UI.
32. **Proxy?** `reservationProxy.create` wraps booking: auth context +
    eligibility first, delegates only if eligible → 422 with reasons.
33. **Adapter?** `CalendarAdapter` + provider interface; `MockCalendarProvider`
    now, real Google/Outlook later without touching services.
34. **Strategy?** `getReservationStrategy(ResourceType)` picks
    Room/Equipment/Building validation rules.
35. **State?** `assertReservationTransition` guards every status change.
36. **Chain of Responsibility?** `ApprovalChain` runs SequenceApprovalHandler
    then RoleApprovalHandler; add handlers without changing `decide()`.
37. **Observer?** `eventBus` decouples ReservationService from WaitlistService
    and notifications — cancel emits, subscribers react.
38. **Any fake patterns?** No — each maps to a real workflow verified by API
    tests (see docs/design-patterns/patterns.md matrix).

## Scenario questions
39. **Two users book same slot simultaneously?** Both enter transaction;
    UPDLOCK/HOLDLOCK serializes the conflict SELECT; loser gets 409.
    Verified with parallel curl.
40. **Student books lab without training?** Proxy → eligibility → 422
    `RESERVATION_INELIGIBLE` with reason "Required training ... not completed".
41. **Reservation during maintenance?** `assertBookable` checks
    MaintenancePeriods overlap → rejected.
42. **What if offer expires?** `expireOffers()` runs lazily on waitlist reads;
    entry → EXPIRED, `offerNext` picks next WAITING.
43. **Admin approves own request?** Role handler allows ADMIN bypass;
    non-admin can't approve own reservation.
44. **Frontend security?** Route guards + role nav are UX only; backend
    re-checks every call — never trust client roles.

## Difficult follow-ups
45. **Why not TypeORM?** Schema was pre-existing with views/constraints;
    raw parameterized SQL via mssql gave precise control over locking.
46. **JWT revocation?** Stateless — no server-side invalidation; mitigated by
    short expiry; refresh-token flow is a documented future improvement.
47. **Scaler bottleneck?** Singleton pool fine for course scale; would add
    Redis pub/sub for multi-instance Observer events in production.
48. **Test coverage?** No automated unit suite — verification was manual API
    scenario testing (documented in docs/testing-scenarios.md); honest gap.
49. **Time zones?** DB stores UTC (`SYSUTCDATETIME`); UI displays local —
    documented limitation.
50. **Biggest trade-off?** Observer is in-process; a crash between emit and
    handler could drop a waitlist offer — acceptable for demo, noted as risk.
