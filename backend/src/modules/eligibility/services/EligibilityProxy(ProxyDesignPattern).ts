import { AuthUser } from '../../../shared/interfaces/auth';
import { eligibilityService } from './eligibility.service';
import { resourceService } from '../../resources/services/resource.service';
import { reservationService } from '../../reservations/services/reservation.service';
import { CreateReservationInput } from '../../reservations/dto/reservation.dto';
import { badRequest, forbidden } from '../../../shared/errors/AppError';

export class ReservationProxy {
  async create(user: AuthUser, input: CreateReservationInput) {
    if (!user.isActive) {
      throw forbidden('Account is inactive');
    }
    if (input.startDateTime <= new Date()) {
      throw badRequest('Reservations cannot start in the past');
    }

    const eligibility = await eligibilityService.checkEligibility({
      userId: user.userId,
      resourceId: input.resourceId,
      startDateTime: input.startDateTime,
      endDateTime: input.endDateTime,
      attendeeCount: input.attendeeCount
    });
    if (!eligibility.eligible) {
      return { blocked: true as const, eligibility };
    }

    await resourceService.assertBookable(input.resourceId, input.startDateTime, input.endDateTime);
    const reservation = await reservationService.createConfirmed(user, input, eligibility.requiresApproval);
    return { blocked: false as const, eligibility, reservation };
  }
}

export const reservationProxy = new ReservationProxy();
