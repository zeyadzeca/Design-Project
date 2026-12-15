export interface ExternalCalendarEvent {
  externalId: string;
  title: string;
  start: Date;
  end: Date;
  resourceId?: number | null;
  userId?: number | null;
}

export interface InternalCalendarEvent {
  title: string;
  start: Date;
  end: Date;
  resourceId?: number | null;
  userId?: number | null;
}

export interface CalendarProviderAdapter {
  readonly providerName: string;
  exportEvents(events: InternalCalendarEvent[]): Promise<ExternalCalendarEvent[]>;
  importEvents(events: ExternalCalendarEvent[]): Promise<InternalCalendarEvent[]>;
}

export class MockExternalCalendarAdapter implements CalendarProviderAdapter {
  readonly providerName = 'MOCK';

  async exportEvents(events: InternalCalendarEvent[]): Promise<ExternalCalendarEvent[]> {
    return events.map((event, index) => ({
      externalId: `mock-${Date.now()}-${index}`,
      title: event.title,
      start: event.start,
      end: event.end,
      resourceId: event.resourceId ?? null,
      userId: event.userId ?? null
    }));
  }

  async importEvents(events: ExternalCalendarEvent[]): Promise<InternalCalendarEvent[]> {
    return events.map((event) => ({
      title: event.title,
      start: event.start,
      end: event.end,
      resourceId: event.resourceId ?? null,
      userId: event.userId ?? null
    }));
  }
}

export function getCalendarAdapter(provider = 'MOCK'): CalendarProviderAdapter {
  if (provider.toUpperCase() === 'MOCK') return new MockExternalCalendarAdapter();
  throw new Error(`Calendar provider ${provider} is not configured`);
}
