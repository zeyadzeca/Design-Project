import { badRequest, conflict, forbidden, notFound } from '../../../shared/errors/AppError';
import { trainingRepository } from '../repositories/training.repository';
import { AssignTrainingInput, ListTrainingsQuery, TrainingInput, UpdateTrainingInput } from '../dto/training.dto';

export class TrainingService {
  list(query: ListTrainingsQuery) {
    return trainingRepository.list(query);
  }

  async getById(trainingId: number) {
    const training = await trainingRepository.getById(trainingId);
    if (!training) throw notFound('Training not found');
    return training;
  }

  async create(input: TrainingInput) {
    try {
      const id = await trainingRepository.create(input);
      return this.getById(id);
    } catch (error) {
      if (String(error).includes('UQ__Training__435EB968D761139C') || String(error).includes('TrainingCode')) {
        throw conflict('Training code already exists');
      }
      throw error;
    }
  }

  async update(trainingId: number, input: UpdateTrainingInput) {
    await this.getById(trainingId);
    if (Object.keys(input).length === 0) throw badRequest('No training fields provided');
    await trainingRepository.update(trainingId, input);
    return this.getById(trainingId);
  }

  async listUserTrainings(requesterId: number, requesterRoles: string[], userId: number) {
    const isAdmin = requesterRoles.includes('ADMIN') || requesterRoles.includes('FACULTY') || requesterRoles.includes('STAFF');
    if (!isAdmin && requesterId !== userId) {
      throw forbidden('You can only view your own trainings');
    }
    return trainingRepository.listUserTrainings(userId);
  }

  async assignUserTraining(userId: number, input: AssignTrainingInput, verifiedBy: number) {
    const training = await this.getById(input.trainingId);
    if (!(training as { IsActive?: boolean }).IsActive) {
      throw badRequest('Cannot assign an inactive training');
    }
    const id = await trainingRepository.assignUserTraining(userId, input, verifiedBy);
    return { UserTrainingID: id };
  }
}

export const trainingService = new TrainingService();
