import { Router } from 'express';
import { reservationController } from '../controllers/reservation.controller';
import { availabilityQuerySchema, cancelReservationSchema, createReservationSchema, reservationQuerySchema, updateReservationSchema, checkInSchema } from '../dto/reservation.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const reservationRoutes = Router();
export const checkInRoutes = Router();

reservationRoutes.use(authenticate);
reservationRoutes.get('/availability', requirePermission('reservations.create', 'reservations.manage-own', 'reservations.manage-all'), validateQuery(availabilityQuerySchema), asyncHandler(reservationController.availability));
reservationRoutes.get('/availability/slots', requirePermission('reservations.create', 'reservations.manage-own', 'reservations.manage-all'), validateQuery(availabilityQuerySchema), asyncHandler(reservationController.busySlots));
reservationRoutes.post('/', requirePermission('reservations.create'), validateBody(createReservationSchema), asyncHandler(reservationController.create));
reservationRoutes.get('/my', requirePermission('reservations.manage-own'), validateQuery(reservationQuerySchema), asyncHandler(reservationController.my));
reservationRoutes.get('/', requirePermission('reservations.manage-all'), validateQuery(reservationQuerySchema), asyncHandler(reservationController.all));
reservationRoutes.patch('/:id', requirePermission('reservations.manage-own', 'reservations.manage-all'), validateBody(updateReservationSchema), asyncHandler(reservationController.update));
reservationRoutes.delete('/:id', requirePermission('reservations.manage-own', 'reservations.manage-all'), validateBody(cancelReservationSchema), asyncHandler(reservationController.cancel));
reservationRoutes.get('/:id/history', requirePermission('reservations.manage-own', 'reservations.manage-all'), asyncHandler(reservationController.history));
reservationRoutes.post('/:id/undo', requirePermission('reservations.manage-own', 'reservations.manage-all'), asyncHandler(reservationController.undo));
reservationRoutes.post('/:id/no-show', requirePermission('reservations.manage-own', 'reservations.manage-all'), asyncHandler(reservationController.noShow));
reservationRoutes.post('/:id/complete', requirePermission('reservations.manage-own', 'reservations.manage-all'), asyncHandler(reservationController.complete));

checkInRoutes.use(authenticate);
checkInRoutes.post('/', requirePermission('reservations.manage-own', 'checkins.manage'), validateBody(checkInSchema), asyncHandler(reservationController.checkIn));
