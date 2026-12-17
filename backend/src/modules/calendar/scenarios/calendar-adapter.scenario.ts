import assert from 'node:assert/strict';
import { getCalendarAdapter, InternalCalendarEvent, listCalendarProviders } from '../adapters';

const events: InternalCalendarEvent[] = [
  {
    externalId: 'res-1@campus-reservation',
    title: 'Lab 204, Physics — Sara; team meeting',
    start: new Date('2026-12-21T09:00:00Z'),
    end: new Date('2026-12-21T11:00:00Z'),
    description: 'Reservation DEMO-0001 (APPROVED)'
  },
  {
    externalId: 'res-2@campus-reservation',
    title: 'Projector P-3',
    start: new Date('2026-12-22T13:30:00Z'),
    end: new Date('2026-12-22T14:30:00Z')
  }
];

console.log('Providers:', listCalendarProviders().map((p) => p.provider).join(', '));

for (const { provider } of listCalendarProviders()) {
  const adapter = getCalendarAdapter(provider);
  const exported = adapter.exportEvents(events);
  const back = adapter.importEvents(exported);

  assert.equal(back.length, events.length, `${provider}: event count`);
  back.forEach((event, index) => {
    assert.equal(event.title, events[index].title, `${provider}: title`);
    assert.equal(event.start.toISOString(), events[index].start.toISOString(), `${provider}: start`);
    assert.equal(event.end.toISOString(), events[index].end.toISOString(), `${provider}: end`);
  });
  console.log(`✔ ${provider} round-trip (${adapter.fileExtension})`);
}

const ical = getCalendarAdapter('ICS').exportEvents(events);
assert.ok(ical.includes('BEGIN:VEVENT') && ical.includes('SUMMARY:Lab 204\\, Physics'));
assert.ok(getCalendarAdapter('GOOGLE').exportEvents(events).includes('"summary"'));
assert.ok(getCalendarAdapter('OUTLOOK').exportEvents(events).includes('"subject"'));
console.log('✔ formats differ (iCal text / Google summary / Outlook subject)');

const google = getCalendarAdapter('GOOGLE').importEvents({
  items: [{ id: 'g1', summary: 'Seminar', start: { dateTime: '2026-12-23T10:00:00+02:00' }, end: { dateTime: '2026-12-23T11:00:00+02:00' } }]
});
assert.equal(google[0].start.toISOString(), '2026-12-23T08:00:00.000Z');
const allDay = getCalendarAdapter('ICAL').importEvents(
  'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x1\r\nDTSTART;VALUE=DATE:20261225\r\nSUMMARY:Holiday\r\nEND:VEVENT\r\nEND:VCALENDAR'
);
assert.equal(allDay[0].end.getTime() - allDay[0].start.getTime(), 86_400_000);
console.log('✔ offset times and all-day events are converted');

assert.throws(() => getCalendarAdapter('GOOGLE').importEvents('not json'), /valid JSON/);
assert.throws(() => getCalendarAdapter('ICAL').importEvents('hello'), /iCalendar/);
assert.throws(() => getCalendarAdapter('YAHOO'), /not supported/);
console.log('✔ invalid payloads and providers rejected');

console.log('\nAdapter scenario passed.');