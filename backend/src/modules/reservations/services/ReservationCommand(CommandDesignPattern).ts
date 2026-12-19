import { AuthUser } from '../../../shared/interfaces/auth';
import { reservationService } from './reservation.service';
import { approvalService } from '../../approvals/services/approval.service';
import { reservationProxy } from '../../eligibility/services/EligibilityProxy(ProxyDesignPattern)';
import { CreateReservationInput, UpdateReservationInput } from '../dto/reservation.dto';

/** Command: every reservation action is an object that can be executed, logged and audited. */
export interface ReservationCommand<T = unknown> {
  readonly name: string;
  execute(): Promise<T>;
}

export class CreateReservationCommand implements ReservationCommand {
  readonly name = 'CREATE';
  constructor(private user: AuthUser, private input: CreateReservationInput) {}
  execute() { return reservationProxy.create(this.user, this.input); }
}
export class UpdateReservationCommand implements ReservationCommand {
  readonly name = 'UPDATE';
  constructor(private id: number, private input: UpdateReservationInput, private user: AuthUser) {}
  execute() { return reservationService.update(this.id, this.input, this.user); }
}
export class CancelReservationCommand implements ReservationCommand {
  readonly name = 'CANCEL';
  constructor(private id: number, private reason: string | null | undefined, private user: AuthUser) {}
  execute() { return reservationService.cancel(this.id, this.reason, this.user); }
}
export class ApproveStepCommand implements ReservationCommand {
  readonly name = 'APPROVE';
  constructor(private stepId: number, private comments: string | null | undefined, private user: AuthUser) {}
  execute() { return approvalService.decide(this.stepId, { decision: 'APPROVED', comments: this.comments } as never, this.user); }
}
export class RejectStepCommand implements ReservationCommand {
  readonly name = 'REJECT';
  constructor(private stepId: number, private reason: string, private user: AuthUser) {}
  execute() { return approvalService.decide(this.stepId, { decision: 'REJECTED', comments: this.reason } as never, this.user); }
}

export interface CommandLogEntry { name: string; userId: number; at: Date; ok: boolean }

/** Invoker: runs commands and keeps an in-memory execution log. */
export class ReservationCommandInvoker {
  readonly log: CommandLogEntry[] = [];

  async run<T>(command: ReservationCommand<T>, userId: number): Promise<T> {
    try {
      const result = await command.execute();
      this.log.push({ name: command.name, userId, at: new Date(), ok: true });
      return result;
    } catch (e) {
      this.log.push({ name: command.name, userId, at: new Date(), ok: false });
      throw e;
    }
  }
}
export const commandInvoker = new ReservationCommandInvoker();
