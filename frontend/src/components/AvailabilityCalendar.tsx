import { useEffect, useState } from 'react';
import api from '../services/api';
import { Button, Card } from './ui';

interface Slot { startDateTime: string; endDateTime: string; status: string }
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 08:00 - 20:00

function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d;
}

export function AvailabilityCalendar({ resourceId }: { resourceId: number }) {
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 7);
    api.get('/reservations/availability/slots', {
      params: { resourceId, startDateTime: weekStart.toISOString(), endDateTime: end.toISOString() }
    }).then((r) => { setSlots(r.data.data); setError(''); })
      .catch(() => setError('Could not load the calendar.'));
  }, [resourceId, weekStart]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const slotAt = (day: Date, hour: number) => {
    const from = new Date(day); from.setHours(hour, 0, 0, 0);
    const to = new Date(day); to.setHours(hour + 1, 0, 0, 0);
    return slots.find((s) => new Date(s.startDateTime) < to && new Date(s.endDateTime) > from);
  };

  const shift = (weeks: number) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + weeks * 7);
    setWeekStart(d);
  };

  return (
    <Card title="Availability" actions={<div className="flex gap-1"><Button variant="ghost" onClick={() => shift(-1)}>←</Button><Button variant="ghost" onClick={() => shift(1)}>→</Button></div>}>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th />
              {days.map((d) => <th key={d.toDateString()} className="px-1 py-1 text-slate-500">{d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</th>)}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((h) => (
              <tr key={h}>
                <td className="pr-2 text-right text-slate-400">{h}:00</td>
                {days.map((d) => {
                  const slot = slotAt(d, h);
                  const color = !slot ? 'bg-emerald-50' : slot.status === 'PENDING_APPROVAL' ? 'bg-amber-200' : 'bg-red-300';
                  return <td key={d.toDateString() + h} className={`h-6 border border-white ${color}`} title={slot ? 'Booked' : 'Free'} />;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">Green is free, red is booked, amber is waiting for approval.</p>
    </Card>
  );
}