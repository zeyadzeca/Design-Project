import { Request, Response } from 'express';
import { success } from '../../../shared/utils/response';
import { checkInService } from '../services/checkin.service';

export class CheckInController {
  qr = async (req: Request, res: Response) => {
    success(res, await checkInService.getQr(Number(req.params.reservationId), req.auth!.user));
  };

  myHistory = async (req: Request, res: Response) => {
    success(res, await checkInService.myHistory(req.auth!.user.userId));
  };
}

export const checkInController = new CheckInController();