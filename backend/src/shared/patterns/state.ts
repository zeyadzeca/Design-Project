import { badRequest } from '../errors/AppError';

export type ReservationStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'CHECKED_IN'
  | 'NO_SHOW';

const transitions: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['CANCELLED', 'COMPLETED', 'CHECKED_IN', 'NO_SHOW'],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
  CHECKED_IN: [],
  NO_SHOW: []
};

export class ReservationState {
  constructor(public readonly status: ReservationStatus) {}

  canTransitionTo(next: ReservationStatus): boolean {
    return transitions[this.status]?.includes(next) ?? false;
  }

  transitionTo(next: ReservationStatus): ReservationState {
    if (!this.canTransitionTo(next)) {
      throw badRequest(`Reservation cannot transition from ${this.status} to ${next}`);
    }
    return new ReservationState(next);
  }
}

export function assertReservationTransition(from: string, to: ReservationStatus) {
  return new ReservationState(from as ReservationStatus).transitionTo(to);
}
