import express, { Request, Response } from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { config } from './config/AppConfig(SingletonDesignPattern)';
import { errorHandler } from './shared/errors/errorHandler';
import { openApiDocument } from './config/openapi';
import { authRoutes } from './modules/auth/routes/auth.routes';
import { userRoutes } from './modules/users/routes/user.routes';
import { trainingRoutes } from './modules/trainings/routes/training.routes';
import { eligibilityRoutes } from './modules/eligibility/routes/eligibility.routes';
import { resourceRoutes } from './modules/resources/routes/resource.routes';
import { reservationRoutes, checkInRoutes } from './modules/reservations/routes/reservation.routes';
import { approvalRoutes } from './modules/approvals/routes/approval.routes';
import { waitlistRoutes } from './modules/waitlist/routes/waitlist.routes';
import { calendarRoutes, reportRoutes } from './modules/calendar/routes/calendar.routes';
import { notificationRoutes } from './modules/notifications/routes/notification.routes';
import { checkInExtraRoutes } from './modules/checkin/routes/checkin.routes';

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ success: true, data: { status: 'ok', database: config.db.database } });
  });

  app.get('/api/openapi.json', (_req: Request, res: Response) => {
    res.json(openApiDocument);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/trainings', trainingRoutes);
  app.use('/api/eligibility', eligibilityRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/reservations', reservationRoutes);
  app.use('/api/checkins', checkInRoutes);
  app.use('/api/checkins', checkInExtraRoutes);
  app.use('/api/approvals', approvalRoutes);
  app.use('/api/waitlists', waitlistRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
  });

  app.use(errorHandler);
  return app;
}
