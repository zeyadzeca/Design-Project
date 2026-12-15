import { badRequest, notFound } from '../../../shared/errors/AppError';
import { AuthUser } from '../../../shared/interfaces/auth';
import { notificationService } from '../../../shared/services/notification.service';
import { paginated } from '../../../shared/utils/response';
import { reservationRepository } from '../../reservations/repositories/reservation.repository';
import { approvalRepository } from '../repositories/approval.repository';
import { createApprovalChain } from './approval-chain';
import { ApprovalDecisionInput, PendingApprovalsQuery } from '../dto/approval.dto';
import { Response } from 'express';

export class ApprovalService {
  async createForReservation(reservationId: number, submittedBy: number) {
    const existing = await approvalRepository.getRequestByReservation(reservationId);
    if (existing) return existing;

    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');

    const requesterRoles = await approvalRepository.getUserRoles(reservation.UserID);
    let requiredRoles: string[] = [];
    if (requesterRoles.includes('ADMIN')) {
      requiredRoles = [];
    } else if (requesterRoles.includes('FACULTY')) {
      requiredRoles = ['ADMIN'];
    } else {
      requiredRoles = ['FACULTY', 'ADMIN'];
    }

    const requestId = await approvalRepository.createRequest(reservationId);
    let order = 1;
    for (const roleName of requiredRoles) {
      const roleId = await approvalRepository.getRoleIdByName(roleName);
      if (roleId) {
        await approvalRepository.createStep(requestId, order, roleId);
        order += 1;
      }
    }

    const hasSteps = order > 1;
    if (!hasSteps) {
      await approvalRepository.updateRequest(requestId, 'APPROVED');
      await reservationRepository.setStatus(reservationId, 'APPROVED', submittedBy, 'Approval not required for administrator');
    }
    return approvalRepository.getRequest(requestId);
  }

  async pending(user: AuthUser, query: PendingApprovalsQuery, res: Response) {
    const roleIds = await approvalRepository.getRoleIdsByNames(user.roles);
    const rows = await approvalRepository.pendingForUser(user.userId, roleIds);
    const offset = (query.page - 1) * query.pageSize;
    const pageRows = rows.slice(offset, offset + query.pageSize);
    paginated(res, pageRows, query.page, query.pageSize, rows.length);
  }

  async decide(stepId: number, input: ApprovalDecisionInput, approver: AuthUser) {
    const step = await approvalRepository.getStep(stepId);
    if (!step) throw notFound('Approval step not found');

    const requestSteps = await approvalRepository.getSteps(step.ApprovalRequestID);
    const previousStepsApproved = requestSteps
      .filter((item: any) => item.StepOrder < step.StepOrder)
      .every((item: any) => item.Status === 'APPROVED');

    await createApprovalChain().validate({
      step: {
        ApprovalStepID: step.ApprovalStepID,
        ApprovalRequestID: step.ApprovalRequestID,
        StepOrder: step.StepOrder,
        Status: step.Status,
        RequestStatus: step.RequestStatus,
        RequiredRoleName: step.RequiredRoleName,
        AssignedApproverID: step.AssignedApproverID,
        ReservationID: step.ReservationID,
        RequesterID: step.RequesterID
      },
      approver,
      previousStepsApproved
    });

    await approvalRepository.decideStep(stepId, input.decision, input.comments || null, approver.userId);

    if (input.decision === 'REJECTED') {
      await approvalRepository.updateRequest(step.ApprovalRequestID, 'REJECTED');
      await reservationRepository.setStatus(step.ReservationID, 'REJECTED', approver.userId, input.comments || 'Reservation rejected');
      await notificationService.create({
        userId: step.RequesterID,
        reservationId: step.ReservationID,
        notificationType: 'RESERVATION_REJECTED',
        title: 'Reservation rejected',
        message: `Reservation ${step.ReservationCode} was rejected${input.comments ? `: ${input.comments}` : '.'}`
      });
      return approvalRepository.getStep(stepId);
    }

    const nextStep = await approvalRepository.getNextPendingStep(step.ApprovalRequestID, step.StepOrder);
    if (nextStep) {
      await approvalRepository.updateRequest(step.ApprovalRequestID, 'PENDING', nextStep.StepOrder);
    } else {
      await approvalRepository.updateRequest(step.ApprovalRequestID, 'APPROVED');
      await reservationRepository.setStatus(step.ReservationID, 'APPROVED', approver.userId, input.comments || 'Reservation approved');
      await notificationService.create({
        userId: step.RequesterID,
        reservationId: step.ReservationID,
        notificationType: 'RESERVATION_APPROVED',
        title: 'Reservation approved',
        message: `Reservation ${step.ReservationCode} has been approved.`
      });
    }

    return approvalRepository.getStep(stepId);
  }

  async detail(stepId: number) {
    const step = await approvalRepository.getStep(stepId);
    if (!step) throw notFound('Approval step not found');
    return {
      step,
      actions: await approvalRepository.getActions(stepId)
    };
  }
}

export const approvalService = new ApprovalService();
