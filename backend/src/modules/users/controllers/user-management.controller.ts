import { Request, Response } from 'express';
import { userManagementService } from '../services/user-management.service';
import { success } from '../../../shared/utils/response';

export class UserManagementController {
  list = async (req: Request, res: Response) => {
    await userManagementService.list(req.query as never, res);
  };

  getById = async (req: Request, res: Response) => {
    success(res, await userManagementService.getById(Number(req.params.id)));
  };

  update = async (req: Request, res: Response) => {
    success(res, await userManagementService.update(Number(req.params.id), req.body));
  };

  setStatus = async (req: Request, res: Response) => {
    success(res, await userManagementService.setStatus(Number(req.params.id), req.body));
  };

  setRoles = async (req: Request, res: Response) => {
    success(res, await userManagementService.setRoles(Number(req.params.id), req.body, req.auth!.user.userId));
  };

  listRoles = async (_req: Request, res: Response) => {
    success(res, await userManagementService.listRoles());
  };
}

export const userManagementController = new UserManagementController();
