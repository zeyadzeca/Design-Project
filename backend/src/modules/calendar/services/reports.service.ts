import { MostBookedQuery, ReportRangeQuery, SnapshotBody } from '../dto/calendar.dto';
import { reportsRepository } from '../repositories/reports.repository';

const toNumber = (value: unknown) => Number(value ?? 0);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export class ReportsService {
  utilization(query: ReportRangeQuery) {
    return reportsRepository.utilization(query);
  }

  mostBooked(query: MostBookedQuery) {
    return reportsRepository.mostBooked(query);
  }

  async cancellations(query: ReportRangeQuery) {
    const [byResource, recent] = await Promise.all([
      reportsRepository.cancellationsByResource(query),
      reportsRepository.recentCancellations(query)
    ]);
    return { byResource, recent };
  }

  async noShows(query: ReportRangeQuery) {
    const [byResource, byUser] = await Promise.all([
      reportsRepository.noShowsByResource(query),
      reportsRepository.noShowsByUser(query)
    ]);
    return { byResource, byUser };
  }

  async summary(query: ReportRangeQuery) {
    const [totals, daily, utilization] = await Promise.all([
      reportsRepository.totals(query),
      reportsRepository.daily(query),
      reportsRepository.utilization(query)
    ]);
    const available = utilization.reduce((sum: number, row: any) => sum + toNumber(row.AvailableMinutes), 0);
    const booked = utilization.reduce((sum: number, row: any) => sum + toNumber(row.BookedMinutes), 0);
    return {
      totals,
      averageUtilizationPercent: available > 0 ? Math.min(100, Math.round((1000 * booked) / available) / 10) : null,
      daily
    };
  }

  async saveSnapshot(body: SnapshotBody) {
    const rows = await reportsRepository.utilization(body);
    await reportsRepository.saveSnapshots(rows, isoDay(body.from), isoDay(new Date(body.to.getTime() - 1)));
    return { saved: rows.length, periodStart: isoDay(body.from), periodEnd: isoDay(new Date(body.to.getTime() - 1)) };
  }

  listSnapshots(query: ReportRangeQuery) {
    return reportsRepository.listSnapshots(query);
  }
}

export const reportsService = new ReportsService();