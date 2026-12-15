import { Request, Response } from 'express';
import { resourceService } from '../services/resource.service';
import { success } from '../../../shared/utils/response';

export class ResourceController {
  list = async (req: Request, res: Response) => {
    await resourceService.list(req.query as never, res);
  };

  tree = async (req: Request, res: Response) => {
    const includeInactive = req.query.includeInactive === 'true' || req.query.includeInactive === '1';
    success(res, await resourceService.getTree(includeInactive));
  };

  details = async (req: Request, res: Response) => {
    success(res, await resourceService.getDetails(Number(req.params.id)));
  };

  create = async (req: Request, res: Response) => {
    success(res, await resourceService.create(req.body, req.auth!.user.userId), undefined, 201);
  };

  update = async (req: Request, res: Response) => {
    success(res, await resourceService.update(Number(req.params.id), req.body));
  };

  setStatus = async (req: Request, res: Response) => {
    success(res, await resourceService.setStatus(Number(req.params.id), req.body));
  };

  listFeatures = async (req: Request, res: Response) => {
    success(res, await resourceService.listFeatures(Number(req.params.id)));
  };

  addFeature = async (req: Request, res: Response) => {
    success(res, await resourceService.addFeature(Number(req.params.id), req.body), undefined, 201);
  };

  deleteFeature = async (req: Request, res: Response) => {
    success(res, await resourceService.deleteFeature(Number(req.params.id), Number(req.params.featureId)));
  };

  getOperatingHours = async (req: Request, res: Response) => {
    success(res, await resourceService.getOperatingHours(Number(req.params.id)));
  };

  replaceOperatingHours = async (req: Request, res: Response) => {
    success(res, await resourceService.replaceOperatingHours(Number(req.params.id), req.body));
  };

  listMaintenance = async (req: Request, res: Response) => {
    const resourceId = req.params.id ? Number(req.params.id) : undefined;
    const upcomingOnly = req.query.upcomingOnly === 'true' || req.query.upcomingOnly === '1';
    success(res, await resourceService.listMaintenance(resourceId, upcomingOnly));
  };

  createMaintenance = async (req: Request, res: Response) => {
    success(res, await resourceService.createMaintenance(Number(req.params.id), req.body, req.auth!.user.userId), undefined, 201);
  };

  updateMaintenance = async (req: Request, res: Response) => {
    success(res, await resourceService.updateMaintenance(Number(req.params.id), req.body));
  };

  cancelMaintenance = async (req: Request, res: Response) => {
    success(res, await resourceService.cancelMaintenance(Number(req.params.id)));
  };
}

export const resourceController = new ResourceController();
