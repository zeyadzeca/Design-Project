import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const notificationRoutes = Router();

notificationRoutes.use(authenticate);
notificationRoutes.get('/', asyncHandler(notificationController.list));
notificationRoutes.get('/unread-count', asyncHandler(notificationController.unreadCount));
notificationRoutes.patch('/read-all', asyncHandler(notificationController.markAllRead));
notificationRoutes.patch('/:id/read', asyncHandler(notificationController.markRead));