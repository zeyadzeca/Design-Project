import { badRequest } from '../../../shared/errors/AppError';
import { AuthUser } from '../../../shared/interfaces/auth';
import { calendarRepository } from '../repositories/calendar.repository';
import { getCalendarAdapter } from './calendar-adapter';
import { CalendarEventsQuery, CalendarImportInput, UtilizationQuery } from '../dto/calendar.dto';

export class CalendarService {
  async events(query: CalendarEventsQuery, user: AuthUser) {
    const rows = await calendarRepository.events(query, user);
    return rows.map((row: any) => ({
      id: row.ReservationID,
      title: `${row.ResourceName} — ${row.UserName}`,
      start: row.StartDateTime,
      end: row.EndDateTime,
      resourceId: row.ResourceID,
      userId: row.UserID,
      status: row.Status,
      reservationCode: row.ReservationCode,
      extendedProps: {
        purpose: row.Purpose,
        attendeeCount: row.AttendeeCount,
        resourceType: row.ResourceType
      }
    }));
  }

  async exportIcs(query: CalendarEventsQuery, user: AuthUser) {
    const events = await this.events(query, user);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CampusReservationSystem//EN',
      'CALSCALE:GREGORIAN'
    ];
    for (const event of events) {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${event.id}@campus-reservation`);
      lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`);
      lines.push(`DTSTART:${this.icsDate(new Date(event.start))}`);
      lines.push(`DTEND:${this.icsDate(new Date(event.end))}`);
      lines.push(`SUMMARY:${this.escapeIcs(event.title)}`);
      lines.push(`DESCRIPTION:${this.escapeIcs(`Reservation ${event.reservationCode} - ${event.extendedProps.purpose || ''}`)}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    await calendarRepository.insertSyncLog(user.userId, 'ICS', 'EXPORT', 'SUCCESS', `${events.length} events exported`);
    return lines.join('\r\n');
  }

  async importEvents(input: CalendarImportInput, user: AuthUser) {
    try {
      const adapter = getCalendarAdapter(input.provider);
      const externalEvents = input.events.map((event, index) => ({
        externalId: `import-${index}`,
        title: event.title,
        start: event.start,
        end: event.end,
        resourceId: event.resourceId ?? null,
        userId: event.userId ?? null
      }));
      const normalized = await adapter.importEvents(externalEvents);
      await calendarRepository.insertSyncLog(user.userId, adapter.providerName, 'IMPORT', 'SUCCESS', `${normalized.length} events normalized`);
      return normalized;
    } catch (error) {
      await calendarRepository.insertSyncLog(user.userId, input.provider, 'IMPORT', 'FAILED', error instanceof Error ? error.message : 'Unknown error');
      throw badRequest(error instanceof Error ? error.message : 'Calendar import failed');
    }
  }

  utilization(query: UtilizationQuery) {
    return calendarRepository.utilization(query);
  }

  private icsDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  private escapeIcs(value: string): string {
    return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
}

export const calendarService = new CalendarService();
