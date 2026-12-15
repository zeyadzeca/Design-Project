import { Request, Response } from 'express';
import { calendarService } from '../services/calendar.service';
import { success } from '../../../shared/utils/response';

export class CalendarController {
  events = async (req: Request, res: Response) => {
    success(res, await calendarService.events(req.query as never, req.auth!.user));
  };

  exportIcs = async (req: Request, res: Response) => {
    const ics = await calendarService.exportIcs(req.query as never, req.auth!.user);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="reservations.ics"');
    res.send(ics);
  };

  importEvents = async (req: Request, res: Response) => {
    success(res, await calendarService.importEvents(req.body, req.auth!.user), undefined, 201);
  };

  utilization = async (req: Request, res: Response) => {
    success(res, await calendarService.utilization(req.query as never));
  };
}

export const calendarController = new CalendarController();
