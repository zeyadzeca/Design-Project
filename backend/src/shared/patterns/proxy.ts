import { AuthUser } from '../interfaces/auth';
import { eligibilityService } from '../../modules/eligibility/services/eligibility.service';
import { resourceService } from '../../modules/resources/services/resource.service';
import { reservationService } from '../../modules/reservations/services/reservation.service';
import { CreateReservationInput } from '../../modules/reservations/dto/reservation.dto';
import { badRequest, forbidden } from '../errors/AppError';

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
