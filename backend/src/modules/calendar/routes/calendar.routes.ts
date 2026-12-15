import { Router } from 'express';
import { calendarController } from '../controllers/calendar.controller';
import { calendarEventsQuerySchema, calendarImportSchema, utilizationQuerySchema } from '../dto/calendar.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const calendarRoutes = Router();
export const reportRoutes = Router();

calendarRoutes.use(authenticate);
calendarRoutes.get('/events', requirePermission('calendar.sync', 'reservations.manage-own', 'reservations.manage-all'), validateQuery(calendarEventsQuerySchema), asyncHandler(calendarController.events));
calendarRoutes.get('/export', requirePermission('calendar.sync', 'reservations.manage-own', 'reservations.manage-all'), validateQuery(calendarEventsQuerySchema), asyncHandler(calendarController.exportIcs));
calendarRoutes.post('/import', requirePermission('calendar.sync'), validateBody(calendarImportSchema), asyncHandler(calendarController.importEvents));

reportRoutes.use(authenticate);
reportRoutes.get('/utilization', requirePermission('reports.view'), validateQuery(utilizationQuerySchema), asyncHandler(calendarController.utilization));
