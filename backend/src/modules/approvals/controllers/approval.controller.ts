import { Request, Response } from 'express';
import { approvalService } from '../services/approval.service';
import { reservationFacade } from '../../reservations/services/ReservationFacade(FacadeDesignPattern)';
import { success } from '../../../shared/utils/response';

export class ApprovalController {
  pending = async (req: Request, res: Response) => {
    await approvalService.pending(req.auth!.user, req.query as never, res);
  };
    history = async (req: Request, res: Response) => {
    await approvalService.history(req.auth!.user, req.query as never, res);
  };

  timeline = async (req: Request, res: Response) => {
    success(res, await approvalService.timelineForReservation(Number(req.params.reservationId), req.auth!.user));
  };

  decide = async (req: Request, res: Response) => {
    success(res, await reservationFacade.decide(Number(req.params.id), req.body.decision, req.body.comments, req.auth!.user));
  };

  detail = async (req: Request, res: Response) => {
    success(res, await approvalService.detail(Number(req.params.id)));
  };
}

export const approvalController = new ApprovalController();
