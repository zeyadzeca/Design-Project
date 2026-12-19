import { badRequest } from '../../../shared/errors/AppError';

export type ReservationStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'CHECKED_IN'
  | 'NO_SHOW';

// Abstract State
export abstract class ReservationState {
  abstract readonly status: ReservationStatus;
  protected abstract readonly allowed: ReservationStatus[];
  readonly canModify: boolean = false;

  canTransitionTo(next: ReservationStatus): boolean {
    return this.allowed.includes(next);
  }

  get allowedTransitions(): ReservationStatus[] {
  return [...this.allowed];
  }

  transitionTo(next: ReservationStatus): ReservationState {
    if (!this.canTransitionTo(next)) {
      throw badRequest(`Reservation cannot transition from ${this.status} to ${next}`);
    }
    return stateFor(next);
  }
}

// Concrete States
class PendingApprovalState extends ReservationState {
  readonly status = 'PENDING_APPROVAL' as const;
  protected readonly allowed: ReservationStatus[] = ['APPROVED', 'REJECTED', 'CANCELLED'];
  readonly canModify = true;
}

class ApprovedState extends ReservationState {
  readonly status = 'APPROVED' as const;
  protected readonly allowed: ReservationStatus[] = ['CANCELLED', 'CHECKED_IN', 'NO_SHOW'];
  readonly canModify = true;
}

class CheckedInState extends ReservationState {
  readonly status = 'CHECKED_IN' as const;
  protected readonly allowed: ReservationStatus[] = ['COMPLETED'];
}

class RejectedState extends ReservationState {
  readonly status = 'REJECTED' as const;
  protected readonly allowed: ReservationStatus[] = [];
}

class CancelledState extends ReservationState {
  readonly status = 'CANCELLED' as const;
  protected readonly allowed: ReservationStatus[] = [];
}

class CompletedState extends ReservationState {
  readonly status = 'COMPLETED' as const;
  protected readonly allowed: ReservationStatus[] = [];
}

class NoShowState extends ReservationState {
  readonly status = 'NO_SHOW' as const;
  protected readonly allowed: ReservationStatus[] = [];
}

export function stateFor(status: ReservationStatus | string): ReservationState {
  switch (status) {
    case 'PENDING_APPROVAL': return new PendingApprovalState();
    case 'APPROVED': return new ApprovedState();
    case 'CHECKED_IN': return new CheckedInState();
    case 'REJECTED': return new RejectedState();
    case 'CANCELLED': return new CancelledState();
    case 'COMPLETED': return new CompletedState();
    case 'NO_SHOW': return new NoShowState();
    default: throw badRequest(`Unknown reservation status: ${status}`);
  }
}

export function assertReservationTransition(from: string, to: ReservationStatus) {
  return stateFor(from).transitionTo(to);
}