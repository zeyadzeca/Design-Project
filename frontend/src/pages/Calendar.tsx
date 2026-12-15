import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Spinner } from '../components/ui';

export function CalendarPage() {
  const { hasPermission } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [report, setReport] = useState<any[]>([]);
  const [from, setFrom] = useState(() => new Date(new Date().setDate(1)).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date(new Date().setMonth(new Date().getMonth() + 1, 0)).toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');

  const bucketKey = (iso: string) => {
    const d = new Date(iso);
    if (view === 'day') return d.toDateString();
    if (view === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const start = new Date(d); start.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return start.toDateString();
  };
  const buckets = events.reduce<Record<string, any[]>>((acc, event) => {
    const key = bucketKey(event.start);
    (acc[key] ||= []).push(event);
    return acc;
  }, {});
  const bucketLabel = (key: string) => view === 'day' ? new Date(key).toDateString() : view === 'month' ? new Date(key + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : `Week of ${key}`;

  const load = () => {
    setLoading(true); setError('');
    const params = { from: new Date(from).toISOString(), to: new Date(to).toISOString() };
    Promise.all([
      api.get('/calendar/events', { params }),
      hasPermission('reports.view') ? api.get('/reports/utilization', { params }) : Promise.resolve(null)
    ]).then(([ev, rep]) => { setEvents(ev.data.data); setReport(rep?.data?.data || []); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [from, to]);

  const exportIcs = async () => {
    try {
      const response = await api.get('/calendar/export', { params: { from: new Date(from).toISOString(), to: new Date(to).toISOString() }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a'); a.href = url; a.download = 'reservations.ics'; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy-900">Calendar & reports</h1><p className="text-sm text-slate-500">Reservation schedule and utilization</p></div>
        <div className="flex items-end gap-2"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /><div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">{(['day', 'week', 'month'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`px-3 py-2 capitalize ${view === v ? 'bg-navy-700 text-white' : 'bg-white text-slate-600'}`}>{v}</button>)}</div><Button variant="secondary" onClick={exportIcs}>Export ICS</Button></div>
      </div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Events">
            {events.length === 0 ? <EmptyState title="No events" /> : (
              <div className="space-y-4">{Object.entries(buckets).sort(([a], [b]) => a.localeCompare(b)).map(([key, items]) => (
                <div key={key}><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{bucketLabel(key)}</p>
                  <ul className="space-y-2 text-sm">{items.map((event) => (
                    <li key={event.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                      <div><p className="font-medium">{event.title}</p><p className="text-xs text-slate-500">{new Date(event.start).toLocaleString()} → {new Date(event.end).toLocaleTimeString()}</p></div>
                      <Badge tone={event.status === 'APPROVED' ? 'green' : 'amber'}>{event.status}</Badge>
                    </li>
                  ))}</ul>
                </div>
              ))}</div>
            )}
          </Card>
          {hasPermission('reports.view') && (
            <Card title="Utilization report">
              {report.length === 0 ? <EmptyState title="No utilization data" /> : (
                <div className="overflow-x-auto"><table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-400"><th className="py-2">Resource</th><th>Booked</th><th>Minutes</th><th>Cancels</th><th>No-shows</th></tr></thead>
                  <tbody>{report.map((row: any) => <tr key={row.ResourceID} className="border-t border-slate-100"><td className="py-2">{row.ResourceName}</td><td>{row.BookedReservations}</td><td>{row.BookedMinutes}</td><td>{row.CancellationCount}</td><td>{row.NoShowCount}</td></tr>)}</tbody>
                </table></div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
