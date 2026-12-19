import { randomBytes } from 'crypto';
import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { CreateReservationInput, ReservationQuery, UpdateReservationInput } from '../dto/reservation.dto';
import { ReservationRecord, ReservationSummary } from '../entities/reservation.entity';
import { conflict } from '../../../shared/errors/AppError';

export class ReservationRepository {
  async getById(reservationId: number): Promise<ReservationRecord | null> {
    const rows = await database.query<ReservationRecord>(
      'SELECT TOP 1 * FROM Reservations WHERE ReservationID = @reservationId',
      { reservationId }
    );
    return rows[0] || null;
  }

  async getByIdempotencyKey(key: string): Promise<ReservationRecord | null> {
    const rows = await database.query<ReservationRecord>(
      'SELECT TOP 1 * FROM Reservations WHERE IdempotencyKey = @key',
      { key }
    );
    return rows[0] || null;
  }

  async getByCode(reservationCode: string): Promise<ReservationRecord | null> {
    const rows = await database.query<ReservationRecord>(
      'SELECT TOP 1 * FROM Reservations WHERE ReservationCode = @reservationCode',
      { reservationCode }
    );
    return rows[0] || null;
  }

  async listMine(userId: number, query: ReservationQuery) {
    const offset = (query.page - 1) * query.pageSize;
    const where = `rs.UserID = @userId
      AND (@status IS NULL OR rs.Status = @status)
      AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)
      AND (@from IS NULL OR rs.EndDateTime >= @from)
      AND (@to IS NULL OR rs.StartDateTime <= @to)`;
    const params = {
      userId,
      status: query.status || null,
      resourceId: query.resourceId ?? null,
      from: query.from || null,
      to: query.to || null,
      offset,
      pageSize: query.pageSize
    };

    const rows = await database.query<ReservationSummary>(
      `SELECT rs.*, u.FirstName + ' ' + u.LastName AS UserName, u.Email, r.ResourceName, r.ResourceType
       FROM Reservations rs
       JOIN Users u ON u.UserID = rs.UserID
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE ${where}
       ORDER BY rs.StartDateTime DESC
       OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
      params
    );
    const totalRows = await database.query<{ Total: number }>(
      `SELECT COUNT(*) AS Total FROM Reservations rs WHERE ${where}`,
      params
    );
    return { rows, total: totalRows[0]?.Total || 0 };
  }

  async listAll(query: ReservationQuery) {
    const offset = (query.page - 1) * query.pageSize;
    const where = `(@status IS NULL OR rs.Status = @status)
      AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)
      AND (@from IS NULL OR rs.EndDateTime >= @from)
      AND (@to IS NULL OR rs.StartDateTime <= @to)`;
    const params = {
      status: query.status || null,
      resourceId: query.resourceId ?? null,
      from: query.from || null,
      to: query.to || null,
      offset,
      pageSize: query.pageSize
    };
    const rows = await database.query<ReservationSummary>(
      `SELECT rs.*, u.FirstName + ' ' + u.LastName AS UserName, u.Email, r.ResourceName, r.ResourceType
       FROM Reservations rs
       JOIN Users u ON u.UserID = rs.UserID
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE ${where}
       ORDER BY rs.StartDateTime DESC
       OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
      params
    );
    const totalRows = await database.query<{ Total: number }>(
      `SELECT COUNT(*) AS Total FROM Reservations rs WHERE ${where}`,
      params
    );
    return { rows, total: totalRows[0]?.Total || 0 };
  }

  async getConflicts(resourceId: number, startDateTime: Date, endDateTime: Date, excludeReservationId?: number) {
    return database.query<ReservationRecord>(
      `SELECT * FROM Reservations
       WHERE ResourceID = @resourceId
         AND Status NOT IN ('CANCELLED', 'REJECTED', 'NO_SHOW')
         AND StartDateTime < @endDateTime
         AND EndDateTime > @startDateTime
         AND (@excludeId IS NULL OR ReservationID <> @excludeId)
       ORDER BY StartDateTime`,
      { resourceId, startDateTime, endDateTime, excludeId: excludeReservationId ?? null }
    );
  }

  async create(input: CreateReservationInput & { userId: number; status: string }, createdBy?: number): Promise<number> {
    return database.transaction(async (request) => {
      request.input('resourceId', input.resourceId);
      request.input('startDateTime', input.startDateTime);
      request.input('endDateTime', input.endDateTime);
      request.input('excludeId', null);

      const conflicts = await request.query(
        `SELECT ReservationID FROM Reservations WITH (UPDLOCK, HOLDLOCK)
         WHERE ResourceID = @resourceId
           AND Status NOT IN ('CANCELLED', 'REJECTED', 'NO_SHOW')
           AND StartDateTime < @endDateTime
           AND EndDateTime > @startDateTime`
      );
      if (conflicts.recordset.length > 0) {
        throw conflict('The requested time slot conflicts with an existing reservation');
      }

      const reservationCode = `RSV-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
      request.input('userId', input.userId);
      request.input('reservationCode', reservationCode);
      request.input('purpose', input.purpose || null);
      request.input('attendeeCount', input.attendeeCount);
      request.input('status', input.status);
      request.input('idempotencyKey', input.idempotencyKey || null);

      const inserted = await request.query<{ ReservationID: number }>(
        `INSERT INTO Reservations
         (ReservationCode, UserID, ResourceID, StartDateTime, EndDateTime, Purpose, AttendeeCount, Status, IdempotencyKey)
         OUTPUT INSERTED.ReservationID
         VALUES (@reservationCode, @userId, @resourceId, @startDateTime, @endDateTime, @purpose, @attendeeCount, @status, @idempotencyKey)`
      );
      const reservationId = inserted.recordset[0].ReservationID;

      request.input('reservationId', reservationId);
      request.input('newStatus', input.status);
      request.input('changedBy', createdBy ?? input.userId);
      await request.query(
        `INSERT INTO ReservationHistory (ReservationID, ChangedBy, OldStatus, NewStatus, ChangeReason)
         VALUES (@reservationId, @changedBy, NULL, @newStatus, 'Reservation created')`
      );
      return reservationId;
    });
  }

  async update(reservationId: number, input: UpdateReservationInput, changedBy: number): Promise<void> {
    await database.transaction(async (request) => {
      request.input('reservationId', reservationId);
      const current = await request.query<ReservationRecord>('SELECT * FROM Reservations WITH (UPDLOCK, HOLDLOCK) WHERE ReservationID = @reservationId');
      const existing = current.recordset[0];
      if (!existing) throw conflict('Reservation not found');

      const start = input.startDateTime ?? existing.StartDateTime;
      const end = input.endDateTime ?? existing.EndDateTime;
      request.input('resourceId', existing.ResourceID);
      request.input('startDateTime', start);
      request.input('endDateTime', end);
      request.input('excludeId', reservationId);
      const conflicts = await request.query(
        `SELECT ReservationID FROM Reservations WITH (UPDLOCK, HOLDLOCK)
         WHERE ResourceID = @resourceId
           AND Status NOT IN ('CANCELLED', 'REJECTED', 'NO_SHOW')
           AND StartDateTime < @endDateTime
           AND EndDateTime > @startDateTime
           AND ReservationID <> @excludeId`
      );
      if (conflicts.recordset.length > 0) {
        throw conflict('The requested time slot conflicts with an existing reservation');
      }

      request.input('purpose', input.purpose === undefined ? existing.Purpose : input.purpose);
      request.input('attendeeCount', input.attendeeCount ?? existing.AttendeeCount);
      request.input('oldStatus', existing.Status);
      request.input('changedBy', changedBy);
      await request.query(
        `UPDATE Reservations
         SET StartDateTime = @startDateTime,
             EndDateTime = @endDateTime,
             Purpose = @purpose,
             AttendeeCount = @attendeeCount,
             UpdatedAt = SYSUTCDATETIME()
         WHERE ReservationID = @reservationId`
      );
      await request.query(
        `INSERT INTO ReservationHistory (ReservationID, ChangedBy, OldStatus, NewStatus, ChangeReason)
         VALUES (@reservationId, @changedBy, @oldStatus, @oldStatus, 'Reservation updated')`
      );
    });
  }

  async setStatus(reservationId: number, status: string, changedBy: number, reason?: string | null): Promise<void> {
    await database.transaction(async (request) => {
      request.input('reservationId', reservationId);
      const current = await request.query<ReservationRecord>('SELECT * FROM Reservations WITH (UPDLOCK, HOLDLOCK) WHERE ReservationID = @reservationId');
      const existing = current.recordset[0];
      if (!existing) throw conflict('Reservation not found');
      request.input('oldStatus', existing.Status);
      request.input('newStatus', status);
      request.input('changedBy', changedBy);
      request.input('reason', reason || null);
      await request.query(
        `UPDATE Reservations
         SET Status = @newStatus,
             UpdatedAt = SYSUTCDATETIME(),
             CancelledAt = CASE WHEN @newStatus = 'CANCELLED' THEN SYSUTCDATETIME() ELSE CancelledAt END,
             CancellationReason = CASE WHEN @newStatus = 'CANCELLED' THEN @reason ELSE CancellationReason END
         WHERE ReservationID = @reservationId`
      );
      await request.query(
        `INSERT INTO ReservationHistory (ReservationID, ChangedBy, OldStatus, NewStatus, ChangeReason)
         VALUES (@reservationId, @changedBy, @oldStatus, @newStatus, @reason)`
      );
    });
  }

  async history(reservationId: number) {
    return database.query(
      `SELECT rh.*, u.FirstName + ' ' + u.LastName AS ChangedByName
       FROM ReservationHistory rh
       LEFT JOIN Users u ON u.UserID = rh.ChangedBy
       WHERE rh.ReservationID = @reservationId
       ORDER BY rh.ChangedAt DESC`,
      { reservationId }
    );
  }

  async createCheckIn(reservationId: number, checkedInBy: number | null, method: string, notes?: string | null) {
    const rows = await database.query<{ CheckInID: number }>(
      `INSERT INTO CheckIns (ReservationID, CheckedInBy, CheckInMethod, Notes)
       OUTPUT INSERTED.CheckInID
       VALUES (@reservationId, @checkedInBy, @method, @notes)`,
      { reservationId, checkedInBy, method, notes: notes || null }
    );
    return rows[0].CheckInID;
  }
}

export const reservationRepository = new ReservationRepository();
