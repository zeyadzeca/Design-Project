import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { AuthUser } from '../../../shared/interfaces/auth';
import { badRequest, forbidden, notFound } from '../../../shared/errors/AppError';
import { reservationRepository } from '../../reservations/repositories/reservation.repository';

export class CheckInService {
  /** Simulated QR: the payload the UI renders as a QR code is the reservation code. */
  async getQr(reservationId: number, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    if (reservation.UserID !== user.userId && !user.roles.includes('ADMIN') && !user.permissions.includes('checkins.manage')) {
      throw forbidden('You can only get the QR code of your own reservations');
    }
    if (reservation.Status !== 'APPROVED') {
      throw badRequest(`QR code is only available for APPROVED reservations; current status is ${reservation.Status}`);
    }
    return {
      reservationId: reservation.ReservationID,
      reservationCode: reservation.ReservationCode,
      qrToken: reservation.ReservationCode,
      startDateTime: reservation.StartDateTime,
      endDateTime: reservation.EndDateTime
    };
  }

  async myHistory(userId: number) {
    return database.query(
      `SELECT c.*, rs.ReservationCode, rs.StartDateTime, rs.EndDateTime, r.ResourceName
       FROM CheckIns c
       JOIN Reservations rs ON rs.ReservationID = c.ReservationID
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE rs.UserID = @userId
       ORDER BY c.CheckInID DESC`,
      { userId }
    );
  }
}

export const checkInService = new CheckInService();