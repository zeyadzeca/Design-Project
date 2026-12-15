import { database } from '../../../database/db';
import { CalendarEventsQuery, UtilizationQuery } from '../dto/calendar.dto';
import { AuthUser } from '../../../shared/interfaces/auth';

export class CalendarRepository {
  async events(query: CalendarEventsQuery, user: AuthUser) {
    const canViewAll = user.roles.includes('ADMIN') || user.permissions.includes('reservations.manage-all');
    const userFilter = canViewAll ? query.userId ?? null : user.userId;
    return database.query(
      `SELECT rs.ReservationID, rs.ReservationCode, rs.Status, rs.StartDateTime, rs.EndDateTime,
              rs.Purpose, rs.AttendeeCount, rs.UserID, rs.ResourceID,
              u.FirstName + ' ' + u.LastName AS UserName, r.ResourceName, r.ResourceType
       FROM Reservations rs
       JOIN Users u ON u.UserID = rs.UserID
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE rs.StartDateTime < @to
         AND rs.EndDateTime > @from
         AND rs.Status NOT IN ('CANCELLED', 'REJECTED')
         AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)
         AND (@userId IS NULL OR rs.UserID = @userId)
       ORDER BY rs.StartDateTime`,
      {
        from: query.from,
        to: query.to,
        resourceId: query.resourceId ?? null,
        userId: userFilter
      }
    );
  }

  async utilization(query: UtilizationQuery) {
    return database.query(
      `SELECT r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType,
              COUNT(CASE WHEN rs.Status IN ('APPROVED', 'COMPLETED') THEN 1 END) AS BookedReservations,
              ISNULL(SUM(CASE WHEN rs.Status IN ('APPROVED', 'COMPLETED') THEN DATEDIFF(MINUTE, rs.StartDateTime, rs.EndDateTime) END), 0) AS BookedMinutes,
              SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) AS CancellationCount,
              SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) AS NoShowCount
       FROM Resources r
       LEFT JOIN Reservations rs ON rs.ResourceID = r.ResourceID
         AND rs.StartDateTime < @to
         AND rs.EndDateTime > @from
       WHERE r.IsActive = 1
         AND (@resourceId IS NULL OR r.ResourceID = @resourceId)
       GROUP BY r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType
       ORDER BY BookedMinutes DESC, r.ResourceName`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async insertSyncLog(userId: number, provider: string, operation: string, status: string, details?: string) {
    await database.query(
      `INSERT INTO CalendarSyncLogs (UserID, Provider, Operation, Status, Details)
       VALUES (@userId, @provider, @operation, @status, @details)`,
      { userId, provider, operation, status, details: details || null }
    );
  }
}

export const calendarRepository = new CalendarRepository();
