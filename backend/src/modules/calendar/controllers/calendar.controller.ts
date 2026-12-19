import { Request, Response } from 'express';
import { calendarReportsFacade as facade } from '../services/CalendarReportsFacade(FacadeDesignPattern)';
import { success } from '../../../shared/utils/response';

export class CalendarController {
  events = async (req: Request, res: Response) => {
    success(res, await facade.getCalendar(req.query as never, req.auth!.user));
  };

  providers = async (_req: Request, res: Response) => {
    success(res, facade.providers());
  };

  exportCalendar = async (req: Request, res: Response) => {
    const result = await facade.exportCalendar(req.query as never, req.auth!.user);
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.body);
  };

  importCalendar = async (req: Request, res: Response) => {
    success(res, await facade.importCalendar(req.body, req.auth!.user), undefined, 201);
  };

  syncHistory = async (req: Request, res: Response) => {
    success(res, await facade.syncHistory(req.auth!.user));
  };

  summary = async (req: Request, res: Response) => success(res, await facade.dashboard(req.query as never));
  utilization = async (req: Request, res: Response) => success(res, await facade.utilization(req.query as never));
  mostBooked = async (req: Request, res: Response) => success(res, await facade.mostBooked(req.query as never));
  cancellations = async (req: Request, res: Response) => success(res, await facade.cancellations(req.query as never));
  noShows = async (req: Request, res: Response) => success(res, await facade.noShows(req.query as never));
  saveSnapshot = async (req: Request, res: Response) => success(res, await facade.saveUtilizationSnapshot(req.body), undefined, 201);
  snapshots = async (req: Request, res: Response) => success(res, await facade.utilizationSnapshots(req.query as never));
}

export const calendarController = new CalendarController();