import { badRequest, forbidden, notFound } from '../../../shared/errors/AppError';
import { eventBus } from '../../notifications/services/NotificationObserver(ObserverDesignPattern)';
import { reservationProxy } from '../../eligibility/services/EligibilityProxy(ProxyDesignPattern)';
import { notificationService } from '../../../shared/services/notification.service';
import { AuthUser } from '../../../shared/interfaces/auth';
import { resourceService } from '../../resources/services/resource.service';
import { userRepository } from '../../auth/repositories/user.repository';
import { waitlistRepository } from '../repositories/waitlist.repository';
import { JoinWaitlistInput, RespondWaitlistInput, WaitlistQuery } from '../dto/waitlist.dto';
import { ReservationRecord } from '../../reservations/entities/reservation.entity';

const OFFER_MINUTES = 15;

export class WaitlistService {
  async join(user: AuthUser, input: JoinWaitlistInput) {
    if (input.endDateTime <= input.startDateTime) throw badRequest('End date/time must be after start date/time');
    await resourceService.getDetails(input.resourceId);

    let waitlist = await waitlistRepository.findWaitlist(input);
    if (!waitlist) {
      const waitlistId = await waitlistRepository.createWaitlist(input);
      waitlist = await waitlistRepository.getWaitlist(waitlistId);
    }

    const entries = await waitlistRepository.listEntries(waitlist.WaitlistID);
    if (entries.some((entry: any) => entry.UserID === user.userId && ['WAITING', 'OFFERED', 'ACCEPTED'].includes(entry.Status))) {
      throw badRequest('You are already on this waitlist');
    }

    const position = await waitlistRepository.maxQueuePosition(waitlist.WaitlistID) + 1;
    const entryId = await waitlistRepository.createEntry(waitlist.WaitlistID, user.userId, position);
    return { waitlist, entry: await waitlistRepository.getEntry(entryId) };
  }

  async my(user: AuthUser, query: WaitlistQuery) {
    await this.processExpiredOffers();
    return waitlistRepository.listForUser(user.userId, query.status);
  }

  async processExpiredOffers() {
    const expired = await waitlistRepository.expireOffers();
    for (const entry of expired) {
      await notificationService.create({
        userId: entry.UserID,
        notificationType: 'WAITLIST_OFFER_EXPIRED',
        title: 'Waitlist offer expired',
        message: 'You did not respond in time, so the slot was offered to the next person in the queue.'
      });
      await this.offerNext(entry.WaitlistID);
    }
    return expired.length;
  }

  async get(waitlistId: number) {
    await this.processExpiredOffers();
    const waitlist = await waitlistRepository.getWaitlist(waitlistId);
    if (!waitlist) throw notFound('Waitlist not found');
    return { waitlist, entries: await waitlistRepository.listEntries(waitlistId) };
  }

  async respond(entryId: number, input: RespondWaitlistInput, user: AuthUser) {
    await this.processExpiredOffers();
    const entry = await waitlistRepository.getEntry(entryId);
    if (!entry) throw notFound('Waitlist entry not found');
    if (entry.UserID !== user.userId && !user.roles.includes('ADMIN')) {
      throw forbidden('You can only respond to your own waitlist offers');
    }
    if (entry.Status !== 'OFFERED') {
      throw badRequest(`Waitlist entry is ${entry.Status}, not OFFERED`);
    }
    if (new Date(entry.OfferExpiresAt) < new Date()) {
      throw badRequest('This waitlist offer has expired');
    }

    if (input.decision === 'DECLINED') {
      await waitlistRepository.respond(entryId, 'DECLINED');
      await this.offerNext(entry.WaitlistID);
      return waitlistRepository.getEntry(entryId);
    }

    const authUser = await this.getAuthUser(entry.UserID);
    const result = await reservationProxy.create(authUser, {
      resourceId: entry.ResourceID,
      startDateTime: new Date(entry.DesiredStartDateTime),
      endDateTime: new Date(entry.DesiredEndDateTime),
      purpose: 'Waitlist offer acceptance',
      attendeeCount: 1,
      idempotencyKey: `waitlist-${entryId}`
    });

    if (result.blocked) {
      throw badRequest(result.eligibility.reasons.join(' '));
    }

    await waitlistRepository.respond(entryId, 'ACCEPTED', result.reservation?.ReservationID ?? null);
    return waitlistRepository.getEntry(entryId);
  }

  async leave(entryId: number, user: AuthUser) {
    const entry = await waitlistRepository.getEntry(entryId);
    if (!entry) throw notFound('Waitlist entry not found');
    if (entry.UserID !== user.userId && !user.roles.includes('ADMIN')) {
      throw forbidden('You can only leave your own waitlist entries');
    }
    if (!['WAITING', 'OFFERED'].includes(entry.Status)) {
      throw badRequest(`Waitlist entry is ${entry.Status} and cannot be cancelled`);
    }
    await waitlistRepository.cancelEntry(entryId);
    return waitlistRepository.getEntry(entryId);
  }

  async handleReservationCancelled(reservation: ReservationRecord) {
    const waitlists = await waitlistRepository.findMatchingOpenWaitlists(
      reservation.ResourceID,
      reservation.StartDateTime,
      reservation.EndDateTime
    );
    for (const waitlist of waitlists) {
      await this.offerNext(waitlist.WaitlistID);
    }
  }

  private async offerNext(waitlistId: number) {
    const entry = await waitlistRepository.firstWaiting(waitlistId);
    if (!entry) return null;
    const expiresAt = new Date(Date.now() + OFFER_MINUTES * 60000);
    await waitlistRepository.markOffered(entry.WaitlistEntryID, expiresAt);
    await notificationService.create({
      userId: entry.UserID,
      notificationType: 'WAITLIST_OFFER',
      title: 'Waitlist slot available',
      message: `A slot is available for ${entry.ResourceName || 'the resource'} from ${new Date(entry.DesiredStartDateTime).toLocaleString()} to ${new Date(entry.DesiredEndDateTime).toLocaleString()}. Accept within ${OFFER_MINUTES} minutes.`
    });
    return waitlistRepository.getEntry(entry.WaitlistEntryID);
  }

  private async getAuthUser(userId: number): Promise<AuthUser> {
    const user = await userRepository.findById(userId);
    if (!user || !user.IsActive) throw forbidden('Waitlist user account is inactive');
    const context = await userRepository.getAuthContext(userId);
    return {
      userId: user.UserID,
      firstName: user.FirstName,
      lastName: user.LastName,
      email: user.Email,
      isActive: user.IsActive,
      roles: Array.from(new Set(context.map((row) => row.RoleName).filter(Boolean))),
      permissions: Array.from(new Set(context.map((row) => row.PermissionKey).filter(Boolean)))
    };
  }
}

export const waitlistService = new WaitlistService();

eventBus.on('reservation.cancelled', async (payload) => {
  await waitlistService.handleReservationCancelled(payload as ReservationRecord);
});


// Reservation released by the auto-release job (no-show): offer the slot only if it has not ended yet
eventBus.on('reservation.released', async (payload) => {
  const reservation = payload as ReservationRecord;
  if (new Date(reservation.EndDateTime) <= new Date()) return;
  await waitlistService.handleReservationCancelled(reservation);
});