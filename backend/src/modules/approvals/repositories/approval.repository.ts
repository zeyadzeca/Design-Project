import { database } from '../../../database/db';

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
      `SELECT v.*, r.RoleName AS RequiredRoleName
       FROM vwPendingApprovals v
       LEFT JOIN Roles r ON r.RoleID = v.RequiredRoleID
       WHERE v.StepStatus = 'PENDING'
         AND (v.AssignedApproverID IS NULL OR v.AssignedApproverID = @userId)
         AND (v.RequiredRoleID IS NULL OR v.RequiredRoleID IN (${roleList}))
       ORDER BY v.StartDateTime`,
      { userId }
    );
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
