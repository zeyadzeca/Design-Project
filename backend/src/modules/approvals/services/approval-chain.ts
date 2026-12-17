import { badRequest, forbidden } from '../../../shared/errors/AppError';
import { AuthUser } from '../../../shared/interfaces/auth';

export interface ApprovalStepContext {
  ApprovalStepID: number;
  ApprovalRequestID: number;
  StepOrder: number;
  Status: string;
  RequestStatus: string;
  RequiredRoleName?: string | null;
  AssignedApproverID?: number | null;
  ReservationID: number;
  RequesterID: number;
}

export interface ApprovalContext {
  step: ApprovalStepContext;
  approver: AuthUser;
  previousStepsApproved: boolean;
   comments?: string | null;
}

export interface ApprovalHandler {
  readonly name: string;
  handle(context: ApprovalContext): Promise<void> | void;
}

export class SequenceApprovalHandler implements ApprovalHandler {
  readonly name = 'sequence';
  async handle({ step, previousStepsApproved }: ApprovalContext) {
    if (!previousStepsApproved) {
      throw badRequest('Previous approval steps must be completed before this step can be decided');
    }
    if (step.Status !== 'PENDING') {
      throw badRequest(`Approval step is already ${step.Status}`);
    }
    if (step.RequestStatus !== 'PENDING') {
      throw badRequest(`Approval request is already ${step.RequestStatus}`);
    }
  }
}

export class RoleApprovalHandler implements ApprovalHandler {
  readonly name = 'role';
  async handle({ step, approver }: ApprovalContext) {
    const isAdmin = approver.roles.includes('ADMIN');
    if (step.AssignedApproverID && step.AssignedApproverID !== approver.userId && !isAdmin) {
      throw forbidden('This approval step is assigned to another approver');
    }
    if (step.RequiredRoleName && !isAdmin && !approver.roles.includes(step.RequiredRoleName)) {
      throw forbidden(`This approval step requires the ${step.RequiredRoleName} role`);
    }
    if (approver.userId === step.RequesterID && !isAdmin) {
      throw forbidden('You cannot approve your own reservation');
    }
  }
}
export class SafetyApprovalHandler implements ApprovalHandler {
  readonly name = 'safety';
  constructor(private readonly safetyRoleName: string = 'STAFF') {}

  async handle({ step, comments }: ApprovalContext) {
    if (step.RequiredRoleName !== this.safetyRoleName) return;
    if (!comments || comments.trim().length < 5) {
      throw badRequest('Laboratory safety decisions require a safety note in the comments (at least 5 characters)');
    }
  }
}

export class ApprovalChain {
  private handlers: ApprovalHandler[] = [];

  add(handler: ApprovalHandler): this {
    this.handlers.push(handler);
    return this;
  }

  async validate(context: ApprovalContext): Promise<void> {
    for (const handler of this.handlers) {
      await handler.handle(context);
    }
  }
}

export function createApprovalChain(): ApprovalChain {
  return new ApprovalChain().add(new SequenceApprovalHandler()).add(new RoleApprovalHandler());
}
export function createLaboratoryApprovalChain(): ApprovalChain {
  return createApprovalChain().add(new SafetyApprovalHandler());
}