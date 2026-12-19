export interface InternalCalendarEvent {
  externalId?: string | null;
  title: string;
  start: Date;
  end: Date;
  description?: string | null;
  location?: string | null;
}

export interface CalendarProviderAdapter {
  readonly providerName: string;
  readonly label: string;
  readonly contentType: string;
  readonly fileExtension: string;
  exportEvents(events: InternalCalendarEvent[]): string;
  importEvents(payload: string | Record<string, unknown>): InternalCalendarEvent[];
}