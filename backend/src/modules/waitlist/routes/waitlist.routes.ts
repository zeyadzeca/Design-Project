import { Router } from 'express';
import { waitlistController } from '../controllers/waitlist.controller';
import { joinWaitlistSchema, respondWaitlistSchema, waitlistQuerySchema } from '../dto/waitlist.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const waitlistRoutes = Router();

waitlistRoutes.use(authenticate);
waitlistRoutes.post('/join', requirePermission('waitlist.manage', 'reservations.create'), validateBody(joinWaitlistSchema), asyncHandler(waitlistController.join));
waitlistRoutes.get('/my', requirePermission('waitlist.manage', 'reservations.manage-own'), validateQuery(waitlistQuerySchema), asyncHandler(waitlistController.my));
waitlistRoutes.get('/:id', requirePermission('waitlist.manage', 'reservations.manage-own'), asyncHandler(waitlistController.get));
waitlistRoutes.post('/entries/:entryId/respond', requirePermission('waitlist.manage', 'reservations.manage-own'), validateBody(respondWaitlistSchema), asyncHandler(waitlistController.respond));
waitlistRoutes.delete('/entries/:entryId', requirePermission('waitlist.manage', 'reservations.manage-own'), asyncHandler(waitlistController.leave));
