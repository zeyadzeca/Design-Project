import { Router } from 'express';
import { resourceController } from '../controllers/resource.controller';
import {
  featureSchema,
  maintenanceSchema,
  operatingHoursSchema,
  resourceQuerySchema,
  resourceSchema,
  resourceStatusSchema,
  updateMaintenanceSchema,
  updateResourceSchema
} from '../dto/resource.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const resourceRoutes = Router();

resourceRoutes.use(authenticate);
resourceRoutes.get('/tree', requirePermission('resources.view'), asyncHandler(resourceController.tree));
resourceRoutes.get('/', requirePermission('resources.view'), validateQuery(resourceQuerySchema), asyncHandler(resourceController.list));
resourceRoutes.get('/:id', requirePermission('resources.view'), asyncHandler(resourceController.details));
resourceRoutes.post('/', requirePermission('resources.create'), validateBody(resourceSchema), asyncHandler(resourceController.create));
resourceRoutes.put('/:id', requirePermission('resources.update'), validateBody(updateResourceSchema), asyncHandler(resourceController.update));
resourceRoutes.patch('/:id/status', requirePermission('resources.deactivate'), validateBody(resourceStatusSchema), asyncHandler(resourceController.setStatus));
resourceRoutes.get('/:id/features', requirePermission('resources.view'), asyncHandler(resourceController.listFeatures));
resourceRoutes.post('/:id/features', requirePermission('resources.update'), validateBody(featureSchema), asyncHandler(resourceController.addFeature));
resourceRoutes.delete('/:id/features/:featureId', requirePermission('resources.update'), asyncHandler(resourceController.deleteFeature));
resourceRoutes.get('/:id/operating-hours', requirePermission('resources.view'), asyncHandler(resourceController.getOperatingHours));
resourceRoutes.put('/:id/operating-hours', requirePermission('resources.manage-hours'), validateBody(operatingHoursSchema), asyncHandler(resourceController.replaceOperatingHours));
resourceRoutes.get('/:id/maintenance', requirePermission('resources.view'), asyncHandler(resourceController.listMaintenance));
resourceRoutes.post('/:id/maintenance', requirePermission('resources.manage-maintenance'), validateBody(maintenanceSchema), asyncHandler(resourceController.createMaintenance));
resourceRoutes.put('/maintenance/:id', requirePermission('resources.manage-maintenance'), validateBody(updateMaintenanceSchema), asyncHandler(resourceController.updateMaintenance));
resourceRoutes.patch('/maintenance/:id/cancel', requirePermission('resources.manage-maintenance'), asyncHandler(resourceController.cancelMaintenance));
