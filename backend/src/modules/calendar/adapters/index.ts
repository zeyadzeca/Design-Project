import { badRequest } from '../../../shared/errors/AppError';
import { CalendarProviderAdapter } from './CalendarAdapter(AdapterDesignPattern)';
import { GoogleCalendarAdapter } from './GoogleCalendarAdapter(AdapterDesignPattern)';
import { ICalCalendarAdapter } from './ICalCalendarAdapter(AdapterDesignPattern)';
import { OutlookCalendarAdapter } from './OutlookCalendarAdapter(AdapterDesignPattern)';

export * from './CalendarAdapter(AdapterDesignPattern)';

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