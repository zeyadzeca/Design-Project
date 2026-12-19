import { Request, Response } from 'express';
import { notificationService } from '../../../shared/services/notification.service';
import { success } from '../../../shared/utils/response';

export class NotificationController {
  list = async (req: Request, res: Response) => {
    const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';
    success(res, await notificationService.listForUser(req.auth!.user.userId, unreadOnly));
  };

  unreadCount = async (req: Request, res: Response) => {
    success(res, { count: await notificationService.unreadCount(req.auth!.user.userId) });
  };

  markRead = async (req: Request, res: Response) => {
    await notificationService.markRead(Number(req.params.id), req.auth!.user.userId);
    success(res, { marked: true });
  };

  markAllRead = async (req: Request, res: Response) => {
    await notificationService.markAllRead(req.auth!.user.userId);
    success(res, { marked: true });
  };
}

export const notificationController = new NotificationController();