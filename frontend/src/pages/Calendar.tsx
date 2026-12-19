import { useEffect, useMemo, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, EmptyState, ErrorBox, Select, Spinner, Textarea } from '../components/ui';

type View = 'month' | 'week' | 'day';

interface CalEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  source: string;
  status: string;
  reservationCode?: string;
  description?: string | null;
}

const DAY_MS = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // Monday first
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const PROVIDERS = [
  { value: 'ICAL', label: 'iCalendar (.ics)', ext: 'ics' },
  { value: 'GOOGLE', label: 'Google Calendar (JSON)', ext: 'json' },
  { value: 'OUTLOOK', label: 'Outlook (JSON)', ext: 'json' }
];

function rangeFor(view: View, cursor: Date) {
  if (view === 'day') return { start: startOfDay(cursor), end: addDays(startOfDay(cursor), 1) };
  if (view === 'week') { const s = startOfWeek(cursor); return { start: s, end: addDays(s, 7) }; }
  const s = startOfWeek(startOfMonth(cursor));
  return { start: s, end: addDays(s, 42) };
}

function chipClass(event: CalEvent) {
  if (event.source !== 'RESERVATION') return 'bg-violet-100 text-violet-800';
  if (event.status === 'PENDING_APPROVAL') return 'bg-amber-100 text-amber-800';
  if (event.status === 'NO_SHOW') return 'bg-red-100 text-red-800';
  return 'bg-sky-100 text-sky-800';
}

export function CalendarPage() {
  const { hasPermission } = useAuth();
  const canSync = hasPermission('calendar.sync');
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [exportProvider, setExportProvider] = useState('ICAL');
  const [importProvider, setImportProvider] = useState('ICAL');
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  const range = useMemo(() => rangeFor(view, cursor), [view, cursor]);

  useEffect(() => {
    setLoading(true); setError('');
    api.get('/calendar/events', { params: { from: range.start.toISOString(), to: range.end.toISOString() } })
      .then((res) => setEvents(res.data.data))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [range, reloadKey]);

  useEffect(() => {
    if (!canSync) return;
    api.get('/calendar/sync-history').then((res) => setHistory(res.data.data.slice(0, 5))).catch(() => undefined);
  }, [canSync, reloadKey]);

  const eventsOn = (day: Date) => {
    const s = startOfDay(day).getTime();
    return events.filter((e) => new Date(e.start).getTime() < s + DAY_MS && new Date(e.end).getTime() > s);
  };

  const move = (direction: -1 | 1) => {
    const next = view === 'month' ? new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1)
      : addDays(cursor, direction * (view === 'week' ? 7 : 1));
    setCursor(next); setSelected(next);
  };
  const today = () => { const t = startOfDay(new Date()); setCursor(t); setSelected(t); };

  const title = view === 'month' ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : view === 'week' ? `Week of ${startOfWeek(cursor).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : cursor.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const days = Array.from({ length: view === 'month' ? 42 : view === 'week' ? 7 : 1 }, (_, i) => addDays(range.start, i));
  const panelDay = view === 'day' ? cursor : selected;

  const download = async () => {
    setError('');
    try {
      const res = await api.get('/calendar/export', {
        params: { provider: exportProvider, from: range.start.toISOString(), to: range.end.toISOString() },
        responseType: 'blob'
      });
      const ext = PROVIDERS.find((p) => p.value === exportProvider)?.ext || 'txt';
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url; a.download = `reservations-${exportProvider.toLowerCase()}.${ext}`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(errorMessage(e)); }
  };

  const pickFile = async (file?: File) => {
    if (!file) return;
    setImportText(await file.text());
    if (file.name.toLowerCase().endsWith('.ics')) setImportProvider('ICAL');
  };

  const runImport = async () => {
    setImporting(true); setImportMessage(''); setError('');
    try {
      const res = await api.post('/calendar/import', { provider: importProvider, payload: importText });
      const r = res.data.data;
      setImportMessage(`Imported ${r.imported} of ${r.total} events (${r.duplicates} duplicates skipped, ${r.rejected.length} rejected).`);
      setImportText(''); setReloadKey((k) => k + 1);
    } catch (e) { setError(errorMessage(e)); }
    finally { setImporting(false); }
  };

  const eventRow = (event: CalEvent) => (
    <li key={event.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{event.title}</p>
        <p className="text-xs text-slate-500">{time(event.start)} – {time(event.end)}{event.reservationCode ? ` · ${event.reservationCode}` : ''}</p>
      </div>
      <Badge tone={event.source !== 'RESERVATION' ? 'blue' : event.status === 'PENDING_APPROVAL' ? 'amber' : 'green'}>
        {event.source !== 'RESERVATION' ? event.source : event.status}
      </Badge>
    </li>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Calendar</h1>
          <p className="text-sm text-slate-500">Your reservations and imported events</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">
            {(['month', 'week', 'day'] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`px-3 py-2 capitalize ${view === v ? 'bg-navy-700 text-white' : 'bg-white text-slate-600'}`}>{v}</button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => move(-1)}>‹</Button>
          <Button variant="secondary" onClick={today}>Today</Button>
          <Button variant="secondary" onClick={() => move(1)}>›</Button>
        </div>
      </div>

      <ErrorBox message={error} />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Card title={title}>
            {loading ? <Spinner /> : view === 'day' ? (
              eventsOn(cursor).length === 0 ? <EmptyState title="No events today" /> : <ul className="space-y-2">{eventsOn(cursor).map(eventRow)}</ul>
            ) : (
              <>
                <div className="grid grid-cols-7 gap-px text-center text-xs font-semibold uppercase text-slate-400">
                  {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
                  {days.map((day) => {
                    const items = eventsOn(day);
                    const limit = view === 'month' ? 3 : 8;
                    const outside = view === 'month' && day.getMonth() !== cursor.getMonth();
                    return (
                      <button key={day.toISOString()} onClick={() => setSelected(day)}
                        className={`flex flex-col gap-1 p-1.5 text-left align-top ${outside ? 'bg-slate-50' : 'bg-white'} ${sameDay(day, selected) ? 'ring-2 ring-inset ring-navy-700' : ''}`}
                        style={{ minHeight: view === 'month' ? 96 : 160 }}>
                        <span className={`text-xs font-semibold ${sameDay(day, new Date()) ? 'rounded-full bg-navy-700 px-1.5 text-white' : outside ? 'text-slate-300' : 'text-slate-600'}`}>{day.getDate()}</span>
                        {items.slice(0, limit).map((e) => (
                          <span key={e.id} title={e.title} className={`truncate rounded px-1.5 py-0.5 text-[11px] ${chipClass(e)}`}>{time(e.start)} {e.title}</span>
                        ))}
                        {items.length > limit && <span className="text-[11px] text-slate-400">+{items.length - limit} more</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" />Reservation</span>
                  <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400" />Pending approval</span>
                  <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-violet-400" />Imported</span>
                </div>
              </>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {view !== 'day' && (
            <Card title={panelDay.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}>
              {eventsOn(panelDay).length === 0 ? <EmptyState title="No events" message="Pick another day on the calendar." /> : <ul className="space-y-2">{eventsOn(panelDay).map(eventRow)}</ul>}
            </Card>
          )}

          <Card title="Export">
            <div className="space-y-3">
              <Select label="Format" value={exportProvider} onChange={(e) => setExportProvider(e.target.value)}>
                {PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </Select>
              <p className="text-xs text-slate-500">Exports your reservations in the range currently shown.</p>
              <Button variant="secondary" onClick={download}>Download</Button>
            </div>
          </Card>

          {canSync && (
            <Card title="Import events">
              <div className="space-y-3">
                <Select label="Format" value={importProvider} onChange={(e) => setImportProvider(e.target.value)}>
                  {PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </Select>
                <input type="file" accept=".ics,.json,.txt" onChange={(e) => pickFile(e.target.files?.[0])} className="block w-full text-sm" />
                <Textarea label="…or paste the file content" rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} />
                <Button onClick={runImport} disabled={importing || !importText.trim()}>{importing ? 'Importing…' : 'Import'}</Button>
                {importMessage && <p className="text-sm text-emerald-700">{importMessage}</p>}
                {history.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Recent syncs</p>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {history.map((h) => <li key={h.CalendarSyncLogID}>{h.Operation} · {h.Provider} · {h.Status} — {h.Details}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}