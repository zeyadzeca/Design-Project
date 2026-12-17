import { Router } from 'express';
import { calendarController } from '../controllers/calendar.controller';
import {
  calendarEventsQuerySchema, calendarExportQuerySchema, calendarImportSchema,
  mostBookedQuerySchema, reportRangeQuerySchema, snapshotBodySchema
} from '../dto/calendar.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const calendarRoutes = Router();
export const reportRoutes = Router();

const viewCalendar = requirePermission('calendar.sync', 'reservations.manage-own', 'reservations.manage-all');

calendarRoutes.use(authenticate);
calendarRoutes.get('/events', viewCalendar, validateQuery(calendarEventsQuerySchema), asyncHandler(calendarController.events));
calendarRoutes.get('/providers', viewCalendar, asyncHandler(calendarController.providers));
calendarRoutes.get('/export', viewCalendar, validateQuery(calendarExportQuerySchema), asyncHandler(calendarController.exportCalendar));
calendarRoutes.post('/import', requirePermission('calendar.sync'), validateBody(calendarImportSchema), asyncHandler(calendarController.importCalendar));
calendarRoutes.get('/sync-history', requirePermission('calendar.sync'), asyncHandler(calendarController.syncHistory));

reportRoutes.use(authenticate, requirePermission('reports.view'));
reportRoutes.get('/summary', validateQuery(reportRangeQuerySchema), asyncHandler(calendarController.summary));
reportRoutes.get('/utilization', validateQuery(reportRangeQuerySchema), asyncHandler(calendarController.utilization));
reportRoutes.get('/most-booked', validateQuery(mostBookedQuerySchema), asyncHandler(calendarController.mostBooked));
reportRoutes.get('/cancellations', validateQuery(reportRangeQuerySchema), asyncHandler(calendarController.cancellations));
reportRoutes.get('/no-shows', validateQuery(reportRangeQuerySchema), asyncHandler(calendarController.noShows));
reportRoutes.get('/snapshots', validateQuery(reportRangeQuerySchema), asyncHandler(calendarController.snapshots));
reportRoutes.post('/snapshots', validateBody(snapshotBodySchema), asyncHandler(calendarController.saveSnapshot));