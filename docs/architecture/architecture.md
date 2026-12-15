# Architecture & ERD

## Architecture

Modular monolith, feature-based (Approach B):

```
frontend (React/Vite) --axios--> backend Express app
                                    |
              modules/  auth users trainings eligibility resources
                        reservations approvals waitlist calendar notifications
                                    |
              shared/ middleware rbac validate errors patterns services
                                    |
              database/db.ts  --single pool--> SQL Server CampusReservationDB
```

Layering rule: Controller → Service → Repository → DB. Controllers never
execute SQL. All routes under `/api/*` return `{ success, data, meta? }` or
`{ success:false, error:{code,message,details?} }`.

## ERD (core tables, from live schema)

```
Users ──< UserRoles >── Roles ──< RolePermissions >── Permissions
Users ──< UserTrainings >── Trainings
Resources (self-ref ParentResourceID: BUILDING→ROOM→EQUIPMENT)
  ├──< ResourceFeatures
  ├──< OperatingHours        (DayOfWeek 1=Mon..7=Sun, IsClosed flag)
  ├──< MaintenancePeriods
  └──< Reservations ──< ReservationHistory
          ├──< CheckIns
          ├──< Approvals / ApprovalSteps
          └──< Waitlists ──< WaitlistEntries
Notifications, EligibilityRules → Resources/Trainings
Views: vwPendingApprovals, vwReservationSummary, vwResourceHierarchy
```

Key constraints verified live: `OperatingHours.DayOfWeek` CHECK 1–7;
`IsClosed=1` requires NULL times, `IsClosed=0` requires OpenTime<CloseTime.
Reservation overlap uses `StartDateTime < @end AND EndDateTime > @start`
inside `UPDLOCK, HOLDLOCK` transaction — back-to-back bookings allowed.
