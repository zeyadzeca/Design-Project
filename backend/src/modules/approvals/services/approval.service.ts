import { forbidden, notFound } from '../../../shared/errors/AppError';
import { AuthUser } from '../../../shared/interfaces/auth';
import { notificationService } from '../../../shared/services/notification.service';
import { paginated } from '../../../shared/utils/response';
import { reservationRepository } from '../../reservations/repositories/reservation.repository';
import { resourceService } from '../../resources/services/resource.service';
import { approvalRepository } from '../repositories/approval.repository';
import { approvalStepLabel, getApprovalWorkflowFactory } from './approval-workflow.factory';
import { ApprovalDecisionInput, ApprovalHistoryQuery, PendingApprovalsQuery } from '../dto/approval.dto';
import { Response } from 'express';

export class ApprovalService {
  async resolveWorkflowFactory(resourceId: number) {
    const details = await resourceService.getDetails(resourceId);
    const parent = details.ParentResourceID ? await resourceService.getDetails(details.ParentResourceID) : null;
    return getApprovalWorkflowFactory(details, parent);
  }

  async createForReservation(reservationId: number, submittedBy: number) {
    const existing = await approvalRepository.getRequestByReservation(reservationId);
    if (existing) return existing;

    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');

    const factory = await this.resolveWorkflowFactory(reservation.ResourceID);
    const requesterRoles = await approvalRepository.getUserRoles(reservation.UserID);
    const plan = factory.createStepPlanner().plan(requesterRoles);

    const requestId = await approvalRepository.createRequest(reservationId);
    let order = 1;
    for (const step of plan) {
      const roleId = await approvalRepository.getRoleIdByName(step.roleName);
      if (roleId) {
        await approvalRepository.createStep(requestId, order, roleId);
        order += 1;
      }
    }

    if (order === 1) {
      await approvalRepository.updateRequest(requestId, 'APPROVED');
      await reservationRepository.setStatus(reservationId, 'APPROVED', submittedBy, 'Approval not required for administrator');
    }
    return approvalRepository.getRequest(requestId);
  }

  async pending(user: AuthUser, query: PendingApprovalsQuery, res: Response) {
    const roleIds = await approvalRepository.getRoleIdsByNames(user.roles);
    const rows = await approvalRepository.pendingForUser(user.userId, roleIds);
    const withLabels = rows.map((row: any) => ({ ...row, StepLabel: approvalStepLabel(row.RequiredRoleName) }));
    const offset = (query.page - 1) * query.pageSize;
    paginated(res, withLabels.slice(offset, offset + query.pageSize), query.page, query.pageSize, withLabels.length);
  }

  async history(user: AuthUser, query: ApprovalHistoryQuery, res: Response) {
    const seeAll = user.roles.includes('ADMIN');
    const offset = (query.page - 1) * query.pageSize;
    const result = await approvalRepository.historyForUser(user.userId, seeAll, offset, query.pageSize);
    const rows = result.rows.map((row: any) => ({ ...row, StepLabel: approvalStepLabel(row.RequiredRoleName) }));
    paginated(res, rows, query.page, query.pageSize, result.total);
  }

  async decide(stepId: number, input: ApprovalDecisionInput, approver: AuthUser) {
    const step = await approvalRepository.getStep(stepId);
    if (!step) throw notFound('Approval step not found');

    const requestSteps = await approvalRepository.getSteps(step.ApprovalRequestID);
    const previousStepsApproved = requestSteps
      .filter((item: any) => item.StepOrder < step.StepOrder)
      .every((item: any) => item.Status === 'APPROVED');

    const factory = await this.resolveWorkflowFactory(step.ResourceID);
    await factory.createChain().validate({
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
      previousStepsApproved,
      comments: input.comments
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
        message: `Reservation ${step.ReservationCode} was rejected at "${approvalStepLabel(step.RequiredRoleName)}"${input.comments ? `: ${input.comments}` : '.'}`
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

  async cancelForReservation(reservationId: number, cancelledBy: number, reason?: string | null) {
    const request = await approvalRepository.getRequestByReservation(reservationId);
    if (!request || request.Status !== 'PENDING') return null;

    const currentStep = await approvalRepository.getCurrentPendingStep(request.ApprovalRequestID);
    if (currentStep) {
      await approvalRepository.addAction(
        currentStep.ApprovalStepID,
        cancelledBy,
        'COMMENT',
        `Reservation cancelled by requester${reason ? `: ${reason}` : ''}`
      );
    }
    await approvalRepository.cancelRequest(request.ApprovalRequestID);
    return approvalRepository.getRequest(request.ApprovalRequestID);
  }

  async timelineForReservation(reservationId: number, user: AuthUser) {
    const reservation = await reservationRepository.getById(reservationId);
    if (!reservation) throw notFound('Reservation not found');
    const isOwner = reservation.UserID === user.userId;
    if (!isOwner && !user.permissions.includes('approvals.view') && !user.roles.includes('ADMIN')) {
      throw forbidden('You cannot view the approval history of this reservation');
    }

    const request = await approvalRepository.getRequestByReservation(reservationId);
    if (!request) return { request: null, steps: [] };

    const [steps, actions] = await Promise.all([
      approvalRepository.getSteps(request.ApprovalRequestID),
      approvalRepository.getActionsByRequest(request.ApprovalRequestID)
    ]);
    return {
      request,
      steps: steps.map((step: any) => ({
        ...step,
        StepLabel: approvalStepLabel(step.RequiredRoleName),
        actions: actions.filter((action: any) => action.ApprovalStepID === step.ApprovalStepID)
      }))
    };
  }

  async detail(stepId: number) {
    const step = await approvalRepository.getStep(stepId);
    if (!step) throw notFound('Approval step not found');
    return {
      step: { ...step, StepLabel: approvalStepLabel(step.RequiredRoleName) },
      actions: await approvalRepository.getActions(stepId)
    };
  }
}

export const approvalService = new ApprovalService();