# Demo Scenarios

Prereqs: backend `:4000`, frontend `:5173`, SQL Server reachable.
Login: `admin@campus.edu` / `ChangeMe!123` (admin) — register a student
account for member flows.

## Scenario 1 — Admin creates building → room → equipment
1. Login admin → sidebar **Resources → Manage**.
2. Create building (type BUILDING, no parent) → appears in tree.
3. Create room with that building as parent → create equipment under room.
4. Invalid hierarchy (equipment under building) → 400 error shown.

## Scenario 2 — Operating hours + features
1. Open a room → set Mon–Fri 08:00–18:00, Sat/Sun closed (PUT
   `/resources/:id/operating-hours`).
2. Add feature e.g. "Projector"=Yes. Detail page lists both.

## Scenario 3 — Eligibility blocks untrained user
1. Admin: eligibility rule on lab requires "Computer Lab Orientation".
2. Student (no training) tries booking lab → 422 with reason
   "Required training ... has not been completed or has expired."
3. Admin assigns training (`POST /users/:id/trainings`) → booking succeeds.

## Scenario 4 — Reservation + conflict
1. Student books study room Mon 10:00–11:00 → APPROVED instantly
   (rule RequiresApproval=0) + notification.
2. Same/overlapping slot → 409 CONFLICT. Back-to-back 11:00–12:00 → OK.
3. Two browser tabs submit same slot simultaneously → one wins, one 409.

## Scenario 5 — Approval chain
1. Temporarily set rule `RequiresApproval=1` (or use a rule that has it).
2. Student books → status PENDING_APPROVAL; `GET /approvals/pending` shows
   step order 2 (ADMIN) after FACULTY step.
3. Approve step 1 then step 2 → reservation APPROVED; reject path →
   REJECTED + notification.

## Scenario 6 — Waitlist lifecycle
1. Student B joins waitlist for the occupied slot (`/waitlists`).
2. Student A cancels reservation → B's entry becomes OFFERED + notification.
3. B accepts → new reservation created; or declines/expires → next user.
4. "Leave" button cancels a WAITING/OFFERED entry.

## Scenario 7 — Check-in & no-show
1. On reservation day: **My reservations → Check in** → status CHECKED_IN.
2. Or mark **No-show** → status NO_SHOW; both write history + notification.

## Scenario 8 — Calendar & reports
1. **Calendar** page: pick range → events grouped Day/Week/Month; Export ICS.
2. Admin sees **Utilization report**: booked count/minutes per resource,
   cancellation and no-show counts — real aggregates.

## Scenario 9 — Maintenance block
1. Admin adds maintenance period overlapping a slot.
2. Any booking in that window → rejected by `assertBookable`.
3. Cancel maintenance → slot bookable again.

## Quick API smoke (curl)
```bash
TOKEN=$(curl -s -X POST localhost:4000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@campus.edu","password":"ChangeMe!123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).data.token")
curl -s localhost:4000/api/resources/tree -H "Authorization: Bearer $TOKEN"
curl -s "localhost:4000/api/reports/utilization?from=2026-12-01&to=2026-12-31" -H "Authorization: Bearer $TOKEN"
```
