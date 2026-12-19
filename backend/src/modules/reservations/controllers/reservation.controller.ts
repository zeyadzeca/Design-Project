import { Request, Response } from 'express';
import { reservationService } from '../services/reservation.service';
import { reservationFacade } from '../services/ReservationFacade(FacadeDesignPattern)';
import { success } from '../../../shared/utils/response';
import { badRequest } from '../../../shared/errors/AppError';

export class ReservationController {
  availability = async (req: Request, res: Response) => {
    success(res, await reservationService.availability(req.query as never));
  };

  busySlots = async (req: Request, res: Response) => {
    success(res, await reservationService.busySlots(req.query as never));
  };

  create = async (req: Request, res: Response) => {
    const result = await reservationFacade.book(req.auth!.user, req.body);
    if (result.blocked) {
      res.status(422).json({
        success: false,
        error: {
          code: 'RESERVATION_INELIGIBLE',
          message: 'Reservation eligibility checks failed',
          details: result.eligibility
        }
      });
      return;
    }
    success(res, result.reservation, { eligibility: result.eligibility }, 201);
  };

  update = async (req: Request, res: Response) => {
    success(res, await reservationFacade.modify(Number(req.params.id), req.body, req.auth!.user));
  };

  cancel = async (req: Request, res: Response) => {
    success(res, await reservationFacade.cancel(Number(req.params.id), req.body?.reason, req.auth!.user));
  };

  undo = async (req: Request, res: Response) => {
    success(res, await reservationService.undoLastUpdate(Number(req.params.id), req.auth!.user));
  };

  my = async (req: Request, res: Response) => {
    await reservationService.myReservations(req.auth!.user.userId, req.query as never, res);
  };

  all = async (req: Request, res: Response) => {
    await reservationService.allReservations(req.query as never, res);
  };
 // added the id parameter to the history method to allow fetching the history of a specific reservation
  history = async (req: Request, res: Response) => {
    success(res, await reservationService.history(Number(req.params.id), req.auth!.user));
  };

  checkIn = async (req: Request, res: Response) => {
    success(res, await reservationService.checkIn(req.body, req.auth!.user), undefined, 201);
  };

  noShow = async (req: Request, res: Response) => {
    success(res, await reservationService.markNoShow(Number(req.params.id), req.auth!.user));
  };

  complete = async (req: Request, res: Response) => {
    success(res, await reservationService.markComplete(Number(req.params.id), req.auth!.user));
  };

}

export const reservationController = new ReservationController();
