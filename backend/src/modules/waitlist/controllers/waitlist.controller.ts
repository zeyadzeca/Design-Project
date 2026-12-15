import { Request, Response } from 'express';
import { waitlistService } from '../services/waitlist.service';
import { success } from '../../../shared/utils/response';

export class WaitlistController {
  join = async (req: Request, res: Response) => {
    success(res, await waitlistService.join(req.auth!.user, req.body), undefined, 201);
  };

  my = async (req: Request, res: Response) => {
    success(res, await waitlistService.my(req.auth!.user, req.query as never));
  };

  get = async (req: Request, res: Response) => {
    success(res, await waitlistService.get(Number(req.params.id)));
  };

  respond = async (req: Request, res: Response) => {
    success(res, await waitlistService.respond(Number(req.params.entryId), req.body, req.auth!.user));
  };

  leave = async (req: Request, res: Response) => {
    success(res, await waitlistService.leave(Number(req.params.entryId), req.auth!.user));
  };
}

export const waitlistController = new WaitlistController();
