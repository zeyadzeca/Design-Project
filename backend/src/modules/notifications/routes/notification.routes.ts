import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const notificationRoutes = Router();

notificationRoutes.use(authenticate);
notificationRoutes.get('/', asyncHandler(notificationController.list));
notificationRoutes.patch('/:id/read', asyncHandler(notificationController.markRead));
