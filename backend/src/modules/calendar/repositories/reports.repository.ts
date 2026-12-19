import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { MostBookedQuery, ReportRangeQuery } from '../dto/calendar.dto';

const BOOKED = `('APPROVED', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED')`;
const CLIPPED_MINUTES = `DATEDIFF(MINUTE,
  CASE WHEN rs.StartDateTime < @from THEN @from ELSE rs.StartDateTime END,
  CASE WHEN rs.EndDateTime > @to THEN @to ELSE rs.EndDateTime END)`;
const OVERLAP = `rs.StartDateTime < @to AND rs.EndDateTime > @from`;

export class ReportsRepository {
  async utilization(query: ReportRangeQuery) {
    return database.query(
      `WITH Days AS (
         SELECT CAST(@from AS DATE) AS D
         UNION ALL
         SELECT DATEADD(DAY, 1, D) FROM Days WHERE D < CAST(DATEADD(MILLISECOND, -1, @to) AS DATE)
       ),
       Available AS (
         SELECT oh.ResourceID, SUM(DATEDIFF(MINUTE, oh.OpenTime, oh.CloseTime)) AS AvailableMinutes
         FROM Days d
         JOIN OperatingHours oh ON oh.IsClosed = 0
           AND oh.DayOfWeek = ((DATEPART(WEEKDAY, d.D) + @@DATEFIRST - 2) % 7) + 1
         GROUP BY oh.ResourceID
       ),
       Booked AS (
         SELECT rs.ResourceID, COUNT(*) AS ReservationCount, SUM(${CLIPPED_MINUTES}) AS BookedMinutes
         FROM Reservations rs
         WHERE rs.Status IN ${BOOKED} AND ${OVERLAP}
         GROUP BY rs.ResourceID
       ),
       Problems AS (
         SELECT rs.ResourceID,
                SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) AS CancellationCount,
                SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) AS NoShowCount
         FROM Reservations rs
         WHERE ${OVERLAP}
         GROUP BY rs.ResourceID
       )
       SELECT r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType,
              ISNULL(b.ReservationCount, 0) AS BookedReservations,
              ISNULL(b.BookedMinutes, 0) AS BookedMinutes,
              ISNULL(a.AvailableMinutes, 0) AS AvailableMinutes,
              CASE WHEN ISNULL(a.AvailableMinutes, 0) > 0
                   THEN CAST(ROUND(100.0 * ISNULL(b.BookedMinutes, 0) / a.AvailableMinutes, 1) AS DECIMAL(5,1))
                   ELSE NULL END AS UtilizationPercent,
              ISNULL(p.CancellationCount, 0) AS CancellationCount,
              ISNULL(p.NoShowCount, 0) AS NoShowCount
       FROM Resources r
       LEFT JOIN Available a ON a.ResourceID = r.ResourceID
       LEFT JOIN Booked b ON b.ResourceID = r.ResourceID
       LEFT JOIN Problems p ON p.ResourceID = r.ResourceID
       WHERE r.IsActive = 1 AND r.ResourceType <> 'BUILDING'
         AND (@resourceId IS NULL OR r.ResourceID = @resourceId)
       ORDER BY ISNULL(b.BookedMinutes, 0) DESC, r.ResourceName
       OPTION (MAXRECURSION 400)`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async mostBooked(query: MostBookedQuery) {
    return database.query(
      `SELECT TOP (@limit) r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType,
              COUNT(*) AS ReservationCount, SUM(${CLIPPED_MINUTES}) AS BookedMinutes
       FROM Reservations rs
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE rs.Status IN ${BOOKED} AND ${OVERLAP}
       GROUP BY r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType
       ORDER BY COUNT(*) DESC, SUM(${CLIPPED_MINUTES}) DESC`,
      { from: query.from, to: query.to, limit: query.limit }
    );
  }

  async cancellationsByResource(query: ReportRangeQuery) {
    return database.query(
      `SELECT r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType,
              COUNT(*) AS TotalReservations,
              SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) AS CancellationCount,
              CAST(ROUND(100.0 * SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) / COUNT(*), 1) AS DECIMAL(5,1)) AS CancellationRate
       FROM Reservations rs
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE ${OVERLAP} AND (@resourceId IS NULL OR r.ResourceID = @resourceId)
       GROUP BY r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType
       HAVING SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) > 0
       ORDER BY CancellationCount DESC, r.ResourceName`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async recentCancellations(query: ReportRangeQuery) {
    return database.query(
      `SELECT TOP 20 rs.ReservationCode, r.ResourceName, u.FirstName + ' ' + u.LastName AS UserName,
              rs.StartDateTime, rs.CancelledAt, rs.CancellationReason
       FROM Reservations rs
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       JOIN Users u ON u.UserID = rs.UserID
       WHERE rs.Status = 'CANCELLED' AND ${OVERLAP} AND (@resourceId IS NULL OR r.ResourceID = @resourceId)
       ORDER BY ISNULL(rs.CancelledAt, rs.StartDateTime) DESC`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async noShowsByResource(query: ReportRangeQuery) {
    return database.query(
      `SELECT r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType,
              COUNT(*) AS TotalReservations,
              SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) AS NoShowCount,
              CAST(ROUND(100.0 * SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) / COUNT(*), 1) AS DECIMAL(5,1)) AS NoShowRate
       FROM Reservations rs
       JOIN Resources r ON r.ResourceID = rs.ResourceID
       WHERE ${OVERLAP} AND (@resourceId IS NULL OR r.ResourceID = @resourceId)
       GROUP BY r.ResourceID, r.ResourceCode, r.ResourceName, r.ResourceType
       HAVING SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) > 0
       ORDER BY NoShowCount DESC, r.ResourceName`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async noShowsByUser(query: ReportRangeQuery) {
    return database.query(
      `SELECT TOP 10 u.UserID, u.FirstName + ' ' + u.LastName AS UserName, u.Email, COUNT(*) AS NoShowCount
       FROM Reservations rs
       JOIN Users u ON u.UserID = rs.UserID
       WHERE rs.Status = 'NO_SHOW' AND ${OVERLAP} AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)
       GROUP BY u.UserID, u.FirstName, u.LastName, u.Email
       ORDER BY COUNT(*) DESC, UserName`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async totals(query: ReportRangeQuery) {
    const rows = await database.query(
      `SELECT COUNT(*) AS TotalReservations,
              ISNULL(SUM(CASE WHEN rs.Status IN ${BOOKED} THEN 1 ELSE 0 END), 0) AS BookedReservations,
              ISNULL(SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END), 0) AS Cancellations,
              ISNULL(SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END), 0) AS NoShows,
              ISNULL(SUM(CASE WHEN rs.Status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END), 0) AS PendingApprovals,
              COUNT(DISTINCT rs.UserID) AS ActiveUsers
       FROM Reservations rs
       WHERE ${OVERLAP} AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
    return rows[0];
  }

  async daily(query: ReportRangeQuery) {
    return database.query(
      `SELECT CONVERT(VARCHAR(10), CAST(rs.StartDateTime AS DATE), 23) AS Day,
              SUM(CASE WHEN rs.Status IN ${BOOKED} THEN 1 ELSE 0 END) AS Booked,
              SUM(CASE WHEN rs.Status = 'CANCELLED' THEN 1 ELSE 0 END) AS Cancelled,
              SUM(CASE WHEN rs.Status = 'NO_SHOW' THEN 1 ELSE 0 END) AS NoShows
       FROM Reservations rs
       WHERE rs.StartDateTime >= @from AND rs.StartDateTime < @to
         AND (@resourceId IS NULL OR rs.ResourceID = @resourceId)
       GROUP BY CAST(rs.StartDateTime AS DATE)
       ORDER BY CAST(rs.StartDateTime AS DATE)`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }

  async saveSnapshots(rows: any[], periodStart: string, periodEnd: string) {
    await database.transaction(async (_request, createRequest) => {
      for (const row of rows) {
        const request = createRequest();
        request.input('resourceId', row.ResourceID);
        request.input('periodStart', periodStart);
        request.input('periodEnd', periodEnd);
        request.input('available', row.AvailableMinutes);
        request.input('booked', row.BookedMinutes);
        request.input('reservations', row.BookedReservations);
        request.input('cancellations', row.CancellationCount);
        request.input('noShows', row.NoShowCount);
        await request.query(
          `MERGE UtilizationSnapshots AS t
           USING (SELECT @resourceId AS ResourceID, CAST(@periodStart AS DATE) AS PeriodStart, CAST(@periodEnd AS DATE) AS PeriodEnd) s
             ON t.ResourceID = s.ResourceID AND t.PeriodStart = s.PeriodStart AND t.PeriodEnd = s.PeriodEnd
           WHEN MATCHED THEN UPDATE SET TotalAvailableMinutes = @available, TotalBookedMinutes = @booked,
                ReservationCount = @reservations, CancellationCount = @cancellations, NoShowCount = @noShows,
                CalculatedAt = SYSUTCDATETIME()
           WHEN NOT MATCHED THEN INSERT (ResourceID, PeriodStart, PeriodEnd, TotalAvailableMinutes, TotalBookedMinutes,
                ReservationCount, CancellationCount, NoShowCount)
                VALUES (@resourceId, CAST(@periodStart AS DATE), CAST(@periodEnd AS DATE), @available, @booked,
                @reservations, @cancellations, @noShows);`
        );
      }
    });
  }

  async listSnapshots(query: ReportRangeQuery) {
    return database.query(
      `SELECT s.UtilizationSnapshotID, s.ResourceID, r.ResourceName, s.PeriodStart, s.PeriodEnd,
              s.TotalAvailableMinutes, s.TotalBookedMinutes, s.ReservationCount, s.CancellationCount, s.NoShowCount, s.CalculatedAt
       FROM UtilizationSnapshots s JOIN Resources r ON r.ResourceID = s.ResourceID
       WHERE s.PeriodStart >= CAST(@from AS DATE) AND s.PeriodEnd <= CAST(@to AS DATE)
         AND (@resourceId IS NULL OR s.ResourceID = @resourceId)
       ORDER BY s.CalculatedAt DESC, r.ResourceName`,
      { from: query.from, to: query.to, resourceId: query.resourceId ?? null }
    );
  }
}

export const reportsRepository = new ReportsRepository();