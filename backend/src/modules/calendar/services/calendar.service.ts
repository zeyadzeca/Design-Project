import { createHash } from 'crypto';
import { badRequest } from '../../../shared/errors/AppError';
import { AuthUser } from '../../../shared/interfaces/auth';
import { getCalendarAdapter, InternalCalendarEvent } from '../adapters';
import { CalendarEventsQuery, CalendarExportQuery, CalendarImportInput } from '../dto/calendar.dto';
import { calendarRepository } from '../repositories/calendar.repository';

export interface CalendarEventView {
  id: string;
  title: string;
  start: Date;
  end: Date;
  source: 'RESERVATION' | string;
  status: string;
  resourceId?: number | null;
  reservationCode?: string;
  description?: string | null;
}

export class CalendarService {
  async events(query: CalendarEventsQuery, user: AuthUser): Promise<CalendarEventView[]> {
    const [reservations, imported] = await Promise.all([
      calendarRepository.reservationEvents(query, user),
      calendarRepository.importedEvents(query, user.userId)
    ]);

    const reservationEvents: CalendarEventView[] = reservations.map((row: any) => ({
      id: `res-${row.ReservationID}`,
      title: `${row.ResourceName} — ${row.UserName}`,
      start: row.StartDateTime,
      end: row.EndDateTime,
      source: 'RESERVATION',
      status: row.Status,
      resourceId: row.ResourceID,
      reservationCode: row.ReservationCode,
      description: row.Purpose
    }));
    const importedEvents: CalendarEventView[] = imported.map((row: any) => ({
      id: `ext-${row.CalendarEventID}`,
      title: row.EventTitle,
      start: row.EventStart,
      end: row.EventEnd,
      source: row.Provider,
      status: 'IMPORTED',
      resourceId: row.ResourceID,
      description: row.Description
    }));

    return [...reservationEvents, ...importedEvents].sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
    );
  }

  async exportEvents(query: CalendarExportQuery, user: AuthUser) {
    const adapter = getCalendarAdapter(query.provider);
    try {
      const reservations = (await this.events(query, user)).filter((event) => event.source === 'RESERVATION');
      const internal: InternalCalendarEvent[] = reservations.map((event) => ({
        externalId: `${event.id}@campus-reservation`,
        title: event.title,
        start: new Date(event.start),
        end: new Date(event.end),
        description: `Reservation ${event.reservationCode} (${event.status})${event.description ? ` - ${event.description}` : ''}`
      }));
      const body = adapter.exportEvents(internal);
      await calendarRepository.insertSyncLog(user.userId, adapter.providerName, 'EXPORT', 'SUCCESS', `${internal.length} events exported`);
      return {
        body,
        contentType: adapter.contentType,
        filename: `reservations-${adapter.providerName.toLowerCase()}.${adapter.fileExtension}`,
        count: internal.length
      };
    } catch (error) {
      await calendarRepository.insertSyncLog(user.userId, adapter.providerName, 'EXPORT', 'FAILED', this.message(error));
      throw error;
    }
  }

  async importEvents(input: CalendarImportInput, user: AuthUser) {
    const adapter = getCalendarAdapter(input.provider);
    try {
      const parsed = adapter.importEvents(input.payload);
      if (parsed.length === 0) throw badRequest('The file contains no events');
      if (parsed.length > 500) throw badRequest('At most 500 events can be imported at once');

      const valid: InternalCalendarEvent[] = [];
      const rejected: { title: string; reason: string }[] = [];
      for (const event of parsed) {
        if (event.end <= event.start) {
          rejected.push({ title: event.title, reason: 'End time must be after start time' });
          continue;
        }
        valid.push({ ...event, externalId: event.externalId || this.fingerprint(event) });
      }

      const { inserted, duplicates } = await calendarRepository.insertImportedEvents(user.userId, adapter.providerName, valid);
      await calendarRepository.insertSyncLog(
        user.userId, adapter.providerName, 'IMPORT', 'SUCCESS',
        `${inserted} imported, ${duplicates} duplicates, ${rejected.length} rejected`
      );
      return { provider: adapter.providerName, total: parsed.length, imported: inserted, duplicates, rejected };
    } catch (error) {
      await calendarRepository.insertSyncLog(user.userId, adapter.providerName, 'IMPORT', 'FAILED', this.message(error));
      throw error;
    }
  }

  syncHistory(user: AuthUser) {
    return calendarRepository.recentSyncLogs(user.userId);
  }

  private fingerprint(event: InternalCalendarEvent): string {
    return createHash('sha1').update(`${event.title}|${event.start.toISOString()}|${event.end.toISOString()}`).digest('hex');
  }

  private message(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}

export const calendarService = new CalendarService();