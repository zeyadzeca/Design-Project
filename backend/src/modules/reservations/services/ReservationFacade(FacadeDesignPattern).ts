import { AuthUser } from '../../../shared/interfaces/auth';
import { reservationService } from './reservation.service';
import { approvalService } from '../../approvals/services/approval.service';
import {
  commandInvoker, CreateReservationCommand, UpdateReservationCommand, CancelReservationCommand,
  ApproveStepCommand, RejectStepCommand
} from './ReservationCommand(CommandDesignPattern)';
import { CreateReservationInput, UpdateReservationInput } from '../dto/reservation.dto';

/** Facade: one entry point for the reservation workflow (eligibility → booking → approval → cancel). */
export class ReservationFacade {
  availability(q: Parameters<typeof reservationService.availability>[0]) { return reservationService.availability(q); }
  book(user: AuthUser, input: CreateReservationInput) { return commandInvoker.run(new CreateReservationCommand(user, input), user.userId); }
  modify(id: number, input: UpdateReservationInput, user: AuthUser) { return commandInvoker.run(new UpdateReservationCommand(id, input, user), user.userId); }
  cancel(id: number, reason: string | null | undefined, user: AuthUser) { return commandInvoker.run(new CancelReservationCommand(id, reason, user), user.userId); }
  approve(stepId: number, comments: string | null | undefined, user: AuthUser) { return commandInvoker.run(new ApproveStepCommand(stepId, comments, user), user.userId); }
  reject(stepId: number, reason: string, user: AuthUser) { return commandInvoker.run(new RejectStepCommand(stepId, reason, user), user.userId); }
  decide(stepId: number, decision: 'APPROVED' | 'REJECTED', comments: string | null | undefined, user: AuthUser) {
    return decision === 'APPROVED' ? this.approve(stepId, comments, user) : this.reject(stepId, comments ?? '', user);
  }
  approvalTimeline(reservationId: number, user: AuthUser) { return approvalService.timelineForReservation(reservationId, user); }
}
export const reservationFacade = new ReservationFacade();
