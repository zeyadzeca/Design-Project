# Design Patterns — Source-Code Explanation

All nine patterns are implemented in working code under `backend/src/`.
Every pattern below was exercised against the live SQL Server database.

---

## 1. Singleton — `backend/src/database/db.ts`

**Category:** Creational. **Problem:** every repository query would otherwise
open its own SQL connection, exhausting the pool and slowing the app.
**Implementation:** `class Database` holds one `sql.ConnectionPool`;
`connect()` is guarded (`if (this.pool) return`), `query()`/`transaction()`
reuse it, and `export const database = new Database()` is the single instance
imported by all repositories.

**Flow:** `ReservationRepository.create()` → `database.transaction(fn)` →
single pool → SQL Server.

**Code:**
```ts
export class Database {
  private pool?: sql.ConnectionPool;
  async connect() { if (this.pool) return this.pool; /* sql.connect(...) */ }
  async query<T>(text, params) { const p = await this.connect(); /* ... */ }
}
export const database = new Database();
```

**Benefits:** one connection pool, consistent config, easy mocking.
**Trade-offs:** global mutable state; hard to run two DBs in tests.
**Test:** `npm run db:test` → "SQL Server connection successful".

---

## 2. Builder — `backend/src/modules/resources/services/resource-builder.ts`

**Category:** Creational. **Problem:** resources have ~10 optional fields plus
hierarchy rules; a long constructor/parameter list is error-prone.
**Implementation:** `ResourceBuilder` with fluent setters
(`setName().setCode().setType().setParent()...`) and `validate()` enforcing
required fields (name, code, type, parent rules per type) before `build()`
produces the insert payload used by `ResourceService.create`.

**Flow:** `POST /api/resources` → controller → service → builder.validate()
→ repository INSERT.

**Benefits:** readable construction, validation centralized, impossible to
build half-configured resources.
**Trade-offs:** extra class for what could be a DTO + zod (zod still guards
the HTTP boundary; builder guards the domain object).
**Test:** creating ROOM without building parent → 400; valid room → 201.

---

## 3. Composite — `backend/src/modules/resources/services/resource-composite.ts`

**Category:** Structural. **Problem:** buildings contain rooms contain
equipment — clients need one uniform way to traverse the tree.
**Implementation:** `ResourceNode` wraps a `ResourceRecord` and exposes
`children: ResourceNode[]`, `add()`, `remove()`, recursive serialization.
`ResourceService.getTree()` builds the forest from flat DB rows.

**Flow:** `GET /api/resources/tree` → service loads all resources →
composite assembly → nested JSON → frontend renders recursively.

**Benefits:** uniform traversal, infinite depth support, tree logic isolated.
**Trade-offs:** whole tree loaded into memory (fine at campus scale).
**Test:** tree endpoint returns ENG-BLDG → rooms → equipment nested.

---

## 4. Proxy — `backend/src/shared/patterns/proxy.ts`

**Category:** Structural. **Problem:** reservation creation must enforce
auth + eligibility before touching the DB, without duplicating checks in
every caller (UI, waitlist accept, API).
**Implementation:** `reservationProxy.create(user, input)` runs
`EligibilityService.checkEligibility()` first; only on `eligible:true` does
it delegate to `ReservationService.createConfirmed()`. Returns
`{ blocked, eligibility, reservation }`.

**Flow:** `POST /api/reservations` → `reservationProxy.create()` →
eligibility → (blocked → 422 with reasons) or → service → repository.

**Verified:** booking `ENG-LAB-01` without required training →
422 `RESERVATION_INELIGIBLE` + reason strings; waitlist accept reuses the
same proxy.

**Benefits:** single enforcement point; waitlist path gets identical rules.
**Trade-offs:** one extra layer; proxy must stay thin.

---

## 5. Adapter — `backend/src/modules/calendar/services/calendar-adapter.ts`

**Category:** Structural. **Problem:** external calendar providers (Google/
Outlook) need credentials we don't have; code must not hardcode one provider.
**Implementation:** `CalendarAdapter` wraps a `CalendarProvider` interface;
`MockCalendarProvider` implements `importEvents()`. `exportIcs()` generates
RFC-5545 output directly.

**Flow:** `POST /api/calendar/import` → adapter.importEvents('MOCK', events)
→ normalized records; `GET /api/calendar/export` → ICS text.

**Benefits:** swap in a real provider by implementing the interface only.
**Trade-offs:** mock means no real external sync — documented limitation.

---

## 6. Strategy — `backend/src/shared/patterns/strategy.ts`

**Category:** Behavioral. **Problem:** booking rules differ per resource
type (rooms check capacity vs attendees; equipment checks parent room;
buildings can't be booked).
**Implementation:** `ReservationStrategy` interface + `RoomStrategy`,
`EquipmentStrategy`, `BuildingStrategy`; `getReservationStrategy(type)`
selects by `ResourceType`. `ReservationService.createConfirmed` calls
`strategy.validate({resource, parentResource, attendeeCount})`.

**Verified:** attendeeCount > room capacity → rejected; equipment booking
validates against parent room.

**Benefits:** new resource types add a strategy, not `if` chains.
**Trade-offs:** strategy registry must be kept in sync with DB enum.

---

## 7. State — `backend/src/shared/patterns/state.ts`

**Category:** Behavioral. **Problem:** reservation statuses must follow
legal transitions only (can't cancel a REJECTED reservation, can't check in
a PENDING one).
**Implementation:** `ReservationState` + `transitions` map +
`assertReservationTransition(from, to)` used by `update`, `cancel`,
`markNoShow`; check-in path enforces `APPROVED` before `CHECKED_IN`.

**Transitions:** PENDING_APPROVAL→{APPROVED,REJECTED,CANCELLED};
APPROVED→{CANCELLED,COMPLETED,CHECKED_IN,NO_SHOW}; others terminal.

**Verified:** check-in on APPROVED → CHECKED_IN; no-show endpoint →
NO_SHOW + notification; invalid transitions → 400.

**Benefits:** illegal states impossible; history table records every move.
**Trade-offs:** transition map must be updated when statuses change.

---

## 8. Chain of Responsibility — `backend/src/modules/approvals/services/approval-chain.ts`

**Category:** Behavioral. **Problem:** an approval decision must pass
several independent checks (previous steps done, step pending, role
allowed, not self-approval) — order matters and checks may grow.
**Implementation:** `ApprovalChain` holds ordered `ApprovalHandler`s:
`SequenceApprovalHandler` (previous steps APPROVED, step PENDING,
request PENDING) then `RoleApprovalHandler` (required role / assignee /
self-approval rules; ADMIN bypasses role check). `ApprovalService.decide()`
calls `createApprovalChain().validate(context)`.

**Verified:** student reservation → steps FACULTY(order1)→ADMIN(order2);
approving step 2 before step 1 → 400; admin approved both → reservation
APPROVED. Rejection → reservation REJECTED + notification.

**Benefits:** add a handler (e.g. department head) without touching decide().
**Trade-offs:** handlers share one context object; debugging order matters.

---

## 9. Observer — `backend/src/shared/patterns/observer.ts`

**Category:** Behavioral. **Problem:** cancellation must trigger waitlist
offers and notifications without `ReservationService` knowing about
waitlists (avoids circular module dependency).
**Implementation:** `eventBus` (`on`/`emit`/`off`).
`ReservationService.cancel()` emits `'reservation.cancelled'`;
`waitlist.service.ts` subscribes at module load and calls
`handleReservationCancelled()` → `offerNext()` → notification.

**Flow:** DELETE /reservations/:id → setStatus CANCELLED → eventBus.emit →
waitlist offer (OFFERED, 15-min expiry) → user notified → accept →
`reservationProxy.create` → new reservation.

**Verified live:** cancel res 4 → waitlist entry OFFERED; accept →
reservation 6 created; decline → next candidate offered.

**Benefits:** decoupled modules; new listeners (email/SMS) plug in freely.
**Trade-offs:** in-process only; async handler errors must be caught.

---

## Verification Matrix

| # | Pattern | Category | File | Real usage | Test |
|---|---------|----------|------|-----------|------|
| 1 | Singleton | Creational | `database/db.ts` | all repositories | db:test PASS |
| 2 | Builder | Creational | `resources/services/resource-builder.ts` | resource create | hierarchy tests PASS |
| 3 | Composite | Structural | `resources/services/resource-composite.ts` | `/resources/tree` | PASS |
| 4 | Proxy | Structural | `shared/patterns/proxy.ts` | reservation + waitlist create | 422/201 PASS |
| 5 | Adapter | Structural | `calendar/services/calendar-adapter.ts` | import/export | PASS |
| 6 | Strategy | Behavioral | `shared/patterns/strategy.ts` | createConfirmed | PASS |
| 7 | State | Behavioral | `shared/patterns/state.ts` | update/cancel/checkin/no-show | PASS |
| 8 | CoR | Behavioral | `approvals/services/approval-chain.ts` | decide() | PASS |
| 9 | Observer | Behavioral | `shared/patterns/observer.ts` + waitlist.service | cancel→offer | PASS |
