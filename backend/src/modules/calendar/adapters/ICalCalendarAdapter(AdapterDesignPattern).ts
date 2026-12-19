import { badRequest } from '../../../shared/errors/AppError';
import { CalendarProviderAdapter, InternalCalendarEvent } from './CalendarAdapter(AdapterDesignPattern)';

export class ICalCalendarAdapter implements CalendarProviderAdapter {
  readonly providerName = 'ICAL';
  readonly label = 'iCalendar (.ics)';
  readonly contentType = 'text/calendar; charset=utf-8';
  readonly fileExtension = 'ics';

  exportEvents(events: InternalCalendarEvent[]): string {
    const stamp = this.toIcsDate(new Date());
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CampusReservationSystem//EN', 'CALSCALE:GREGORIAN'];
    events.forEach((event, index) => {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${event.externalId || `event-${index}@campus-reservation`}`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART:${this.toIcsDate(event.start)}`);
      lines.push(`DTEND:${this.toIcsDate(event.end)}`);
      lines.push(`SUMMARY:${this.escape(event.title)}`);
      if (event.description) lines.push(`DESCRIPTION:${this.escape(event.description)}`);
      if (event.location) lines.push(`LOCATION:${this.escape(event.location)}`);
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  importEvents(payload: string | Record<string, unknown>): InternalCalendarEvent[] {
    if (typeof payload !== 'string') throw badRequest('iCalendar payload must be text');
    if (!payload.includes('BEGIN:VCALENDAR')) throw badRequest('Not a valid iCalendar file (missing BEGIN:VCALENDAR)');

    const lines = payload.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    const events: InternalCalendarEvent[] = [];
    let current: Record<string, { value: string; params: string }> | null = null;

    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { current = {}; continue; }
      if (line === 'END:VEVENT') {
        if (current) events.push(this.build(current));
        current = null;
        continue;
      }
      if (!current) continue;
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const [name, ...params] = line.slice(0, colon).split(';');
      current[name.toUpperCase()] = { value: line.slice(colon + 1), params: params.join(';').toUpperCase() };
    }
    return events;
  }

  private build(fields: Record<string, { value: string; params: string }>): InternalCalendarEvent {
    const start = this.parseIcsDate(fields.DTSTART, 'DTSTART');
    const end = fields.DTEND
      ? this.parseIcsDate(fields.DTEND, 'DTEND')
      : new Date(start.getTime() + (fields.DTSTART.params.includes('VALUE=DATE') ? 86_400_000 : 3_600_000));
    return {
      externalId: fields.UID?.value ?? null,
      title: this.unescape(fields.SUMMARY?.value || 'Untitled event'),
      start,
      end,
      description: fields.DESCRIPTION ? this.unescape(fields.DESCRIPTION.value) : null,
      location: fields.LOCATION ? this.unescape(fields.LOCATION.value) : null
    };
  }

  private parseIcsDate(field: { value: string; params: string } | undefined, name: string): Date {
    if (!field) throw badRequest(`Event is missing ${name}`);
    const match = field.value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
    if (!match) throw badRequest(`Invalid ${name}: ${field.value}`);
    const [, y, mo, d, h = '00', mi = '00', s = '00'] = match;
    return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  }

  private toIcsDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  private escape(value: string): string {
    return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  private unescape(value: string): string {
    return value.replace(/\\n/gi, '\n').replace(/\\([;,\\])/g, '$1');
  }
}