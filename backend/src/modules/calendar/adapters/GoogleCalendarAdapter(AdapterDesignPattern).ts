import { badRequest } from '../../../shared/errors/AppError';
import { CalendarProviderAdapter, InternalCalendarEvent } from './CalendarAdapter(AdapterDesignPattern)';
import { asString, parseExternalDate, toJsonObject } from './adapter-utils';

export class GoogleCalendarAdapter implements CalendarProviderAdapter {
  readonly providerName = 'GOOGLE';
  readonly label = 'Google Calendar (JSON)';
  readonly contentType = 'application/json; charset=utf-8';
  readonly fileExtension = 'json';

  exportEvents(events: InternalCalendarEvent[]): string {
    const items = events.map((event) => ({
      id: event.externalId ?? undefined,
      summary: event.title,
      description: event.description ?? undefined,
      location: event.location ?? undefined,
      start: { dateTime: event.start.toISOString(), timeZone: 'UTC' },
      end: { dateTime: event.end.toISOString(), timeZone: 'UTC' }
    }));
    return JSON.stringify({ kind: 'calendar#events', summary: 'Campus reservations', items }, null, 2);
  }

  importEvents(payload: string | Record<string, unknown>): InternalCalendarEvent[] {
    const root = toJsonObject(payload);
    if (!Array.isArray(root.items)) throw badRequest('Google calendar JSON must contain an "items" array');
    return (root.items as Record<string, any>[]).map((item) => ({
      externalId: asString(item.id),
      title: asString(item.summary) || 'Untitled event',
      start: parseExternalDate(item.start?.dateTime ?? item.start?.date, 'start'),
      end: parseExternalDate(item.end?.dateTime ?? item.end?.date, 'end'),
      description: asString(item.description),
      location: asString(item.location)
    }));
  }
}