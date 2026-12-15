import { Router } from 'express';
import { trainingController } from '../controllers/training.controller';
import { assignTrainingSchema, listTrainingsQuerySchema, trainingSchema, updateTrainingSchema } from '../dto/training.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const trainingRoutes = Router();

trainingRoutes.use(authenticate);
trainingRoutes.get('/', requirePermission('trainings.view'), validateQuery(listTrainingsQuerySchema), asyncHandler(trainingController.list));
trainingRoutes.post('/', requirePermission('trainings.manage'), validateBody(trainingSchema), asyncHandler(trainingController.create));
trainingRoutes.put('/:id', requirePermission('trainings.manage'), validateBody(updateTrainingSchema), asyncHandler(trainingController.update));
trainingRoutes.get('/users/:userId', requirePermission('trainings.view'), asyncHandler(trainingController.listUserTrainings));
trainingRoutes.post('/users/:userId', requirePermission('trainings.manage'), validateBody(assignTrainingSchema), asyncHandler(trainingController.assignUserTraining));
