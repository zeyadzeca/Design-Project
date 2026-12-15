import { Request, Response } from 'express';
import { eligibilityService } from '../services/eligibility.service';
import { success } from '../../../shared/utils/response';

export class EligibilityController {
  check = async (req: Request, res: Response) => {
    const result = await eligibilityService.checkForRequest(
      req.body,
      req.auth!.user.userId,
      req.auth!.user.permissions
    );
    success(res, result);
  };

  listRules = async (req: Request, res: Response) => {
    const resourceId = req.params.resourceId ? Number(req.params.resourceId) : undefined;
    success(res, await eligibilityService.listRules(resourceId));
  };

  createRule = async (req: Request, res: Response) => {
    success(res, await eligibilityService.createRule(req.body), undefined, 201);
  };

  updateRule = async (req: Request, res: Response) => {
    success(res, await eligibilityService.updateRule(Number(req.params.id), req.body));
  };
}

export const eligibilityController = new EligibilityController();
