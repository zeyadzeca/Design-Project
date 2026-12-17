import { badRequest } from '../../../shared/errors/AppError';
import { CalendarProviderAdapter } from './calendar-adapter';
import { GoogleCalendarAdapter } from './google.adapter';
import { ICalCalendarAdapter } from './ical.adapter';
import { OutlookCalendarAdapter } from './outlook.adapter';

export * from './calendar-adapter';

const adapters: CalendarProviderAdapter[] = [
  new ICalCalendarAdapter(),
  new GoogleCalendarAdapter(),
  new OutlookCalendarAdapter()
];

export function getCalendarAdapter(provider = 'ICAL'): CalendarProviderAdapter {
  const code = provider.toUpperCase() === 'ICS' ? 'ICAL' : provider.toUpperCase();
  const adapter = adapters.find((candidate) => candidate.providerName === code);
  if (!adapter) throw badRequest(`Calendar provider "${provider}" is not supported`);
  return adapter;
}

export function listCalendarProviders() {
  return adapters.map(({ providerName, label, fileExtension }) => ({ provider: providerName, label, fileExtension }));
}