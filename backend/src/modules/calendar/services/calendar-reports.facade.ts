import { AuthUser } from '../../../shared/interfaces/auth';
import { listCalendarProviders } from '../adapters';
import {
  CalendarEventsQuery, CalendarExportQuery, CalendarImportInput,
  MostBookedQuery, ReportRangeQuery, SnapshotBody
} from '../dto/calendar.dto';
import { calendarService } from './calendar.service';
import { reportsService } from './reports.service';


export class CalendarReportsFacade {
  getCalendar(query: CalendarEventsQuery, user: AuthUser) {
    return calendarService.events(query, user);
  }

  exportCalendar(query: CalendarExportQuery, user: AuthUser) {
    return calendarService.exportEvents(query, user);
  }

  importCalendar(input: CalendarImportInput, user: AuthUser) {
    return calendarService.importEvents(input, user);
  }

  syncHistory(user: AuthUser) {
    return calendarService.syncHistory(user);
  }

  providers() {
    return listCalendarProviders();
  }

  dashboard(query: ReportRangeQuery) {
    return reportsService.summary(query);
  }

  utilization(query: ReportRangeQuery) {
    return reportsService.utilization(query);
  }

  mostBooked(query: MostBookedQuery) {
    return reportsService.mostBooked(query);
  }

  cancellations(query: ReportRangeQuery) {
    return reportsService.cancellations(query);
  }

  noShows(query: ReportRangeQuery) {
    return reportsService.noShows(query);
  }

  saveUtilizationSnapshot(body: SnapshotBody) {
    return reportsService.saveSnapshot(body);
  }

  utilizationSnapshots(query: ReportRangeQuery) {
    return reportsService.listSnapshots(query);
  }
}

export const calendarReportsFacade = new CalendarReportsFacade();