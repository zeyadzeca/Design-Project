# Design Patterns Index (15 patterns)

All paths are under `backend/src/`. Tests: `backend/tests/patterns.test.ts` (run `npm test` in `backend/`).

| # | Pattern | Category | Module | Main file | Real usage | Test |
|---|---|---|---|---|---|---|
| 1 | Singleton | Creational | Auth & Eligibility | `modules/auth/services/JwtTokenManager(SingletonDesignPattern).ts` | Only issuer/verifier of JWTs; used by `auth.service` (login) and `auth.middleware` (every protected route). Also: `database/DatabaseManager(SingletonDesignPattern).ts` (shared pool), `config/AppConfig(SingletonDesignPattern).ts` | "Singleton: …" (2 tests) |
| 2 | Proxy | Structural | Auth & Eligibility | `modules/eligibility/services/EligibilityProxy(ProxyDesignPattern).ts` | Guards reservation creation: inactive user, past dates, eligibility/training, bookable window, before `reservationService.createConfirmed` | "Proxy: …" |
| 3 | Composite | Structural | Resource Catalog | `modules/resources/services/ResourceTree(CompositeDesignPattern).ts` | Builds Building→Room→Equipment tree in `resource.service` | "Composite: …" |
| 4 | Builder | Creational | Resource Catalog | `modules/resources/services/ResourceBuilder(BuilderDesignPattern).ts` | `resource.service.create` builds/validates every resource | "Builder: …" |
| 5 | Strategy | Behavioral | Reservations | `modules/reservations/services/ReservationStrategy(StrategyDesignPattern).ts` | Per-type (ROOM/EQUIPMENT/BUILDING) capacity rule in create & update | "Strategy: …" |
| 6 | State | Behavioral | Reservations | `modules/reservations/services/ReservationState(StateDesignPattern).ts` | Valid status transitions, `canModify`, allowed actions returned to the UI | "State: …" |
| 7 | Chain of Responsibility | Behavioral | Approval Workflow | `modules/approvals/services/ApprovalHandler(ChainOfResponsibilityDesignPattern).ts` | `approval.service.decide`: sequence → role → self-approval → lab safety handlers | "Chain of Responsibility: …" |
| 8 | Observer | Behavioral | Waitlist/Check-in/Notifications | `modules/notifications/services/NotificationObserver(ObserverDesignPattern).ts` | Waitlist subscribes to `reservation.cancelled/released` and offers the slot to the next user | "Observer: …" |
| 9 | Adapter | Structural | Calendar & Reports | `modules/calendar/adapters/CalendarAdapter(AdapterDesignPattern).ts` + Google/ICal/Outlook adapters | `calendar.service` export/import in iCal, Google, Outlook formats | "Adapter: …" |
| 10 | Abstract Factory | Creational | Resource-specific components | `modules/approvals/services/ApprovalWorkflowFactory(AbstractFactoryDesignPattern).ts` | Per resource kind (standard vs laboratory) creates a matching step-planner + approval chain family; used by `approval.service` | "Abstract Factory: …" |
| 11 | Decorator | Structural | Reservation behaviors | `modules/notifications/services/NotificationDecorator(DecoratorDesignPattern).ts` | Stacks EMAIL/SMS channels (mock) over in-app notifications, used by `notification.service` | "Decorator: …" |
| 12 | Facade | Structural | Reservations | `modules/reservations/services/ReservationFacade(FacadeDesignPattern).ts` | Reservation + approval controllers call only the facade. (`CalendarReportsFacade(FacadeDesignPattern).ts` is a second facade for calendar/reports.) | "Command + Facade: …" |
| 13 | Command | Behavioral | Reservations | `modules/reservations/services/ReservationCommand(CommandDesignPattern).ts` | Create/Update/Cancel/Approve/Reject are command objects run by an invoker that logs success/failure | "Command + Facade: …" |
| 14 | Mediator | Behavioral | Reservations ↔ Approvals ↔ Waitlist ↔ Notifications | `modules/reservations/services/ReservationMediator(MediatorDesignPattern).ts` | Reservation, auto-release and approval services report events; mediator sends notifications and publishes slot-freed events | "Mediator: …" |
| 15 | Memento | Behavioral | Reservations | `modules/reservations/services/ReservationMemento(MementoDesignPattern).ts` | `reservationService.update` snapshots before changing; `POST /reservations/:id/undo` restores (re-validated). In-memory (lost on restart) | "Memento: …" |

Known caveats (honest): Decorator is applied to notifications of reservation events rather than to booking logic itself; Memento history is in-memory only; the undo endpoint has no frontend button yet.
