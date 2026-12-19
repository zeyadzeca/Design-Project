import { eventBus } from '../../notifications/services/NotificationObserver(ObserverDesignPattern)';
import { notificationService } from '../../../shared/services/notification.service';

export type ReservationEvent =
  | { type: 'reservation.cancelled' | 'reservation.released'; reservation: any }
  | { type: 'approval.decided'; decision: 'APPROVED' | 'REJECTED'; userId: number; reservationId: number; message: string }
  | { type: 'reservation.submitted' | 'reservation.confirmed'; userId: number; reservationId: number; code: string };

const COPY: Record<string, [string, string]> = {
  'reservation.submitted': ['RESERVATION_SUBMITTED', 'Reservation submitted for approval'],
  'reservation.confirmed': ['RESERVATION_CONFIRMED', 'Reservation confirmed']
};

/**
 * Mediator: reservations, approvals, waitlist and notifications never call each other directly.
 * They report events here; the mediator decides who is told (notifications) and publishes
 * slot-freed events to the Observer bus where the waitlist subscribes.
 */
export class ReservationMediator {
  async notify(event: ReservationEvent): Promise<void> {
    switch (event.type) {
      case 'reservation.cancelled':
      case 'reservation.released':
        await eventBus.emit(event.type, event.reservation);
        return;
      case 'approval.decided':
        await notificationService.create({
          userId: event.userId,
          reservationId: event.reservationId,
          notificationType: event.decision === 'APPROVED' ? 'RESERVATION_APPROVED' : 'RESERVATION_REJECTED',
          title: event.decision === 'APPROVED' ? 'Reservation approved' : 'Reservation rejected',
          message: event.message
        });
        return;
      default: {
        const [notificationType, title] = COPY[event.type];
        await notificationService.create({
          userId: event.userId,
          reservationId: event.reservationId,
          notificationType,
          title,
          message: `Reservation ${event.code} ${event.type === 'reservation.submitted' ? 'is waiting for approval' : 'has been confirmed'}.`
        });
      }
    }
  }
}

export const reservationMediator = new ReservationMediator();
