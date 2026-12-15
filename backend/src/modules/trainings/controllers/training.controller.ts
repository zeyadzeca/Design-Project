import { Request, Response } from 'express';
import { trainingService } from '../services/training.service';
import { success } from '../../../shared/utils/response';

export class TrainingController {
  list = async (req: Request, res: Response) => {
    success(res, await trainingService.list(req.query as never));
  };

  create = async (req: Request, res: Response) => {
    success(res, await trainingService.create(req.body), undefined, 201);
  };

  update = async (req: Request, res: Response) => {
    success(res, await trainingService.update(Number(req.params.id), req.body));
  };

  listUserTrainings = async (req: Request, res: Response) => {
    success(res, await trainingService.listUserTrainings(req.auth!.user.userId, req.auth!.user.roles, Number(req.params.userId)));
  };

  assignUserTraining = async (req: Request, res: Response) => {
    success(res, await trainingService.assignUserTraining(Number(req.params.userId), req.body, req.auth!.user.userId), undefined, 201);
  };
}

export const trainingController = new TrainingController();
