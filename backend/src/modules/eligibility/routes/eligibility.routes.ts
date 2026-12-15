import { Router } from 'express';
import { eligibilityController } from '../controllers/eligibility.controller';
import { eligibilityCheckSchema, eligibilityRuleSchema, updateEligibilityRuleSchema } from '../dto/eligibility.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const eligibilityRoutes = Router();

eligibilityRoutes.use(authenticate);
eligibilityRoutes.post('/check', validateBody(eligibilityCheckSchema), asyncHandler(eligibilityController.check));
eligibilityRoutes.get('/rules', requirePermission('eligibility.manage', 'resources.view'), asyncHandler(eligibilityController.listRules));
eligibilityRoutes.get('/resources/:resourceId/rules', requirePermission('eligibility.manage', 'resources.view'), asyncHandler(eligibilityController.listRules));
eligibilityRoutes.post('/rules', requirePermission('eligibility.manage'), validateBody(eligibilityRuleSchema), asyncHandler(eligibilityController.createRule));
eligibilityRoutes.put('/rules/:id', requirePermission('eligibility.manage'), validateBody(updateEligibilityRuleSchema), asyncHandler(eligibilityController.updateRule));
