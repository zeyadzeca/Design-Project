import { Router } from 'express';
import { userManagementController } from '../controllers/user-management.controller';
import { listUsersQuerySchema, updateUserSchema, userRolesSchema, userStatusSchema } from '../dto/user.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const userRoutes = Router();

userRoutes.use(authenticate);
userRoutes.get('/roles', requirePermission('users.view', 'users.manage'), asyncHandler(userManagementController.listRoles));
userRoutes.get('/', requirePermission('users.view'), validateQuery(listUsersQuerySchema), asyncHandler(userManagementController.list));
userRoutes.get('/:id', requirePermission('users.view'), asyncHandler(userManagementController.getById));
userRoutes.patch('/:id', requirePermission('users.manage'), validateBody(updateUserSchema), asyncHandler(userManagementController.update));
userRoutes.patch('/:id/status', requirePermission('users.manage'), validateBody(userStatusSchema), asyncHandler(userManagementController.setStatus));
userRoutes.patch('/:id/roles', requirePermission('users.manage'), validateBody(userRolesSchema), asyncHandler(userManagementController.setRoles));
