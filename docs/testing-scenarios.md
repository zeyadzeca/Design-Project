# Testing Scenarios (verified against running app)

## Auth & RBAC
| Scenario | Result |
|---|---|
| Register new user | 201, JWT issued |
| Duplicate email register | 409 CONFLICT |
| Login wrong password | 401 |
| No/invalid token | 401 |
| Student calls `GET /api/users` | 403 `users.view` |

## Eligibility
| Scenario | Result |
|---|---|
| Resource 3 (120-min rule), 60-min booking | eligible:true |
| Resource 2 without "Computer Lab Orientation" training | 422 with reason "Required training ... has not been completed or has expired" |

## Resources
| Scenario | Result |
|---|---|
| `GET /api/resources/tree` | nested building→rooms→equipment |
| `GET /api/resources?resourceType=ROOM&minCapacity=10` | filtered paginated list |
| `PUT /api/resources/2/operating-hours` (Mon–Fri 08–18, weekend closed) | 7 rows saved |
| `PATCH /api/resources/maintenance/1/cancel` | Status → CANCELLED |
| Room with BUILDING parent / equipment with ROOM parent | accepted; invalid parent types rejected by `validateHierarchy` |
| EQUIPMENT created/updated with `capacity` | 400 — assets have no capacity (rooms do) |
| Reservation `startDateTime` in the past | 400 "Reservations cannot start in the past" |
| `endDateTime <= startDateTime` | 400 zod field error on `endDateTime` |
| Check-in outside window (before start−30min or after end) | 400 with window explanation |

## Reservations
| Scenario | Result |
|---|---|
| Create on free slot | 201 APPROVED + notification |
| Same `idempotencyKey` retry | returns existing reservation (no duplicate) |
| Overlapping slot (10:30–11:30 vs 10:00–11:00) | 409 CONFLICT |
| Back-to-back (11:00–12:00 after 10:00–11:00) | 201 allowed |
| Booking during maintenance | rejected by `assertBookable` |
| Booking outside operating hours / closed day | rejected |
| `DELETE /api/reservations/:id` | CANCELLED + waitlist offer emitted |
| `POST /api/checkins` on APPROVED reservation | CheckIn created |

## Waitlist / Approvals / Calendar
| Scenario | Result |
|---|---|
| Join waitlist on occupied slot | OPEN entry, QueuePosition 1 |
| `DELETE /api/waitlists/entries/:id` (WAITING/OFFERED) | entry → CANCELLED |
| Cancel reservation frees slot | entry → OFFERED with expiry |
| `POST /api/waitlists/entries/1/respond` ACCEPTED | creates reservation, entry ACCEPTED |
| Two parallel creates, same slot | exactly one 201, other 409 CONFLICT (UPDLOCK/HOLDLOCK) |
| `POST /api/reservations/:id/no-show` on APPROVED | status → NO_SHOW + notification |
| `POST /api/checkins` on APPROVED reservation | CheckIn created, status → CHECKED_IN |
| `GET /api/approvals/pending` | pending list (empty when none) |
| Rule with `RequiresApproval=1` → create reservation | 201 with `PENDING_APPROVAL` + approval steps (FACULTY→ADMIN for students) |
| `PATCH /api/approvals/:stepId/decision` APPROVED ×2 | request APPROVED, reservation → APPROVED, history + notification written |
| `GET /api/calendar/events`, `/api/reports/utilization` | real aggregated data |
