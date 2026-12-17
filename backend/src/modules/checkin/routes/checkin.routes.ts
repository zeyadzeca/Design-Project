import { Router } from 'express';
import { checkInController } from '../controllers/checkin.controller';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const checkInExtraRoutes = Router();

checkInExtraRoutes.use(authenticate);
checkInExtraRoutes.get('/my', requirePermission('reservations.manage-own', 'checkins.manage'), asyncHandler(checkInController.myHistory));
checkInExtraRoutes.get('/qr/:reservationId', requirePermission('reservations.manage-own', 'checkins.manage'), asyncHandler(checkInController.qr));