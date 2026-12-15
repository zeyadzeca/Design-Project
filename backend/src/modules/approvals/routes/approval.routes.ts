import { Router } from 'express';
import { approvalController } from '../controllers/approval.controller';
import { approvalDecisionSchema, pendingApprovalsQuerySchema } from '../dto/approval.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { requirePermission } from '../../../shared/middleware/rbac.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const approvalRoutes = Router();

approvalRoutes.use(authenticate);
approvalRoutes.get('/pending', requirePermission('approvals.view'), validateQuery(pendingApprovalsQuerySchema), asyncHandler(approvalController.pending));
approvalRoutes.get('/:id', requirePermission('approvals.view'), asyncHandler(approvalController.detail));
approvalRoutes.patch('/:id/decision', requirePermission('approvals.decide'), validateBody(approvalDecisionSchema), asyncHandler(approvalController.decide));
