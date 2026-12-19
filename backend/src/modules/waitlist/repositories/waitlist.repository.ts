import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { JoinWaitlistInput } from '../dto/waitlist.dto';

export class WaitlistRepository {
  async findWaitlist(input: JoinWaitlistInput) {
    const rows = await database.query(
      `SELECT TOP 1 * FROM Waitlists
       WHERE ResourceID = @resourceId
         AND DesiredStartDateTime = @startDateTime
         AND DesiredEndDateTime = @endDateTime
         AND Status = 'OPEN'
       ORDER BY CreatedAt DESC`,
      { resourceId: input.resourceId, startDateTime: input.startDateTime, endDateTime: input.endDateTime }
    );
    return rows[0] || null;
  }

  async createWaitlist(input: JoinWaitlistInput): Promise<number> {
    const rows = await database.query<{ WaitlistID: number }>(
      `INSERT INTO Waitlists (ResourceID, DesiredStartDateTime, DesiredEndDateTime, Status)
       OUTPUT INSERTED.WaitlistID
       VALUES (@resourceId, @startDateTime, @endDateTime, 'OPEN')`,
      { resourceId: input.resourceId, startDateTime: input.startDateTime, endDateTime: input.endDateTime }
    );
    return rows[0].WaitlistID;
  }

  async maxQueuePosition(waitlistId: number): Promise<number> {
    const rows = await database.query<{ MaxPosition: number | null }>(
      'SELECT MAX(QueuePosition) AS MaxPosition FROM WaitlistEntries WHERE WaitlistID = @waitlistId',
      { waitlistId }
    );
    return rows[0]?.MaxPosition || 0;
  }

  async createEntry(waitlistId: number, userId: number, queuePosition: number): Promise<number> {
    const rows = await database.query<{ WaitlistEntryID: number }>(
      `INSERT INTO WaitlistEntries (WaitlistID, UserID, QueuePosition, Status)
       OUTPUT INSERTED.WaitlistEntryID
       VALUES (@waitlistId, @userId, @queuePosition, 'WAITING')`,
      { waitlistId, userId, queuePosition }
    );
    return rows[0].WaitlistEntryID;
  }

  async getEntry(entryId: number) {
    const rows = await database.query(
      `SELECT e.*, w.ResourceID, w.DesiredStartDateTime, w.DesiredEndDateTime, w.Status AS WaitlistStatus,
              r.ResourceName, u.FirstName + ' ' + u.LastName AS UserName, u.Email
       FROM WaitlistEntries e
       JOIN Waitlists w ON w.WaitlistID = e.WaitlistID
       JOIN Resources r ON r.ResourceID = w.ResourceID
       JOIN Users u ON u.UserID = e.UserID
       WHERE e.WaitlistEntryID = @entryId`,
      { entryId }
    );
    return rows[0] || null;
  }

  async listForUser(userId: number, status?: string) {
    return database.query(
      `SELECT e.*, w.ResourceID, w.DesiredStartDateTime, w.DesiredEndDateTime, w.Status AS WaitlistStatus,
              r.ResourceName, r.ResourceCode, u.FirstName + ' ' + u.LastName AS UserName
       FROM WaitlistEntries e
       JOIN Waitlists w ON w.WaitlistID = e.WaitlistID
       JOIN Resources r ON r.ResourceID = w.ResourceID
       JOIN Users u ON u.UserID = e.UserID
       WHERE e.UserID = @userId
         AND (@status IS NULL OR e.Status = @status)
       ORDER BY e.JoinedAt DESC`,
      { userId, status: status || null }
    );
  }

  async getWaitlist(waitlistId: number) {
    const rows = await database.query(
      `SELECT w.*, r.ResourceName, r.ResourceCode
       FROM Waitlists w
       JOIN Resources r ON r.ResourceID = w.ResourceID
       WHERE w.WaitlistID = @waitlistId`,
      { waitlistId }
    );
    return rows[0] || null;
  }

  async listEntries(waitlistId: number) {
    return database.query(
      `SELECT e.*, u.FirstName + ' ' + u.LastName AS UserName, u.Email
       FROM WaitlistEntries e
       JOIN Users u ON u.UserID = e.UserID
       WHERE e.WaitlistID = @waitlistId
       ORDER BY e.QueuePosition`,
      { waitlistId }
    );
  }

  async firstWaiting(waitlistId: number) {
    const rows = await database.query(
      `SELECT TOP 1 * FROM WaitlistEntries
       WHERE WaitlistID = @waitlistId AND Status = 'WAITING'
       ORDER BY QueuePosition`,
      { waitlistId }
    );
    return rows[0] || null;
  }

  async markOffered(entryId: number, expiresAt: Date) {
    await database.query(
      `UPDATE WaitlistEntries
       SET Status = 'OFFERED', OfferedAt = SYSUTCDATETIME(), OfferExpiresAt = @expiresAt, RespondedAt = NULL
       WHERE WaitlistEntryID = @entryId AND Status = 'WAITING'`,
      { entryId, expiresAt }
    );
  }

  async respond(entryId: number, status: 'ACCEPTED' | 'DECLINED' | 'EXPIRED', reservationId?: number | null) {
    await database.query(
      `UPDATE WaitlistEntries
       SET Status = @status, RespondedAt = SYSUTCDATETIME(), ReservationID = COALESCE(@reservationId, ReservationID)
       WHERE WaitlistEntryID = @entryId`,
      { entryId, status, reservationId: reservationId ?? null }
    );
  }

  async cancelEntry(entryId: number) {
    await database.query(
      `UPDATE WaitlistEntries
       SET Status = 'CANCELLED', RespondedAt = SYSUTCDATETIME()
       WHERE WaitlistEntryID = @entryId AND Status IN ('WAITING', 'OFFERED')`,
      { entryId }
    );
  }

  async expireOffers() {
    return database.query<{ WaitlistEntryID: number; WaitlistID: number; UserID: number }>(
      `UPDATE WaitlistEntries
       SET Status = 'EXPIRED', RespondedAt = SYSUTCDATETIME()
       OUTPUT INSERTED.WaitlistEntryID, INSERTED.WaitlistID, INSERTED.UserID
       WHERE Status = 'OFFERED' AND OfferExpiresAt < SYSUTCDATETIME()`
    );
  }

  async findMatchingOpenWaitlists(resourceId: number, startDateTime: Date, endDateTime: Date) {
    return database.query(
      `SELECT * FROM Waitlists
       WHERE ResourceID = @resourceId
         AND DesiredStartDateTime = @startDateTime
         AND DesiredEndDateTime = @endDateTime
         AND Status = 'OPEN'`,
      { resourceId, startDateTime, endDateTime }
    );
  }
}

export const waitlistRepository = new WaitlistRepository();
