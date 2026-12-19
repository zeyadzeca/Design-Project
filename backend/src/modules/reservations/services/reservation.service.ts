import { badRequest, conflict, forbidden, notFound } from '../../../shared/errors/AppError';
import { paginated } from '../../../shared/utils/response';
import { assertReservationTransition, ReservationStatus, stateFor } from './ReservationState(StateDesignPattern)';import { getReservationStrategy } from './ReservationStrategy(StrategyDesignPattern)';
import { reservationMediator } from './ReservationMediator(MediatorDesignPattern)';
import { ReservationMemento, mementoCaretaker } from './ReservationMemento(MementoDesignPattern)';
import { notificationService } from '../../../shared/services/notification.service';
import { resourceService } from '../../resources/services/resource.service';
import { eligibilityService } from '../../eligibility/services/eligibility.service';
import { approvalService } from '../../approvals/services/approval.service';
import { reservationRepository } from '../repositories/reservation.repository';
import { AvailabilityQuery, CreateReservationInput, ReservationQuery, UpdateReservationInput } from '../dto/reservation.dto';
import { AuthUser } from '../../../shared/interfaces/auth';
import { Response } from 'express';

export class ReservationService {
  async availability(query: AvailabilityQuery) {
    const details = await resourceService.getDetails(query.resourceId);
    const conflicts = await reservationRepository.getConflicts(query.resourceId, query.startDateTime, query.endDateTime);
    const maintenance = details.maintenance.filter((period) =>
      new Date(period.StartDateTime) < query.endDateTime && new Date(period.EndDateTime) > query.startDateTime
    );

    let bookable = true;
    let bookableReason: string | null = null;
    try {
      await resourceService.assertBookable(query.resourceId, query.startDateTime, query.endDateTime);
    } catch (error) {
      bookable = false;
      bookableReason = error instanceof Error ? error.message : 'Resource is not bookable';
    }

    return {
      resource: details,
      requested: query,
      available: bookable && conflicts.length === 0 && maintenance.length === 0,
      bookable,
      bookableReason,
      conflicts,
      maintenanceConflicts: maintenance
    };
  }

  async createConfirmed(user: AuthUser, input: CreateReservationInput, requiresApproval: boolean) {
    if (input.idempotencyKey) {
      const existing = await reservationRepository.getByIdempotencyKey(input.idempotencyKey);
      if (existing) return existing;
    }

    const details = await resourceService.getDetails(input.resourceId);
    const parent = details.ParentResourceID ? await resourceService.getDetails(details.ParentResourceID) : null;
    getReservationStrategy(details.ResourceType).validate({
      resource: details,
      parentResource: parent,
      attendeeCount: input.attendeeCount
    });

    const status: ReservationStatus = requiresApproval ? 'PENDING_APPROVAL' : 'APPROVED';
    const reservationId = await reservationRepository.create(
      { ...input, userId: user.userId, status },
      user.userId
    );
    const reservation = await reservationRepository.getById(reservationId);

    if (requiresApproval) {
      await approvalService.createForReservation(reservationId, user.userId);
      await reservationMediator.notify({ type: 'reservation.submitted', userId: user.userId, reservationId, code: reservation?.ReservationCode ?? '' });
    } else {
      await reservationMediator.notify({ type: 'reservation.confirmed', userId: user.userId, reservationId, code: reservation?.ReservationCode ?? '' });
    }

    return reservation;
  }

  // helper function to get busy slots for a resource within a given time range
  async busySlots(query: AvailabilityQuery) {
    const rows = await reservationRepository.getConflicts(query.resourceId, query.startDateTime, query.endDateTime);
    return rows.map((r) => ({ startDateTime: r.StartDateTime, endDateTime: r.EndDateTime, status: r.Status }));
  }


  async update(reservationId: number, input: UpdateReservationInput, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    this.assertCanModify(reservation.UserID, user);
    if (!stateFor(reservation.Status).canModify) {
      throw badRequest(`Reservation cannot be updated while ${reservation.Status}`);
    }

    const start = input.startDateTime ?? reservation.StartDateTime;
    const end = input.endDateTime ?? reservation.EndDateTime;
    if (end <= start) throw badRequest('End date/time must be after start date/time');

    const eligibility = await eligibilityService.checkEligibility({
      userId: reservation.UserID,
      resourceId: reservation.ResourceID,
      startDateTime: start,
      endDateTime: end,
      attendeeCount: input.attendeeCount ?? reservation.AttendeeCount
    });
    if (!eligibility.eligible) {
      throw badRequest(eligibility.reasons.join(' '));
    }
    // blocking time changes for approved reservations that require approval
    const timeChanged =
      start.getTime() !== reservation.StartDateTime.getTime() ||
      end.getTime() !== reservation.EndDateTime.getTime();
    if (reservation.Status === 'APPROVED' && eligibility.requiresApproval && timeChanged) {
      throw badRequest('This resource needs approval. Cancel and book again to change the time.');
    }


    await resourceService.assertBookable(reservation.ResourceID, start, end);
    // check number of attendees 
    const details = await resourceService.getDetails(reservation.ResourceID);
    const parent = details.ParentResourceID ? await resourceService.getDetails(details.ParentResourceID) : null;
    getReservationStrategy(details.ResourceType).validate({
      resource: details,
      parentResource: parent,
      attendeeCount: input.attendeeCount ?? reservation.AttendeeCount
    });

    mementoCaretaker.save(ReservationMemento.capture(reservationId, {
      startDateTime: reservation.StartDateTime,
      endDateTime: reservation.EndDateTime,
      purpose: reservation.Purpose ?? null,
      attendeeCount: reservation.AttendeeCount
    }));
    await reservationRepository.update(reservationId, input, user.userId);
    return reservationRepository.getById(reservationId);
  }

  /** Memento: restore the reservation to its state before the last modification (re-validated like any update). */
  async undoLastUpdate(reservationId: number, user: AuthUser) {
    const memento = mementoCaretaker.pop(reservationId);
    if (!memento) throw badRequest('Nothing to undo for this reservation');
    return this.update(reservationId, memento.getState(), user);
  }

  async cancel(reservationId: number, reason: string | null | undefined, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    this.assertCanModify(reservation.UserID, user);
    assertReservationTransition(reservation.Status, 'CANCELLED');
    await reservationRepository.setStatus(reservationId, 'CANCELLED', user.userId, reason);
    await notificationService.create({
      userId: reservation.UserID,
      reservationId,
      notificationType: 'RESERVATION_CANCELLED',
      title: 'Reservation cancelled',
      message: `Reservation ${reservation.ReservationCode} was cancelled.`
    });
    await reservationMediator.notify({ type: 'reservation.cancelled', reservation });
    return reservationRepository.getById(reservationId);
  }

  private withState<T extends { Status: string }>(rows: T[]) {
  return rows.map((r) => {
    const state = stateFor(r.Status);
    return { ...r, allowedTransitions: state.allowedTransitions, canModify: state.canModify };
  });
}

  async myReservations(userId: number, query: ReservationQuery, res: Response) {
    const result = await reservationRepository.listMine(userId, query);
    paginated(res, this.withState(result.rows), query.page, query.pageSize, result.total);
  }

  async allReservations(query: ReservationQuery, res: Response) {
    const result = await reservationRepository.listAll(query);
    paginated(res, this.withState(result.rows), query.page, query.pageSize, result.total);
  }
  // restricting history access to the owner of the reservation or an admin user

  async history(reservationId: number, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    this.assertCanModify(reservation.UserID, user);
    return reservationRepository.history(reservationId);
  }

  async checkIn(input: { reservationId?: number; qrToken?: string | null; notes?: string | null }, user: AuthUser) {
    let reservation = input.reservationId ? await reservationRepository.getById(input.reservationId) : null;
    if (!reservation && input.qrToken) {
      reservation = await reservationRepository.getByCode(input.qrToken);
    }
    if (!reservation) throw notFound('Reservation not found');
    if (reservation.UserID !== user.userId && !user.roles.includes('ADMIN') && !user.permissions.includes('checkins.manage')) {
      throw forbidden('You can only check in to your own reservations');
    }
    if (reservation.Status !== 'APPROVED' && reservation.Status !== 'CHECKED_IN') {
      throw badRequest(`Reservation must be APPROVED before check-in; current status is ${reservation.Status}`);
    }

    const now = Date.now();
    const opensAt = new Date(reservation.StartDateTime).getTime() - 30 * 60 * 1000;
    const closesAt = new Date(reservation.EndDateTime).getTime();
    if (now < opensAt || now > closesAt) {
      throw badRequest('Check-in is only allowed from 30 minutes before the start time until the reservation end time');
    }

    const checkInId = await reservationRepository.createCheckIn(reservation.ReservationID, user.userId, input.qrToken ? 'QR' : 'MANUAL', input.notes);
    await reservationRepository.setStatus(reservation.ReservationID, 'CHECKED_IN', user.userId, 'Checked in');
    return { checkInId, reservation: await reservationRepository.getById(reservation.ReservationID) };
  }

  async markNoShow(reservationId: number, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    this.assertCanModify(reservation.UserID, user);
    assertReservationTransition(reservation.Status, 'NO_SHOW');
    await reservationRepository.setStatus(reservationId, 'NO_SHOW', user.userId, 'Marked as no-show');
    await notificationService.create({
      userId: reservation.UserID,
      reservationId,
      notificationType: 'RESERVATION_NO_SHOW',
      title: 'Marked as no-show',
      message: `Reservation ${reservation.ReservationCode} was marked as a no-show.`
    });
    return reservationRepository.getById(reservationId);
  }


  async markComplete(reservationId: number, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    this.assertCanModify(reservation.UserID, user);
    assertReservationTransition(reservation.Status, 'COMPLETED');
    await reservationRepository.setStatus(reservationId, 'COMPLETED', user.userId, 'Marked as completed');
    return reservationRepository.getById(reservationId);
  }


  private assertCanModify(ownerId: number, user: AuthUser) {
    if (ownerId !== user.userId && !user.roles.includes('ADMIN') && !user.permissions.includes('reservations.manage-all')) {
      throw forbidden('You can only modify your own reservations');
    }
  }
}

export const reservationService = new ReservationService();
