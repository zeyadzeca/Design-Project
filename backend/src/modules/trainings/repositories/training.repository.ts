import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { ListTrainingsQuery, TrainingInput, UpdateTrainingInput, AssignTrainingInput } from '../dto/training.dto';

export class TrainingRepository {
  async list(query: ListTrainingsQuery) {
    return database.query(
      `SELECT TrainingID, TrainingCode, TrainingName, Description, ValidityMonths, IsActive
       FROM Trainings
       WHERE (@includeInactive = 1 OR IsActive = 1)
         AND (@search IS NULL OR TrainingCode LIKE @search OR TrainingName LIKE @search)
       ORDER BY TrainingName`,
      {
        includeInactive: query.includeInactive ? 1 : 0,
        search: query.search ? `%${query.search}%` : null
      }
    );
  }

  async getById(trainingId: number) {
    const rows = await database.query(
      'SELECT TOP 1 * FROM Trainings WHERE TrainingID = @trainingId',
      { trainingId }
    );
    return rows[0] || null;
  }

  async create(input: TrainingInput) {
    const rows = await database.query<{ TrainingID: number }>(
      `INSERT INTO Trainings (TrainingCode, TrainingName, Description, ValidityMonths, IsActive)
       OUTPUT INSERTED.TrainingID
       VALUES (@trainingCode, @trainingName, @description, @validityMonths, @isActive)`,
      {
        trainingCode: input.trainingCode,
        trainingName: input.trainingName,
        description: input.description || null,
        validityMonths: input.validityMonths ?? null,
        isActive: input.isActive ?? true
      }
    );
    return rows[0].TrainingID;
  }

  async update(trainingId: number, input: UpdateTrainingInput) {
    await database.query(
      `UPDATE Trainings
       SET TrainingCode = COALESCE(@trainingCode, TrainingCode),
           TrainingName = COALESCE(@trainingName, TrainingName),
           Description = CASE WHEN @descriptionProvided = 1 THEN @description ELSE Description END,
           ValidityMonths = CASE WHEN @validityProvided = 1 THEN @validityMonths ELSE ValidityMonths END,
           IsActive = COALESCE(@isActive, IsActive)
       WHERE TrainingID = @trainingId`,
      {
        trainingId,
        trainingCode: input.trainingCode || null,
        trainingName: input.trainingName || null,
        descriptionProvided: input.description === undefined ? 0 : 1,
        description: input.description ?? null,
        validityProvided: input.validityMonths === undefined ? 0 : 1,
        validityMonths: input.validityMonths ?? null,
        isActive: input.isActive ?? null
      }
    );
  }

  async assignUserTraining(userId: number, input: AssignTrainingInput, verifiedBy?: number) {
    const rows = await database.query<{ UserTrainingID: number }>(
      `INSERT INTO UserTrainings (UserID, TrainingID, CompletedAt, ExpiresAt, VerifiedBy, Notes)
       OUTPUT INSERTED.UserTrainingID
       VALUES (@userId, @trainingId, @completedAt, @expiresAt, @verifiedBy, @notes)`,
      {
        userId,
        trainingId: input.trainingId,
        completedAt: input.completedAt || new Date(),
        expiresAt: input.expiresAt ?? null,
        verifiedBy: verifiedBy ?? null,
        notes: input.notes || null
      }
    );
    return rows[0].UserTrainingID;
  }

  async listUserTrainings(userId: number) {
    return database.query(
      `SELECT ut.UserTrainingID, ut.UserID, ut.TrainingID, t.TrainingCode, t.TrainingName, t.ValidityMonths,
              ut.CompletedAt, ut.ExpiresAt, ut.VerifiedBy, ut.Notes,
              CASE WHEN ut.ExpiresAt IS NULL OR ut.ExpiresAt > SYSUTCDATETIME() THEN 1 ELSE 0 END AS IsCurrent
       FROM UserTrainings ut
       JOIN Trainings t ON t.TrainingID = ut.TrainingID
       WHERE ut.UserID = @userId
       ORDER BY ut.CompletedAt DESC`,
      { userId }
    );
  }
}

export const trainingRepository = new TrainingRepository();
