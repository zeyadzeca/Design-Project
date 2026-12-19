import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { AuthUser } from '../../../shared/interfaces/auth';
import { CalendarEventsQuery } from '../dto/calendar.dto';
import { InternalCalendarEvent } from '../adapters';

export class CalendarRepository {
  async reservationEvents(query: CalendarEventsQuery, user: AuthUser) {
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
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null, userId: userFilter }
    );
  }

  async importedEvents(query: CalendarEventsQuery, userId: number) {
    return database.query(
      `SELECT CalendarEventID, Provider, ExternalEventID, EventTitle, EventStart, EventEnd, Description, ResourceID
       FROM CalendarEvents
       WHERE ReservationID IS NULL
         AND UserID = @userId
         AND EventStart < @to
         AND EventEnd > @from
       ORDER BY EventStart`,
      { userId, from: query.from, to: query.to }
    );
  }

  async insertImportedEvents(userId: number, provider: string, events: InternalCalendarEvent[]) {
    return database.transaction(async (_request, createRequest) => {
      let inserted = 0;
      let duplicates = 0;
      for (const event of events) {
        const request = createRequest();
        request.input('userId', userId);
        request.input('provider', provider);
        request.input('externalId', event.externalId ?? null);
        request.input('title', event.title.slice(0, 255));
        request.input('start', event.start);
        request.input('end', event.end);
        request.input('description', event.description ? event.description.slice(0, 1000) : null);
        const result = await request.query(
          `IF NOT EXISTS (SELECT 1 FROM CalendarEvents WHERE UserID = @userId AND Provider = @provider AND ExternalEventID = @externalId)
           BEGIN
             INSERT INTO CalendarEvents (ReservationID, UserID, Provider, ExternalEventID, EventTitle, EventStart, EventEnd, Description, SyncStatus, LastSyncedAt)
             VALUES (NULL, @userId, @provider, @externalId, @title, @start, @end, @description, 'SYNCED', SYSUTCDATETIME());
             SELECT 1 AS Inserted;
           END
           ELSE SELECT 0 AS Inserted;`
        );
        if (result.recordset[0]?.Inserted === 1) inserted += 1; else duplicates += 1;
      }
      return { inserted, duplicates };
    });
  }

  async insertSyncLog(userId: number, provider: string, operation: 'IMPORT' | 'EXPORT', status: 'SUCCESS' | 'FAILED', details?: string) {
    await database.query(
      `INSERT INTO CalendarSyncLogs (UserID, Provider, Operation, Status, Details)
       VALUES (@userId, @provider, @operation, @status, @details)`,
      { userId, provider, operation, status, details: details ? details.slice(0, 2000) : null }
    );
  }

  async recentSyncLogs(userId: number, limit = 10) {
    return database.query(
      `SELECT TOP (@limit) CalendarSyncLogID, Provider, Operation, Status, Details, CreatedAt
       FROM CalendarSyncLogs WHERE UserID = @userId ORDER BY CreatedAt DESC`,
      { userId, limit }
    );
  }
}

export const calendarRepository = new CalendarRepository();