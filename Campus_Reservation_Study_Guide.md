# Campus Reservation System — Study Guide

Contents
1. What is this project? (start here)
2. The 15 design patterns: what they are, why we used them, where they are
3. Full test scenario for every role, using the frontend
4. Design pattern quiz (3 versions × 6 questions, answer key at the end)

---

# PART 1 — What is this project?

## 1.1 The problem in one paragraph
A university has many things people need to use: **rooms** (study rooms, labs, halls) and **equipment** (projectors, microscopes, computers). If everybody just walks in, two groups show up for the same room at the same time, someone uses dangerous lab equipment without training, and nobody knows what is actually used. This project is a **booking website for the campus**, like booking a hotel room or a cinema seat, but with university rules.

## 1.2 Who uses it (the four roles)
| Role | Who they are | What they mainly do |
|---|---|---|
| **STUDENT** | Regular student | Browse resources, book them, cancel, check in, join waitlists |
| **FACULTY** | Teacher/professor | Does the same as a student **plus approves** other people's requests (first approval step) |
| **STAFF** | Campus technician/employee | Runs daily operations: assigns trainings, manages hours/maintenance, checks people in, gives lab-safety approval |
| **ADMIN** | System administrator | Everything: manages users, roles, resources, rules, final approvals, reports |

A **role** is a bundle of **permissions** (small rights like `resources.view` or `approvals.decide`). The backend checks permissions on every request. Hiding a button in the frontend is only for convenience, not security.

## 1.3 What is booked: the resource hierarchy
```
Building  →  Room  →  Equipment
Engineering   Study Room 01   Portable Projector 001
Building      Computer Center  Workstation 001
Science       Chemistry Lab    Microscope 001
Building
```
- A **building** has no parent; a **room** must be inside a building; **equipment** must be inside a room.
- **Capacity** (how many people) exists for rooms. Equipment has no capacity of its own.
- You cannot book a whole building. You book rooms or equipment.

## 1.4 The rules that make it "smart"
1. **Operating hours** — each resource is open at certain times (seed data: Mon–Fri 08:00–20:00, weekend closed).
2. **Maintenance periods** — a resource under repair cannot be booked.
3. **Capacity** — attendees cannot exceed the room capacity.
4. **No double booking** — two reservations cannot overlap on the same resource, even if two people click at the same millisecond (the database locks the slot).
5. **Eligibility** — some resources need **training** (e.g. chemistry safety). Trainings can **expire**.
6. **Booking policies** — maximum duration, minimum notice ("book at least 60 min ahead"), maximum advance ("not more than 30 days ahead").
7. **Approval** — some resources need approval before the booking becomes valid.

## 1.5 The life of a reservation (the most important idea)
```
              ┌── (no approval needed) ───────────────┐
Student books │                                        ▼
              └→ PENDING_APPROVAL ──approve──→ APPROVED ──check-in──→ CHECKED_IN → COMPLETED
                       │  └─reject→ REJECTED               │
                       └─cancel→ CANCELLED                  ├─cancel→ CANCELLED
                                                            └─didn't show up→ NO_SHOW
```
- **Approval chain:** normal approval resource: Faculty → Admin. **Laboratory:** Faculty → Staff (safety note) → Admin. Admin's own bookings need no approval.
- **Check-in:** from 30 minutes before the start until the end. If nobody checks in within **15 minutes** after the start, the system marks it **NO_SHOW** automatically and frees the slot.
- **Waitlist:** if a slot is taken, you join a queue (first come, first served). When the booking is cancelled or released, the first person in line gets a **15-minute offer**; they can accept or decline; if they ignore it, it expires and the next person is offered.
- **Notifications:** the system tells people about submitted, approved, rejected, cancelled, offered, no-show events. They can be read/unread.
- **Calendar:** day/week/month view of reservations; export/import as iCal, Google or Outlook format.
- **Reports:** utilization, most-booked resources, cancellations, no-shows — calculated from real database data.

## 1.6 The technical picture (simple)
- **Frontend** (React, what you see in the browser, `localhost:5173`) talks to
- **Backend** (Node/Express API, `localhost:4000`) which contains the business rules and talks to
- **Database** (SQL Server `CampusReservationDB`) where everything is stored.
- The backend is split into **6 modules** (one per team member): Authentication & Eligibility, Resource Catalog, Reservations, Approval Workflow, Waitlist/Check-in/Notifications, Calendar & Reports.

---

# PART 2 — The 15 design patterns

**What is a design pattern?** A proven, named solution to a problem that programmers meet again and again — like a recipe. You don't copy code; you copy the *idea*. Naming them lets developers say "use a Strategy here" and everybody understands the structure.

Paths are relative to `backend/src/`.

### 1. Singleton (Creational) — Authentication & Eligibility
**In general:** guarantees a class has **only one instance** and gives everyone the same access point. Think of the **university president's office**: there is exactly one, everybody goes to the same one.
**Why here:** there must be exactly one token manager with one secret key; two managers with different keys would reject each other's login tokens. Same for the one database connection pool (opening a new connection for every request would be slow).
**Where:** `modules/auth/services/JwtTokenManager(SingletonDesignPattern).ts` (signs/verifies login tokens, used on login and in the auth middleware for every protected call). Also `database/DatabaseManager(SingletonDesignPattern).ts` and `config/AppConfig(SingletonDesignPattern).ts`.
**See it:** every time you log in or open any page.

### 2. Proxy (Structural) — Authentication & Eligibility
**In general:** a **stand-in object that controls access** to the real object — like a **security guard at the gate**: you reach the building only if the guard lets you in.
**Why here:** before creating a reservation we must check: account active? start time in the future? trained? within policy? Putting these checks in a guard keeps the booking code clean and guarantees nobody skips them.
**Where:** `modules/eligibility/services/EligibilityProxy(ProxyDesignPattern).ts` (called by the Create command; also used when a waitlist offer is accepted).
**See it:** book the Computer Center without training → blocked with reasons.

### 3. Composite (Structural) — Resource Catalog
**In general:** treat **individual objects and groups of objects the same way** through a tree. Like **folders and files**: a folder contains files and folders, and "size" works on both.
**Why here:** Building → Room → Equipment is a tree. The catalog page needs to show the whole tree and flatten/search it.
**Where:** `modules/resources/services/ResourceTree(CompositeDesignPattern).ts`, used by `resource.service` for the tree endpoint.
**See it:** Resources page tree view.

### 4. Builder (Creational) — Resource Catalog
**In general:** build a **complex object step by step**, validating at the end, instead of one giant constructor. Like **ordering a custom sandwich**: bread, filling, sauce, then "done".
**Why here:** a resource has many optional parts (parent, capacity, location, accessibility, active). The builder sets them step by step and refuses incomplete/invalid ones (missing code, capacity < 1).
**Where:** `modules/resources/services/ResourceBuilder(BuilderDesignPattern).ts`, used by `resource.service.create`.
**See it:** Admin → create resource with empty code → error.

### 5. Strategy (Behavioral) — Reservations
**In general:** keep **several interchangeable algorithms** behind one interface and pick one at runtime. Like **choosing transport**: car, bus or bike — same goal, different method.
**Why here:** the capacity rule differs per type: room = attendees ≤ room capacity; equipment = attendees ≤ capacity of the room it is in; building = cannot be reserved. No giant `if/else`.
**Where:** `modules/reservations/services/ReservationStrategy(StrategyDesignPattern).ts`, called by the reservation service on create and update.
**See it:** book Study Room (capacity 8) with 9 attendees → error.

### 6. State (Behavioral) — Reservations
**In general:** an object **changes its behavior when its internal state changes**, with each state as its own class. Like a **traffic light** or **order status** (placed → shipped → delivered; you cannot "deliver" a cancelled order).
**Why here:** a reservation has statuses with strict rules (a rejected one cannot be approved; only pending/approved can be modified). The State pattern knows which transitions are allowed.
**Where:** `modules/reservations/services/ReservationState(StateDesignPattern).ts`; the API also sends `allowedTransitions`/`canModify` so the UI shows only valid buttons.
**See it:** a cancelled reservation has no cancel/modify buttons.

### 7. Chain of Responsibility (Behavioral) — Approval Workflow
**In general:** pass a request along a **chain of handlers**; each decides to handle it or reject/pass on. Like **bureaucratic paperwork**: clerk → manager → director; stop at the first "no".
**Why here:** to approve a step you must pass: previous steps approved? → correct role? → not approving your own request? → (labs) safety note written? Each check is one handler; adding a rule means adding one handler.
**Where:** `modules/approvals/services/ApprovalHandler(ChainOfResponsibilityDesignPattern).ts`, used by `approval.service.decide`.
**See it:** a lab safety approval with a 2-letter comment is refused.

### 8. Observer (Behavioral) — Waitlist, Check-in & Notifications
**In general:** subscribers **register to an event** and are notified automatically when it happens; the publisher doesn't know who they are. Like **YouTube subscriptions**.
**Why here:** when a reservation is cancelled or auto-released, the waitlist must react by offering the slot — but the reservation code shouldn't depend on the waitlist code.
**Where:** `modules/notifications/services/NotificationObserver(ObserverDesignPattern).ts` (event bus); the waitlist service subscribes to `reservation.cancelled` and `reservation.released`.
**See it:** cancel a booking that has someone waiting → that person gets an offer.

### 9. Adapter (Structural) — Calendar & Reports
**In general:** **converts one interface into another** so incompatible things work together. Like a **travel plug adapter**.
**Why here:** the system has its own event format, but iCal, Google and Outlook each use different formats. One adapter per provider translates in both directions.
**Where:** `modules/calendar/adapters/CalendarAdapter(AdapterDesignPattern).ts` (the interface) plus `ICalCalendarAdapter…`, `GoogleCalendarAdapter…`, `OutlookCalendarAdapter…`; chosen through `adapters/index.ts` and used by `calendar.service` for export/import.
**See it:** Calendar → Export → choose Google/Outlook/iCal.

### 10. Abstract Factory (Creational) — Resource-specific components
**In general:** a factory that creates **families of related objects** that belong together, without naming the concrete classes. Like **furniture shops**: the "Modern" factory produces a modern chair *and* a modern table that match.
**Why here:** a normal resource and a laboratory need different *matching sets*: step planner + approval chain. Standard family: Faculty → Admin. Laboratory family: Faculty → Staff safety → Admin. The factory returns the matching pair so they can't be mixed up.
**Where:** `modules/approvals/services/ApprovalWorkflowFactory(AbstractFactoryDesignPattern).ts`, selected per resource in `approval.service`.
**See it:** Seminar Hall booking shows 2 approval steps; Chemistry Lab booking shows 3.

### 11. Decorator (Structural) — Reservation additional behaviors
**In general:** **add features to an object by wrapping it**, without changing its class; wraps can be stacked. Like **coffee with extras**: coffee + milk + sugar.
**Why here:** every notification is saved in-app; some types also go by EMAIL and SMS (mock). Each channel wraps the basic sender.
**Where:** `modules/notifications/services/NotificationDecorator(DecoratorDesignPattern).ts`, used by `shared/services/notification.service`.
**Honest note:** it decorates the notifications that reservations produce, not the booking logic itself.
**See it:** notification list shows the same event through several channels.

### 12. Facade (Structural) — Reservations
**In general:** one **simple front door hiding a complicated subsystem**. Like a **hotel reception**: you ask for "a room", and reception deals with housekeeping, billing and keys.
**Why here:** booking involves eligibility, availability, strategy, notifications, approvals. Controllers call one simple method (`book`, `modify`, `cancel`, `decide`).
**Where:** `modules/reservations/services/ReservationFacade(FacadeDesignPattern).ts` (also `modules/calendar/services/CalendarReportsFacade(FacadeDesignPattern).ts` for calendar/reports).

### 13. Command (Behavioral) — Reservations
**In general:** turn an **action into an object** (with data) so it can be executed, queued, logged or undone. Like a **restaurant order slip**: the waiter writes it, the kitchen executes it.
**Why here:** create, update, cancel, approve, reject are objects run by an invoker that records success/failure — a uniform, auditable way to run actions.
**Where:** `modules/reservations/services/ReservationCommand(CommandDesignPattern).ts` (`CreateReservationCommand`, `CancelReservationCommand`, `ApproveStepCommand`, `RejectStepCommand` …).

### 14. Mediator (Behavioral) — Reservations ↔ Approvals ↔ Waitlist ↔ Notifications
**In general:** a **central coordinator** so objects don't talk to each other directly. Like an **air-traffic controller**: planes talk to the tower, not to each other.
**Why here:** reservations, approvals, waitlist and notifications all need to react to each other. Without a mediator they would call each other in a tangled web.
**Where:** `modules/reservations/services/ReservationMediator(MediatorDesignPattern).ts`; used by the reservation, auto-release and approval services (sends the notification; publishes "slot freed" to the Observer bus).
**Observer vs Mediator:** Observer = *broadcast* to whoever subscribed. Mediator = *coordinate* specific colleagues in one place. Here the mediator decides, then uses the observer bus to broadcast.

### 15. Memento (Behavioral) — Reservations
**In general:** **save a snapshot of an object's state** so you can restore it later without exposing its internals. Like a **video-game save point** or **Ctrl+Z**.
**Why here:** before a reservation is modified we save its old values; `POST /reservations/:id/undo` restores them (re-validated, so it can't create a conflict).
**Where:** `modules/reservations/services/ReservationMemento(MementoDesignPattern).ts`; used in `reservation.service.update/undoLastUpdate`.
**Honest note:** history is kept in memory only (lost on server restart) and there is no undo button in the UI yet.

### Quick map
| # | Pattern | Module | File name starts with |
|---|---|---|---|
| 1 | Singleton | Auth & Eligibility | JwtTokenManager, DatabaseManager, AppConfig |
| 2 | Proxy | Auth & Eligibility | EligibilityProxy |
| 3 | Composite | Resource Catalog | ResourceTree |
| 4 | Builder | Resource Catalog | ResourceBuilder |
| 5 | Strategy | Reservations | ReservationStrategy |
| 6 | State | Reservations | ReservationState |
| 7 | Chain of Responsibility | Approval Workflow | ApprovalHandler |
| 8 | Observer | Waitlist/Notifications | NotificationObserver |
| 9 | Adapter | Calendar & Reports | CalendarAdapter + 3 providers |
| 10 | Abstract Factory | Resource-specific | ApprovalWorkflowFactory |
| 11 | Decorator | Notifications of reservations | NotificationDecorator |
| 12 | Facade | Reservations | ReservationFacade |
| 13 | Command | Reservations | ReservationCommand |
| 14 | Mediator | Cross-module | ReservationMediator |
| 15 | Memento | Reservations | ReservationMemento |

Proof that each pattern behaves correctly: `backend/tests/patterns.test.ts` (run `npm test` inside `backend`).

---

# PART 3 — Full scenario to test every role in the frontend

**Honest status:** I could not run this against your SQL Server. It is a test plan built from the actual code and seed data; if a step behaves differently, note the step number and tell me.

## 3.0 Preparation
1. Run `CampusReservation_Migrate_Reset_Seed.sql` in SSMS (clean demo data).
2. Start backend (`npm run dev:backend`) and frontend (`npm run dev:frontend`), open `http://localhost:5173`.
3. **Do the live steps on a weekday between 08:00 and 20:00** (the seed data is closed on weekends — today, Saturday, bookings would be refused, which is itself a good "operating hours" test: try it first).
4. Use **two different browsers** (or one normal + one private window) to be logged in as two users at once.

Accounts:
| Role | Email | Password |
|---|---|---|
| Admin | admin@campus.edu | Admin@2026 |
| Faculty | faculty@campus.edu | Faculty@2026 |
| Staff | staff@campus.edu | Staff@2026 |
| Student | student@campus.edu | Student@2026 |

## Phase A — Visitor and registration (Auth module)
| # | Action | Expected result |
|---|---|---|
| A1 | Open `/dashboard` while logged out | Redirected to login |
| A2 | Login with wrong password | Error message, no access |
| A3 | Go to Register, use password shorter than 8 chars | Validation error |
| A4 | Register `noor@campus.edu` (Noor Newstudent, valid password) | Account created |
| A5 | Register again with the same email | Error: already exists |
| A6 | Login as Noor | Dashboard opens; role shown is STUDENT (you cannot choose a higher role) |
| A7 | Look at the left menu | Only Dashboard, Resources, Reservations, Waitlist, Check-in, Calendar, Profile — **no** Reports / Approvals / Administration |
| A8 | Type `/admin`, `/reports`, `/approvals` in the address bar | Redirected back to dashboard |
| A9 | Profile page | Account details, training status (empty), notifications |
| A10 | Logout, then press Back | Cannot see protected pages |

## Phase B — Student (use Sara, `student@campus.edu`) — Resources, Availability, Reservations
| # | Action | Expected | Rule / pattern |
|---|---|---|---|
| B1 | Resources page: browse the tree | Buildings → rooms → equipment | Composite |
| B2 | Search "study", filter by type ROOM, sort, change page | Results from the real database | Search/filter/pagination |
| B3 | Open Study Room 01 details | Capacity 8, features, hours Mon–Fri 08–20 | |
| B4 | Open a **building** and an **equipment** page | Building has no Reserve button; equipment shows no capacity | Capacity rule |
| B5 | Open Projector → check maintenance | Shows maintenance in +7 days | Maintenance |
| B6 | Try booking Study Room with **9 attendees** | Refused: exceeds capacity | Strategy |
| B7 | Try booking **3 hours** | Refused: maximum 120 minutes | Policy |
| B8 | Try a time **before 08:00 / after 20:00** | Refused: outside operating hours | Hours |
| B9 | Try a start time in the past | Refused | Proxy |
| B10 | Book Study Room, 1 hour, 4 attendees, starting **10–15 minutes from now** | Status **APPROVED** immediately; notification "confirmed" | No approval needed |
| B11 | Book the **same slot** again | Conflict error — no double booking | Concurrency lock |
| B12 | Edit that reservation (e.g. attendees 4→5) | Saved, shown in list | State: modifiable |
| B13 | Book the Computer Center | **Blocked**: missing training "Computer Center Orientation" (reasons shown) | Proxy/eligibility |
| B14 | Book the Chemistry Lab | Blocked: missing chemistry safety training | |
| B15 | Book **Seminar Hall** for tomorrow, ≥60 min ahead | Status **PENDING_APPROVAL**; notification "submitted" | Approval needed |
| B16 | Try Seminar Hall starting in 20 minutes | Refused: minimum notice 60 min | Policy |
| B17 | Open the pending reservation's approval timeline | 2 steps: Faculty review, Administrative approval | Abstract Factory |

## Phase C — Staff (`staff@campus.edu`) — operations
Menu should show: Reports, Approvals, Administration (Trainings), but **no Users tab / no Create resource button**.
| # | Action | Expected |
|---|---|---|
| C1 | Reservations page | Sees **all** reservations, including Sara's (manage-all) |
| C2 | Administration → Trainings → assign **Computer Center Orientation** to Sara | Success; shows in her profile's training status |
| C3 | Assign **Chemistry Laboratory Safety** to Sara with an expiry date | Success |
| C4 | Assign a training with an expiry in the **past** (or test later after expiry) | Treated as expired → booking blocked again |
| C5 | Resources → manage an existing room: change description | Saved (update permission) |
| C6 | Resource hours: change Study Room Friday to 09:00–17:00 | Saved; Student can no longer book outside it |
| C7 | Add a maintenance period to a resource, then cancel it | Created / cancelled; availability reflects it |
| C8 | Try to create a new building (if the button is hidden, call it by URL `/resources/manage`) | Not allowed (no `resources.create`) |
| C9 | Check-in page: manual check-in for **Sara's** approved reservation (when inside the 30-min window) | Status → CHECKED_IN |
| C10 | Reports page | Visible (reports.view) with real numbers |
| C11 | Try `/admin` Users tab data | Not available (no `users.view`) |

## Phase D — Faculty (`faculty@campus.edu`) — approvals
Menu: Approvals and Reports visible; **no Administration**.
| # | Action | Expected |
|---|---|---|
| D1 | Approvals → pending list | Sara's Seminar Hall request, step "Faculty review" |
| D2 | **Reject with an empty reason** | Validation error: a reason is required |
| D3 | Create a second pending Seminar request (as Noor) and **reject with a reason** | Status REJECTED; Noor gets notification containing the reason |
| D4 | **Approve** Sara's request | Step approved; reservation is still PENDING (waits for Admin) |
| D5 | Approval history | Both decisions listed with comments |
| D6 | Faculty books Seminar Hall themselves | Only an Admin step (faculty step skipped) |
| D7 | Try to approve **your own** reservation / a step not assigned to your role | Refused |
| D8 | Chemistry Lab chain: Sara (now trained) books the lab → Faculty approves | Next step goes to Staff |

## Phase E — Staff safety step, then Admin
| # | Action | Expected |
|---|---|---|
| E1 | Staff → Approvals → lab request → approve with comment "ok" (2 chars) | Refused: safety note ≥5 characters (Chain of Responsibility) |
| E2 | Approve with "Equipment inspected" | Moves to Admin |
| E3 | Admin → Approvals → approve | Reservation becomes **APPROVED**; Sara notified |
| E4 | Try to decide the Admin step before Faculty/Staff steps are done | Refused: previous steps must be completed |

## Phase F — Admin (`admin@campus.edu`) — everything
Menu: all items.
| # | Action | Expected |
|---|---|---|
| F1 | Dashboard | System statistics matching real data |
| F2 | Administration → **Users**: search, open Noor | Details and roles |
| F3 | **Deactivate** Noor | Noor can no longer log in; an already logged-in Noor is refused on next request |
| F4 | Reactivate Noor | Login works again |
| F5 | Change Noor's roles (add STAFF then remove) | Role changes show in her profile; a student can't do this to themselves |
| F6 | **Trainings**: create a new training, edit it, assign to a user with expiry | Appears in catalog and user's training status |
| F7 | **Eligibility rules**: create a rule for a resource (max minutes, notice, advance days, requires approval, training) then edit | Booking behaviour changes accordingly |
| F8 | Resources → manage: create a **building** | Created |
| F9 | Create a **room** under it with capacity 10 | Created; form shows capacity |
| F10 | Create **equipment** under that room | Form shows **no capacity** field |
| F11 | Try: room inside a room, equipment directly under a building, resource as its own parent | Backend refuses all (hierarchy rules) |
| F12 | Add features, set operating hours, add maintenance | Saved and visible in details |
| F13 | **Deactivate** a resource | Not bookable any more / marked inactive |
| F14 | Reservations: view all, open details/history | Full list |
| F15 | Approvals: history of all decisions | Visible |
| F16 | Waitlist page (see Phase G) | Entries visible |
| F17 | Calendar: Month / Week / Day, previous/next, Today | Events match the real reservations |
| F18 | Calendar export: iCal, Google, Outlook | File downloads in each format |
| F19 | Calendar import of an exported file | "inserted / duplicates" result; importing twice → duplicates detected |
| F20 | Reports: Overview, Utilization, Most booked, Cancellations, No-shows (change date range) | Numbers change with the range and match your actions |
| F21 | Notifications bell/page | Notification history, read/unread |

## Phase G — Waitlist (FIFO), offers and expiry (needs 3 users)
1. **Sara** books Study Room 01 for a slot, e.g. 15:00–16:00 tomorrow → APPROVED.
2. **Noor** → Waitlist → *Join a waitlist* for the same resource and time. Position **1**.
3. **Faculty** joins the same waitlist afterwards. Position **2** (FIFO check).
4. Noor can *Leave* and rejoin to see the position change (then she is last — FIFO).
5. **Sara cancels** her reservation → Noor (first in line) gets a **waitlist-offer notification** valid for **15 minutes**. Faculty is *not* offered yet.
6. Noor **declines** → Faculty gets the offer. (Or Noor **accepts** → a reservation is created for Noor and goes through the normal checks.)
7. Do not respond to an offer for 15 minutes → status **EXPIRED**, notification sent, next person offered (the scheduler checks periodically).
8. An offer must be refused if the user is not eligible at that moment (Proxy checks).

## Phase H — Back to the Student (same Sara, same records)
| # | Check | Expected |
|---|---|---|
| H1 | Dashboard | Reservation counts and pending approvals match what happened |
| H2 | Reservations list | Seminar Hall = **APPROVED** after Faculty + Admin; rejected one shows the reason |
| H3 | Notifications | Submitted → approved/rejected events, with unread count; mark one read |
| H4 | Reservation history/timeline | Every status change with who and when |
| H5 | Calendar | The approved reservation appears on the right day |
| H6 | Buttons | Approved: cancel/modify allowed; Rejected/Cancelled/Completed: no cancel, no modify (State) |
| H7 | Check-in (reservation that starts within 30 minutes) | Manual check-in or QR works → CHECKED_IN |
| H8 | Check-in too early (before the 30-minute window) | Refused with a clear message |
| H9 | Do **not** check in a booking and wait **15 minutes after its start** | Becomes **NO_SHOW** automatically; notification "released"; waitlist offered the slot |
| H10 | Cancel a booking | CANCELLED, notification; undone slot appears free again |
| H11 | Check-in history on the Check-in page | Lists past check-ins |
| H12 | Reports as Admin afterwards | The no-show and cancellation appear in statistics |

## Phase I — Security and error tests
| # | Test | Expected |
|---|---|---|
| I1 | Student opens `/admin`, `/reports`, `/approvals` by URL | Redirect (UI) and **403** from the backend |
| I2 | Log in, then change the token in browser storage to garbage | Logged out / 401 |
| I3 | Set `JWT_EXPIRES_IN=1m` in `backend/.env`, restart, log in, wait 2 minutes, click anything | Session expired, back to login |
| I4 | Stop the backend and click around | Error messages, no blank crash |
| I5 | Submit every form empty | Required-field messages, nothing sent |
| I6 | Two browsers book the same slot at the same moment | Exactly one succeeds, the other gets a conflict |

## Role summary — "what each role can do"
| Capability | Student | Faculty | Staff | Admin |
|---|---|---|---|---|
| Browse resources, availability | ✔ | ✔ | ✔ | ✔ |
| Create/modify/cancel own reservations | ✔ | ✔ | ✔ | ✔ |
| Waitlist, check-in own, calendar | ✔ | ✔ | ✔ | ✔ |
| Approve / reject | ✖ | ✔ (Faculty step) | ✔ (lab safety step) | ✔ (final step) |
| See all reservations, check others in | ✖ | ✖ | ✔ | ✔ |
| Assign trainings | ✖ | ✖ | ✔ | ✔ |
| Edit resources, hours, maintenance | ✖ | ✖ | ✔ (no create) | ✔ |
| Create resources, manage rules | ✖ | ✖ | ✖ | ✔ |
| Users, roles, activate/deactivate | ✖ | ✖ | ✖ | ✔ |
| Reports | ✖ | ✔ | ✔ | ✔ |

---

# PART 4 — Design pattern quiz

Each version has 6 questions. Answers are at the end — try first!

## Version A — Concepts
**A1.** Which pattern guarantees that only one instance of a class exists?
a) Builder
b) Singleton
c) Adapter
d) Memento

**A2.** The project shows 2 approval steps for a seminar hall and 3 for a laboratory. Which pattern creates the matching *family* of planner + chain?
a) Decorator
b) Abstract Factory
c) Observer
d) Strategy

**A3.** Choosing room capacity logic or equipment capacity logic at runtime is an example of:
a) State
b) Composite
c) Strategy
d) Facade

**A4.** A "security guard" that checks conditions before letting a request reach the real service describes:
a) Mediator
b) Builder
c) Proxy
d) Command

**A5.** Which pattern lets you restore a reservation's previous values?
a) Observer
b) Singleton
c) Memento
d) Adapter

**A6.** Translating the system's events to iCal / Google / Outlook formats uses:
a) Facade
b) Adapter
c) Chain of Responsibility
d) Decorator

## Version B — Project scenarios
**B1.** A student tries to approve a step that belongs to the Faculty role and the system refuses. Which pattern performs this chain of checks?
a) Singleton
b) Chain of Responsibility
c) Composite
d) Memento

**B2.** A booking is cancelled and the first person on the waitlist is automatically offered the slot without the reservation code knowing the waitlist. This decoupling is mainly:
a) Observer
b) Adapter
c) Proxy
d) Builder

**B3.** A rejected reservation can't be approved later, and a cancelled one has no cancel button. Which pattern models these rules?
a) Strategy
b) Decorator
c) Factory
d) State

**B4.** The Resources page shows Building → Room → Equipment as one tree that can be flattened. Which pattern?
a) Mediator
b) Composite
c) Proxy
d) Command

**B5.** Notifications are always stored in-app, and EMAIL and SMS are layered on top for some event types. Which pattern?
a) Facade
b) Singleton
c) Decorator
d) State

**B6.** The controller calls just `book()`, `cancel()` or `decide()` and doesn't know about eligibility, strategies, notifications, approvals. Which pattern hides that complexity?
a) Memento
b) Facade
c) Builder
d) Observer

## Version C — Mixed and "where is it?"
**C1.** Which file name implements the Command pattern?
a) `JwtTokenManager(SingletonDesignPattern).ts`
b) `ReservationCommand(CommandDesignPattern).ts`
c) `ResourceTree(CompositeDesignPattern).ts`
d) `ApprovalHandler(ChainOfResponsibilityDesignPattern).ts`

**C2.** Create, update, cancel, approve and reject are each represented as an object run by an invoker that logs success/failure. What is the main benefit?
a) Sharing a tree structure
b) Format conversion
c) Only one instance exists
d) Uniform, auditable, queueable actions

**C3.** What is the difference between Observer and Mediator?
a) They are identical
b) Observer broadcasts to subscribers; Mediator centrally coordinates specific colleagues
c) Mediator creates objects; Observer destroys them
d) Observer is for databases only

**C4.** Why must the JWT token manager and the database pool be Singletons?
a) To build resources step by step
b) A single secret/pool must be shared; several would disagree or waste connections
c) To make the UI faster
d) To translate calendars

**C5.** `ResourceBuilder` refuses a resource with no code or capacity 0. The pattern's main idea is:
a) Convert interfaces
b) Stack extra behaviors
c) Construct a complex object step by step and validate it at the end
d) Save snapshots

**C6.** Which pattern is "Ctrl+Z" for a reservation edit?
a) Proxy
b) Facade
c) Strategy
d) Memento

---

## Answer key
**Version A:** A1 **b** · A2 **b** · A3 **c** · A4 **c** · A5 **c** · A6 **b**  
**Version B:** B1 **b** · B2 **a** · B3 **d** · B4 **b** · B5 **c** · B6 **b**  
**Version C:** C1 **b** · C2 **d** · C3 **b** · C4 **b** · C5 **c** · C6 **d**  
