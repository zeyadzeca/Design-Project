# UML Class Diagram — Design Pattern Participants

```mermaid
classDiagram
    class Database {
        <<Singleton>>
        +query(sql, params)
        +transaction(fn)
    }

    class ResourceComponent {
        <<interface>>
        +getName()
        +accept(visitor)
    }
    class ResourceNode {
        +children: ResourceNode[]
        +add(child)
        +remove(child)
        +getChildren()
    }
    ResourceComponent <|.. ResourceNode

    class ResourceBuilder {
        +setName() +setCode() +setType()
        +setCapacity() +setParent() +validate()
        +build()
    }

    class ReservationProxy {
        <<Proxy>>
        +create(user, input)
    }
    class ReservationService {
        +createConfirmed()
        +update() +cancel() +checkIn()
    }
    class EligibilityService {
        +checkEligibility()
    }
    ReservationProxy --> EligibilityService
    ReservationProxy --> ReservationService

    class ReservationStrategy {
        <<interface>>
        +validate(context)
    }
    class RoomStrategy
    class EquipmentStrategy
    ReservationStrategy <|.. RoomStrategy
    ReservationStrategy <|.. EquipmentStrategy
    ReservationService --> ReservationStrategy : getReservationStrategy(type)

    class ReservationState {
        <<State>>
        +status
        +canTransitionTo()
        +transitionTo()
    }
    ReservationService --> ReservationState : assertReservationTransition

    class ApprovalChain {
        <<Chain of Responsibility>>
        +handlers[]
        +validate(context)
    }
    class SequenceApprovalHandler
    class RoleApprovalHandler
    ApprovalChain o-- ApprovalHandler
    ApprovalHandler <|.. SequenceApprovalHandler
    ApprovalHandler <|.. RoleApprovalHandler
    ApprovalService --> ApprovalChain

    class EventBus {
        <<Observer>>
        +on(event, fn)
        +emit(event, payload)
    }
    class WaitlistService {
        +handleReservationCancelled()
        +offerNext()
    }
    EventBus --> WaitlistService : reservation.cancelled

    class CalendarAdapter {
        <<Adapter>>
        +importEvents(provider, events)
        +exportIcs(events)
    }
    CalendarService --> CalendarAdapter
```

Participants map to real files under `backend/src/shared/patterns/`,
`backend/src/modules/*/services/`, and `backend/src/database/db.ts`.
See `docs/design-patterns/patterns.md` for the verification matrix.
