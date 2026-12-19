import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { reservationMediator } from './ReservationMediator(MediatorDesignPattern)';
import { assertReservationTransition } from './ReservationState(StateDesignPattern)';
import { notificationService } from '../../../shared/services/notification.service';
import { reservationRepository } from '../repositories/reservation.repository';
import { ReservationRecord } from '../entities/reservation.entity';

export const NO_SHOW_GRACE_MINUTES = 15;

export class AutoReleaseService {
  /** APPROVED reservations nobody checked in to, 15+ minutes after start, become NO_SHOW and the slot is released. */
  async releaseUnclaimed(): Promise<number> {
    const candidates = await database.query<ReservationRecord>(
      `SELECT * FROM Reservations
       WHERE Status = 'APPROVED'
         AND DATEADD(MINUTE, @grace, StartDateTime) < SYSUTCDATETIME()`,
      { grace: NO_SHOW_GRACE_MINUTES }
    );

    let released = 0;
    for (const candidate of candidates) {
      try {
        // Re-read: the user may have checked in a moment ago
        const reservation = await reservationRepository.getById(candidate.ReservationID);
        if (!reservation || reservation.Status !== 'APPROVED') continue;

        assertReservationTransition(reservation.Status, 'NO_SHOW');
        await reservationRepository.setStatus(
          reservation.ReservationID,
          'NO_SHOW',
          reservation.UserID,
          'Auto-released: no check-in'
        );
        await notificationService.create({
          userId: reservation.UserID,
          reservationId: reservation.ReservationID,
          notificationType: 'RESERVATION_AUTO_RELEASED',
          title: 'Reservation released',
          message: `Reservation ${reservation.ReservationCode} was released because you did not check in within ${NO_SHOW_GRACE_MINUTES} minutes of the start time.`
        });
        await reservationMediator.notify({ type: 'reservation.released', reservation });
        released++;
      } catch (error) {
        console.error(`Auto-release failed for reservation ${candidate.ReservationID}`, error);
      }
    }
    return released;
  }
}

export const autoReleaseService = new AutoReleaseService();