# Design Patterns Matrix

All patterns below are implemented in working application code and used by real features.

| Pattern | Category | Implementation | Real usage |
|---|---|---|---|
| Singleton | Creational | `backend/src/database/db.ts` — `Database` class holds one `ConnectionPool`; `database` export reused everywhere | Every repository/service shares the single pool; `db:test` verifies one connection |
| Builder | Creational | `backend/src/modules/resources/services/resource-builder.ts` — `ResourceBuilder` with fluent setters and `validate()` before `build()` | Resource creation flow validates required fields (name, code, type, parent rules) before insert |
| Composite | Structural | `backend/src/modules/resources/services/resource-composite.ts` — `ResourceNode` tree with recursive `children` | `/api/resources/tree` returns nested BUILDING→ROOM→EQUIPMENT; catalog page renders recursively |
| Proxy | Structural | `backend/src/shared/patterns/proxy` — `reservationProxy.create()` wraps `reservationService` | `POST /api/reservations` only delegates after auth + `EligibilityService` checks; returns 422 with reasons when blocked |
| Adapter | Structural | `backend/src/modules/calendar/services/calendar-adapter.ts` (mock provider implementing calendar provider interface) | `POST /api/calendar/import` accepts external events through the adapter; `GET /api/calendar/export` emits ICS |
| Strategy | Behavioral | `backend/src/shared/patterns/strategy` — `getReservationStrategy(resourceType)` | ROOM/EQUIPMENT/BUILDING-specific validation (capacity, parent rules) applied in `ReservationService.createConfirmed` |
| State | Behavioral | `backend/src/shared/patterns/state.ts` — abstract `ReservationState` with one class per status (`PendingApprovalState`, `ApprovedState`, `CheckedInState`, …) and `stateFor(status)` | Each state decides its allowed transitions and whether the booking can be modified. The API returns `allowedTransitions` and `canModify`, and the My reservations page shows only the buttons the current state allows || Chain of Responsibility | Behavioral | `backend/src/modules/approvals/services/approval-chain.ts` — ordered approval handlers | Multi-stage approval: reservation → faculty → admin steps each approve/reject via `PATCH /api/approvals/:id/decision` |
| Observer | Behavioral | `backend/src/shared/patterns/observer` — `eventBus` + subscribers | `reservation.cancelled` event triggers waitlist slot offers; notifications emitted on confirm/cancel/approval events |

## Participants (example: Proxy)

- **Subject**: booking a resource (`ReservationService.createConfirmed`)
- **Proxy**: `reservationProxy` — checks authentication context and runs `EligibilityService.checkEligibility`
- **RealSubject**: reservation creation only invoked when eligibility passes
- Verified: booking `ENG-LAB-01` without required training returns 422 `RESERVATION_INELIGIBLE` with reason strings; eligible bookings return 201.
