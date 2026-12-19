import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';

export class ApprovalRepository {
  async createRequest(reservationId: number): Promise<number> {
    const rows = await database.query<{ ApprovalRequestID: number }>(
      `INSERT INTO ApprovalRequests (ReservationID, Status, CurrentStepOrder)
       OUTPUT INSERTED.ApprovalRequestID
       VALUES (@reservationId, 'PENDING', 1)`,
      { reservationId }
    );
    return rows[0].ApprovalRequestID;
  }

  async createStep(approvalRequestId: number, stepOrder: number, requiredRoleId: number | null, assignedApproverId: number | null = null): Promise<number> {
    const rows = await database.query<{ ApprovalStepID: number }>(
      `INSERT INTO ApprovalSteps (ApprovalRequestID, StepOrder, RequiredRoleID, AssignedApproverID, Status)
       OUTPUT INSERTED.ApprovalStepID
       VALUES (@approvalRequestId, @stepOrder, @requiredRoleId, @assignedApproverId, 'PENDING')`,
      { approvalRequestId, stepOrder, requiredRoleId, assignedApproverId }
    );
    return rows[0].ApprovalStepID;
  }

  async getStep(stepId: number) {
    const rows = await database.query(
      `SELECT s.*, r.Status AS RequestStatus, r.ReservationID, r.CurrentStepOrder,
              res.UserID AS RequesterID, res.ReservationCode, res.ResourceID, res.StartDateTime, res.EndDateTime,
              res.Status AS ReservationStatus, ru.FirstName + ' ' + ru.LastName AS RequesterName,
              resr.ResourceName, rr.RoleName AS RequiredRoleName
       FROM ApprovalSteps s
       JOIN ApprovalRequests r ON r.ApprovalRequestID = s.ApprovalRequestID
       JOIN Reservations res ON res.ReservationID = r.ReservationID
       JOIN Users ru ON ru.UserID = res.UserID
       JOIN Resources resr ON resr.ResourceID = res.ResourceID
       LEFT JOIN Roles rr ON rr.RoleID = s.RequiredRoleID
       WHERE s.ApprovalStepID = @stepId`,
      { stepId }
    );
    return rows[0] || null;
  }

  async getSteps(approvalRequestId: number) {
    return database.query(
      `SELECT s.*, rr.RoleName AS RequiredRoleName, u.FirstName + ' ' + u.LastName AS AssignedApproverName
       FROM ApprovalSteps s
       LEFT JOIN Roles rr ON rr.RoleID = s.RequiredRoleID
       LEFT JOIN Users u ON u.UserID = s.AssignedApproverID
       WHERE s.ApprovalRequestID = @approvalRequestId
       ORDER BY s.StepOrder`,
      { approvalRequestId }
    );
  }

  async getActions(approvalStepId: number) {
    return database.query(
      `SELECT a.*, u.FirstName + ' ' + u.LastName AS ActionByName
       FROM ApprovalActions a
       LEFT JOIN Users u ON u.UserID = a.ActionBy
       WHERE a.ApprovalStepID = @approvalStepId
       ORDER BY a.ActionAt DESC`,
      { approvalStepId }
    );
  }

    async pendingForUser(userId: number, roleIds: number[]) {
    const roleList = roleIds.length ? roleIds.join(',') : '0';
    return database.query(
      `SELECT v.*, r.RoleName AS RequiredRoleName, ar.SubmittedAt
       FROM vwPendingApprovals v
       JOIN ApprovalRequests ar ON ar.ApprovalRequestID = v.ApprovalRequestID
       LEFT JOIN Roles r ON r.RoleID = v.RequiredRoleID
       WHERE v.StepStatus = 'PENDING'
         AND v.StepOrder = ar.CurrentStepOrder
         AND v.UserID <> @userId
         AND (v.AssignedApproverID IS NULL OR v.AssignedApproverID = @userId)
         AND (v.RequiredRoleID IS NULL OR v.RequiredRoleID IN (${roleList}))
       ORDER BY v.StartDateTime`,
      { userId }
    );
  }

  async historyForUser(userId: number, seeAll: boolean, offset: number, pageSize: number) {
    const where = '(@seeAll = 1 OR a.ActionBy = @userId)';
    const rows = await database.query(
      `SELECT a.ApprovalActionID, a.ActionType, a.Comments, a.ActionAt, a.ActionBy,
              ab.FirstName + ' ' + ab.LastName AS ActionByName,
              s.ApprovalStepID, s.StepOrder, rr.RoleName AS RequiredRoleName,
              ar.ApprovalRequestID, ar.Status AS RequestStatus,
              res.ReservationID, res.ReservationCode, res.Status AS ReservationStatus,
              res.StartDateTime, res.EndDateTime,
              ru.FirstName + ' ' + ru.LastName AS RequesterName, rs.ResourceName
       FROM ApprovalActions a
       JOIN ApprovalSteps s ON s.ApprovalStepID = a.ApprovalStepID
       JOIN ApprovalRequests ar ON ar.ApprovalRequestID = s.ApprovalRequestID
       JOIN Reservations res ON res.ReservationID = ar.ReservationID
       JOIN Users ru ON ru.UserID = res.UserID
       JOIN Users ab ON ab.UserID = a.ActionBy
       JOIN Resources rs ON rs.ResourceID = res.ResourceID
       LEFT JOIN Roles rr ON rr.RoleID = s.RequiredRoleID
       WHERE ${where}
       ORDER BY a.ActionAt DESC
       OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
      { userId, seeAll: seeAll ? 1 : 0, offset, pageSize }
    );
    const totals = await database.query<{ Total: number }>(
      `SELECT COUNT(*) AS Total FROM ApprovalActions a WHERE ${where}`,
      { userId, seeAll: seeAll ? 1 : 0 }
    );
    return { rows, total: totals[0]?.Total || 0 };
  }

  async getActionsByRequest(approvalRequestId: number) {
    return database.query(
      `SELECT a.*, u.FirstName + ' ' + u.LastName AS ActionByName
       FROM ApprovalActions a
       JOIN ApprovalSteps s ON s.ApprovalStepID = a.ApprovalStepID
       LEFT JOIN Users u ON u.UserID = a.ActionBy
       WHERE s.ApprovalRequestID = @approvalRequestId
       ORDER BY a.ActionAt`,
      { approvalRequestId }
    );
  }

  async addAction(stepId: number, actionBy: number, actionType: 'APPROVE' | 'REJECT' | 'REASSIGN' | 'COMMENT', comments: string | null) {
    await database.query(
      `INSERT INTO ApprovalActions (ApprovalStepID, ActionBy, ActionType, Comments)
       VALUES (@stepId, @actionBy, @actionType, @comments)`,
      { stepId, actionBy, actionType, comments }
    );
  }

  async cancelRequest(requestId: number) {
    await database.query(
      "UPDATE ApprovalSteps SET Status = 'SKIPPED', DecisionAt = SYSUTCDATETIME() WHERE ApprovalRequestID = @requestId AND Status = 'PENDING'",
      { requestId }
    );
    await database.query(
      "UPDATE ApprovalRequests SET Status = 'CANCELLED', CompletedAt = SYSUTCDATETIME() WHERE ApprovalRequestID = @requestId AND Status = 'PENDING'",
      { requestId }
    );
  }

  async getCurrentPendingStep(approvalRequestId: number) {
    const rows = await database.query(
      "SELECT TOP 1 * FROM ApprovalSteps WHERE ApprovalRequestID = @approvalRequestId AND Status = 'PENDING' ORDER BY StepOrder",
      { approvalRequestId }
    );
    return rows[0] || null;
  }


  async decideStep(stepId: number, status: 'APPROVED' | 'REJECTED', comments: string | null, decidedBy: number) {
    await database.query(
      `UPDATE ApprovalSteps
       SET Status = @status, DecisionAt = SYSUTCDATETIME(), Comments = @comments
       WHERE ApprovalStepID = @stepId AND Status = 'PENDING'`,
      { stepId, status, comments }
    );
    await database.query(
      `INSERT INTO ApprovalActions (ApprovalStepID, ActionBy, ActionType, Comments)
       VALUES (@stepId, @decidedBy, @actionType, @comments)`,
      { stepId, decidedBy, actionType: status === 'APPROVED' ? 'APPROVE' : 'REJECT', comments }
    );
  }

  async getNextPendingStep(approvalRequestId: number, afterOrder: number) {
    const rows = await database.query(
      `SELECT TOP 1 * FROM ApprovalSteps
       WHERE ApprovalRequestID = @approvalRequestId AND StepOrder > @afterOrder AND Status = 'PENDING'
       ORDER BY StepOrder`,
      { approvalRequestId, afterOrder }
    );
    return rows[0] || null;
  }

  async hasPendingSteps(approvalRequestId: number): Promise<boolean> {
    const rows = await database.query<{ Count: number }>(
      "SELECT COUNT(*) AS Count FROM ApprovalSteps WHERE ApprovalRequestID = @approvalRequestId AND Status = 'PENDING'",
      { approvalRequestId }
    );
    return (rows[0]?.Count || 0) > 0;
  }

  async updateRequest(requestId: number, status: string, currentStepOrder?: number) {
    await database.query(
      `UPDATE ApprovalRequests
       SET Status = @status,
           CurrentStepOrder = COALESCE(@currentStepOrder, CurrentStepOrder),
           CompletedAt = CASE WHEN @status IN ('APPROVED', 'REJECTED') THEN SYSUTCDATETIME() ELSE CompletedAt END
       WHERE ApprovalRequestID = @requestId`,
      { requestId, status, currentStepOrder: currentStepOrder ?? null }
    );
  }

  async getRequestByReservation(reservationId: number) {
    const rows = await database.query(
      'SELECT TOP 1 * FROM ApprovalRequests WHERE ReservationID = @reservationId ORDER BY SubmittedAt DESC',
      { reservationId }
    );
    return rows[0] || null;
  }

  async getRequest(requestId: number) {
    const rows = await database.query('SELECT TOP 1 * FROM ApprovalRequests WHERE ApprovalRequestID = @requestId', { requestId });
    return rows[0] || null;
  }

  async getRoleIdsByNames(roleNames: string[]): Promise<number[]> {
    if (!roleNames.length) return [];
    const placeholders = roleNames.map((_, index) => `@role${index}`).join(', ');
    const params: Record<string, string> = {};
    roleNames.forEach((role, index) => { params[`role${index}`] = role; });
    const rows = await database.query<{ RoleID: number }>(
      `SELECT RoleID FROM Roles WHERE RoleName IN (${placeholders})`,
      params
    );
    return rows.map((row) => row.RoleID);
  }

  async getRoleIdByName(roleName: string): Promise<number | null> {
    const rows = await database.query<{ RoleID: number }>(
      'SELECT TOP 1 RoleID FROM Roles WHERE RoleName = @roleName',
      { roleName }
    );
    return rows[0]?.RoleID ?? null;
  }

  async getUserRoles(userId: number): Promise<string[]> {
    const rows = await database.query<{ RoleName: string }>(
      `SELECT DISTINCT r.RoleName
       FROM UserRoles ur
       JOIN Roles r ON r.RoleID = ur.RoleID
       WHERE ur.UserID = @userId`,
      { userId }
    );
    return rows.map((row) => row.RoleName);
  }
}

export const approvalRepository = new ApprovalRepository();
