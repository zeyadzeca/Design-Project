import { badRequest } from '../../../shared/errors/AppError';
import { CalendarProviderAdapter, InternalCalendarEvent } from './CalendarAdapter(AdapterDesignPattern)';
import { asString, parseExternalDate, toJsonObject } from './adapter-utils';

export class OutlookCalendarAdapter implements CalendarProviderAdapter {
  readonly providerName = 'OUTLOOK';
  readonly label = 'Outlook (Microsoft Graph JSON)';
  readonly contentType = 'application/json; charset=utf-8';
  readonly fileExtension = 'json';

  exportEvents(events: InternalCalendarEvent[]): string {
    const value = events.map((event) => ({
      id: event.externalId ?? undefined,
      subject: event.title,
      bodyPreview: event.description ?? '',
      location: { displayName: event.location ?? '' },
      start: { dateTime: event.start.toISOString().replace('Z', ''), timeZone: 'UTC' },
      end: { dateTime: event.end.toISOString().replace('Z', ''), timeZone: 'UTC' }
    }));
    return JSON.stringify({ value }, null, 2);
  }

  importEvents(payload: string | Record<string, unknown>): InternalCalendarEvent[] {
    const root = toJsonObject(payload);
    if (!Array.isArray(root.value)) throw badRequest('Outlook calendar JSON must contain a "value" array');
    return (root.value as Record<string, any>[]).map((item) => ({
      externalId: asString(item.id),
      title: asString(item.subject) || 'Untitled event',
      start: parseExternalDate(item.start?.dateTime, 'start'),
      end: parseExternalDate(item.end?.dateTime, 'end'),
      description: asString(item.bodyPreview),
      location: asString(item.location?.displayName)
    }));
  }
}