# Database Design Explanation

Engine: SQL Server Express `CampusReservationDB` @
`DESKTOP-4QSLVGF\SQLEXPRESS`, Windows Auth (`Integrated Security=TRUE`,
`TrustServerCertificate=TRUE`), driver `msnodesqlv8` + ODBC 17.
Schema was pre-existing — app maps onto it; only safe migration applied:
`database/migrations/001_performance_indexes.sql` (non-destructive).

## Core entities & relationships
```
Roles ──< RolePermissions >── Permissions        (RBAC catalog)
Users ──< UserRoles >── Roles                     (user↔role)
Users ──< UserTrainings >── Trainings             (completed/expiry)
Resources.ParentResourceID → Resources.ResourceID (self-FK hierarchy)
  ResourceType: BUILDING | ROOM | EQUIPMENT
  BUILDING: Parent NULL · ROOM: parent=BUILDING · EQUIPMENT: parent=ROOM
Resources ──< ResourceFeatures                    (name/value pairs)
Resources ──< OperatingHours                     (DayOfWeek 1=Mon..7=Sun)
Resources ──< MaintenancePeriods                 (start/end/reason/status)
Resources ──< Reservations ──< ReservationHistory(changedBy, old/new status)
Reservations ──< CheckIns                        (MANUAL|QR, notes)
Reservations ──< ApprovalRequests ──< ApprovalSteps ──< ApprovalActions
Reservations ──< Waitlists? no: Waitlists(ResourceID,slot) ──< WaitlistEntries(UserID,QueuePosition,Status,Offer*)
Users ──< Notifications                           (IN_APP, status READ/SENT…)
EligibilityRules ──> Resources, Trainings         (per-resource booking rules)
Views: vwPendingApprovals, vwReservationSummary, vwResourceHierarchy
```

## Key constraints (verified live)
- `Reservations.Status` ∈ PENDING_APPROVAL, APPROVED, REJECTED, CANCELLED,
  CHECKED_IN, COMPLETED, NO_SHOW, EXPIRED, CONFIRMED.
- `OperatingHours`: DayOfWeek 1–7; IsClosed=1 ⇒ times NULL; IsClosed=0 ⇒
  OpenTime<CloseTime. (App maps JS getDay: Sun→7.)
- `WaitlistEntries.Status` ∈ WAITING, OFFERED, ACCEPTED, DECLINED, EXPIRED,
  CANCELLED; QueuePosition > 0.
- `ApprovalActions.ActionType` ∈ APPROVE, REJECT, COMMENT, REASSIGN —
  service maps decision APPROVED→'APPROVE' (bug fixed during audit).
- `ApprovalSteps.Status` ∈ PENDING, APPROVED, REJECTED, SKIPPED.
- `Reservations`: EndDateTime>StartDateTime, AttendeeCount>0.

## Concurrency & integrity
- Reservation create/update runs in `database.transaction` with
  `SELECT ... WITH (UPDLOCK, HOLDLOCK)` on conflicting rows → serializes
  concurrent bookings; overlap predicate
  `StartDateTime < @end AND EndDateTime > @start`; statuses
  CANCELLED/REJECTED/NO_SHOW excluded.
- All queries parameterized (`request.input`) — no string-built SQL values
  except a role-ID whitelist built from numbers.
- Timestamps use `SYSUTCDATETIME()`; times stored/returned UTC.

## Seed data
`backend/src/database/seed.ts` (idempotent): Roles STUDENT/FACULTY/STAFF/
ADMIN, ~20 permissions, admin user `admin@campus.edu`. Resources/trainings/
eligibility rules were pre-seeded in the DB (ENG-BLDG, labs, study room,
projector, etc.).

## Entity ↔ table mapping
Plain row interfaces (e.g. `ReservationRecord`, `ResourceRecord`) — no ORM;
repositories return typed rows. Entities folders hold only the record types
actually shared (auth user, reservation, resource).
