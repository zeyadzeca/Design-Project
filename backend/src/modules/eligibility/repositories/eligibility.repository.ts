import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { EligibilityRuleInput, UpdateEligibilityRuleInput } from '../dto/eligibility.dto';

export class EligibilityRepository {
  async getResource(resourceId: number) {
    const rows = await database.query(
      'SELECT TOP 1 * FROM Resources WHERE ResourceID = @resourceId',
      { resourceId }
    );
    return rows[0] || null;
  }

  async getUser(userId: number) {
    const rows = await database.query(
      'SELECT TOP 1 UserID, FirstName, LastName, Email, IsActive FROM Users WHERE UserID = @userId',
      { userId }
    );
    return rows[0] || null;
  }

  async getRulesForResource(resourceId: number) {
    return database.query(
      `WITH ResourceTree AS (
         SELECT ResourceID, ParentResourceID, ResourceType, ResourceCode, ResourceName
         FROM Resources
         WHERE ResourceID = @resourceId
         UNION ALL
         SELECT r.ResourceID, r.ParentResourceID, r.ResourceType, r.ResourceCode, r.ResourceName
         FROM Resources r
         INNER JOIN ResourceTree rt ON rt.ParentResourceID = r.ResourceID
       )
       SELECT er.*, t.TrainingCode, t.TrainingName, rt.ResourceCode AS RuleResourceCode, rt.ResourceName AS RuleResourceName
       FROM EligibilityRules er
       INNER JOIN ResourceTree rt ON rt.ResourceID = er.ResourceID
       LEFT JOIN Trainings t ON t.TrainingID = er.TrainingID
       WHERE er.IsActive = 1
       ORDER BY er.EligibilityRuleID`,
      { resourceId }
    );
  }

  async hasCurrentTraining(userId: number, trainingId: number): Promise<boolean> {
    const rows = await database.query<{ Count: number }>(
      `SELECT COUNT(*) AS Count
       FROM UserTrainings ut
       JOIN Trainings t ON t.TrainingID = ut.TrainingID
       WHERE ut.UserID = @userId
         AND ut.TrainingID = @trainingId
         AND t.IsActive = 1
         AND (ut.ExpiresAt IS NULL OR ut.ExpiresAt > SYSUTCDATETIME())`,
      { userId, trainingId }
    );
    return (rows[0]?.Count || 0) > 0;
  }

  async listRules(resourceId?: number) {
    return database.query(
      `SELECT er.*, r.ResourceCode, r.ResourceName, t.TrainingCode, t.TrainingName
       FROM EligibilityRules er
       JOIN Resources r ON r.ResourceID = er.ResourceID
       LEFT JOIN Trainings t ON t.TrainingID = er.TrainingID
       WHERE (@resourceId IS NULL OR er.ResourceID = @resourceId)
       ORDER BY r.ResourceName, er.RuleName`,
      { resourceId: resourceId ?? null }
    );
  }

  async createRule(input: EligibilityRuleInput) {
    const rows = await database.query<{ EligibilityRuleID: number }>(
      `INSERT INTO EligibilityRules
       (ResourceID, TrainingID, MaxBookingMinutes, MinimumNoticeMinutes, MaximumAdvanceDays, RequiresApproval, RuleName, Description, IsActive)
       OUTPUT INSERTED.EligibilityRuleID
       VALUES (@resourceId, @trainingId, @maxBookingMinutes, @minimumNoticeMinutes, @maximumAdvanceDays, @requiresApproval, @ruleName, @description, @isActive)`,
      {
        resourceId: input.resourceId,
        trainingId: input.trainingId ?? null,
        maxBookingMinutes: input.maxBookingMinutes ?? null,
        minimumNoticeMinutes: input.minimumNoticeMinutes ?? null,
        maximumAdvanceDays: input.maximumAdvanceDays ?? null,
        requiresApproval: input.requiresApproval ?? false,
        ruleName: input.ruleName,
        description: input.description || null,
        isActive: input.isActive ?? true
      }
    );
    return rows[0].EligibilityRuleID;
  }

  async updateRule(ruleId: number, input: UpdateEligibilityRuleInput) {
    await database.query(
      `UPDATE EligibilityRules
       SET ResourceID = COALESCE(@resourceId, ResourceID),
           TrainingID = CASE WHEN @trainingProvided = 1 THEN @trainingId ELSE TrainingID END,
           MaxBookingMinutes = CASE WHEN @maxProvided = 1 THEN @maxBookingMinutes ELSE MaxBookingMinutes END,
           MinimumNoticeMinutes = CASE WHEN @noticeProvided = 1 THEN @minimumNoticeMinutes ELSE MinimumNoticeMinutes END,
           MaximumAdvanceDays = CASE WHEN @advanceProvided = 1 THEN @maximumAdvanceDays ELSE MaximumAdvanceDays END,
           RequiresApproval = COALESCE(@requiresApproval, RequiresApproval),
           RuleName = COALESCE(@ruleName, RuleName),
           Description = CASE WHEN @descriptionProvided = 1 THEN @description ELSE Description END,
           IsActive = COALESCE(@isActive, IsActive),
           UpdatedAt = SYSUTCDATETIME()
       WHERE EligibilityRuleID = @ruleId`,
      {
        ruleId,
        resourceId: input.resourceId ?? null,
        trainingProvided: input.trainingId === undefined ? 0 : 1,
        trainingId: input.trainingId ?? null,
        maxProvided: input.maxBookingMinutes === undefined ? 0 : 1,
        maxBookingMinutes: input.maxBookingMinutes ?? null,
        noticeProvided: input.minimumNoticeMinutes === undefined ? 0 : 1,
        minimumNoticeMinutes: input.minimumNoticeMinutes ?? null,
        advanceProvided: input.maximumAdvanceDays === undefined ? 0 : 1,
        maximumAdvanceDays: input.maximumAdvanceDays ?? null,
        requiresApproval: input.requiresApproval ?? null,
        ruleName: input.ruleName || null,
        descriptionProvided: input.description === undefined ? 0 : 1,
        description: input.description ?? null,
        isActive: input.isActive ?? null
      }
    );
  }
}

export const eligibilityRepository = new EligibilityRepository();
