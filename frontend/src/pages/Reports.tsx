import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Select, Spinner } from '../components/ui';

type Tab = 'overview' | 'utilization' | 'popular' | 'cancellations' | 'noshows';

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'utilization', label: 'Utilization' },
  { key: 'popular', label: 'Most booked' },
  { key: 'cancellations', label: 'Cancellations' },
  { key: 'noshows', label: 'No-shows' }
];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hours = (minutes: number) => `${(Number(minutes || 0) / 60).toFixed(1)} h`;
/** End date in the UI is inclusive; the API range is [from, to). */
const nextDay = (date: string) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

function Bar({ percent, color = 'bg-navy-700' }: { percent: number; color?: string }) {
  return (
    <div className="h-2 w-full rounded-full bg-slate-100">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-navy-900">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-400">{head.map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function ReportsPage() {
  const now = new Date();
  const [start, setStart] = useState(() => ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [end, setEnd] = useState(() => ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  const [limit, setLimit] = useState(5);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [summary, setSummary] = useState<any>(null);
  const [utilization, setUtilization] = useState<any[]>([]);
  const [popular, setPopular] = useState<any[]>([]);
  const [cancellations, setCancellations] = useState<any>({ byResource: [], recent: [] });
  const [noShows, setNoShows] = useState<any>({ byResource: [], byUser: [] });

  useEffect(() => {
    if (!start || !end || end < start) { setError('The end date must not be before the start date.'); return; }
    const params = { from: start, to: nextDay(end) };
    setLoading(true); setError('');
    Promise.all([
      api.get('/reports/summary', { params }),
      api.get('/reports/utilization', { params }),
      api.get('/reports/most-booked', { params: { ...params, limit } }),
      api.get('/reports/cancellations', { params }),
      api.get('/reports/no-shows', { params })
    ]).then(([s, u, p, c, n]) => {
      setSummary(s.data.data); setUtilization(u.data.data); setPopular(p.data.data);
      setCancellations(c.data.data); setNoShows(n.data.data);
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [start, end, limit]);

  const saveSnapshot = async () => {
    setMessage(''); setError('');
    try {
      const res = await api.post('/reports/snapshots', { from: start, to: nextDay(end) });
      setMessage(`Saved ${res.data.data.saved} utilization snapshots for ${res.data.data.periodStart} → ${res.data.data.periodEnd}.`);
    } catch (e) { setError(errorMessage(e)); }
  };

  const downloadCsv = () => {
    const header = ['Resource', 'Type', 'Booked reservations', 'Booked minutes', 'Available minutes', 'Utilization %', 'Cancellations', 'No-shows'];
    const rows = utilization.map((r) => [r.ResourceName, r.ResourceType, r.BookedReservations, r.BookedMinutes, r.AvailableMinutes, r.UtilizationPercent ?? '', r.CancellationCount, r.NoShowCount]);
    const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = `utilization-${start}_${end}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const totals = summary?.totals;
  const daily: any[] = summary?.daily || [];
  const maxDaily = Math.max(1, ...daily.map((d) => Number(d.Booked) + Number(d.Cancelled) + Number(d.NoShows)));
  const maxPopular = Math.max(1, ...popular.map((p) => Number(p.ReservationCount)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Reports & analytics</h1>
          <p className="text-sm text-slate-500">Utilization, demand, cancellations and no-shows</p>
        </div>
        <div className="flex items-end gap-2">
          <Input label="From" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Input label="To" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium ${tab === t.key ? 'border-b-2 border-navy-700 text-navy-700' : 'text-slate-500 hover:text-slate-800'}`}>{t.label}</button>
        ))}
      </div>

      <ErrorBox message={error} />
      {message && <p className="text-sm text-emerald-700">{message}</p>}

      {loading ? <Spinner /> : (
        <>
          {tab === 'overview' && totals && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
                <Stat label="Reservations" value={totals.TotalReservations} />
                <Stat label="Booked" value={totals.BookedReservations} hint="approved, checked-in, completed" />
                <Stat label="Cancellations" value={totals.Cancellations} />
                <Stat label="No-shows" value={totals.NoShows} />
                <Stat label="Pending" value={totals.PendingApprovals} hint="awaiting approval" />
                <Stat label="Active users" value={totals.ActiveUsers} />
                <Stat label="Avg utilization" value={summary.averageUtilizationPercent == null ? '—' : `${summary.averageUtilizationPercent}%`} />
              </div>
              <Card title="Reservations per day">
                {daily.length === 0 ? <EmptyState title="No reservations in this period" /> : (
                  <>
                    <div className="flex h-44 items-end gap-1 overflow-x-auto">
                      {daily.map((d) => {
                        const booked = Number(d.Booked), cancelled = Number(d.Cancelled), noShow = Number(d.NoShows);
                        const scale = 100 / maxDaily;
                        return (
                          <div key={d.Day} className="flex min-w-[14px] flex-1 flex-col justify-end" title={`${d.Day}: ${booked} booked, ${cancelled} cancelled, ${noShow} no-show`}>
                            <div className="bg-red-400" style={{ height: `${noShow * scale}%` }} />
                            <div className="bg-amber-400" style={{ height: `${cancelled * scale}%` }} />
                            <div className="bg-navy-700" style={{ height: `${booked * scale}%` }} />
                            <span className="mt-1 text-center text-[10px] text-slate-400">{d.Day.slice(8)}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex gap-4 text-xs text-slate-500">
                      <span><span className="mr-1 inline-block h-2 w-2 bg-navy-700" />Booked</span>
                      <span><span className="mr-1 inline-block h-2 w-2 bg-amber-400" />Cancelled</span>
                      <span><span className="mr-1 inline-block h-2 w-2 bg-red-400" />No-show</span>
                    </div>
                  </>
                )}
              </Card>
            </div>
          )}

          {tab === 'utilization' && (
            <Card title="Utilization by resource" actions={<div className="flex gap-2"><Button variant="secondary" onClick={downloadCsv} disabled={!utilization.length}>Download CSV</Button><Button onClick={saveSnapshot} disabled={!utilization.length}>Save snapshot</Button></div>}>
              {utilization.length === 0 ? <EmptyState title="No resources" /> : (
                <Table head={['Resource', 'Type', 'Booked', 'Hours booked', 'Hours available', 'Utilization', 'Cancels', 'No-shows']}>
                  {utilization.map((r) => (
                    <tr key={r.ResourceID} className="border-t border-slate-100">
                      <td className="py-2 pr-3 font-medium">{r.ResourceName}</td>
                      <td className="pr-3"><Badge>{r.ResourceType}</Badge></td>
                      <td className="pr-3">{r.BookedReservations}</td>
                      <td className="pr-3">{hours(r.BookedMinutes)}</td>
                      <td className="pr-3">{hours(r.AvailableMinutes)}</td>
                      <td className="w-40 pr-3">{r.UtilizationPercent == null ? <span className="text-slate-400">no hours set</span> : <div className="flex items-center gap-2"><Bar percent={Number(r.UtilizationPercent)} /><span className="w-12 text-xs">{r.UtilizationPercent}%</span></div>}</td>
                      <td className="pr-3">{r.CancellationCount}</td>
                      <td>{r.NoShowCount}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          )}

          {tab === 'popular' && (
            <Card title="Most frequently booked resources" actions={<Select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{[5, 10, 20].map((n) => <option key={n} value={n}>Top {n}</option>)}</Select>}>
              {popular.length === 0 ? <EmptyState title="No bookings in this period" /> : (
                <ul className="space-y-3">
                  {popular.map((p, i) => (
                    <li key={p.ResourceID}>
                      <div className="flex justify-between text-sm"><span className="font-medium">{i + 1}. {p.ResourceName}</span><span className="text-slate-500">{p.ReservationCount} bookings · {hours(p.BookedMinutes)}</span></div>
                      <Bar percent={(Number(p.ReservationCount) / maxPopular) * 100} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === 'cancellations' && (
            <div className="grid gap-6 xl:grid-cols-2">
              <Card title="Cancellations by resource">
                {cancellations.byResource.length === 0 ? <EmptyState title="No cancellations" /> : (
                  <Table head={['Resource', 'Cancelled', 'Total', 'Rate']}>
                    {cancellations.byResource.map((r: any) => (
                      <tr key={r.ResourceID} className="border-t border-slate-100"><td className="py-2 pr-3 font-medium">{r.ResourceName}</td><td className="pr-3">{r.CancellationCount}</td><td className="pr-3">{r.TotalReservations}</td><td>{r.CancellationRate}%</td></tr>
                    ))}
                  </Table>
                )}
              </Card>
              <Card title="Recent cancellations">
                {cancellations.recent.length === 0 ? <EmptyState title="Nothing to show" /> : (
                  <Table head={['Reservation', 'Resource', 'User', 'Reason']}>
                    {cancellations.recent.map((r: any) => (
                      <tr key={r.ReservationCode} className="border-t border-slate-100"><td className="py-2 pr-3">{r.ReservationCode}</td><td className="pr-3">{r.ResourceName}</td><td className="pr-3">{r.UserName}</td><td className="text-slate-500">{r.CancellationReason || '—'}</td></tr>
                    ))}
                  </Table>
                )}
              </Card>
            </div>
          )}

          {tab === 'noshows' && (
            <div className="grid gap-6 xl:grid-cols-2">
              <Card title="No-shows by resource">
                {noShows.byResource.length === 0 ? <EmptyState title="No no-shows" /> : (
                  <Table head={['Resource', 'No-shows', 'Total', 'Rate']}>
                    {noShows.byResource.map((r: any) => (
                      <tr key={r.ResourceID} className="border-t border-slate-100"><td className="py-2 pr-3 font-medium">{r.ResourceName}</td><td className="pr-3">{r.NoShowCount}</td><td className="pr-3">{r.TotalReservations}</td><td>{r.NoShowRate}%</td></tr>
                    ))}
                  </Table>
                )}
              </Card>
              <Card title="Users with most no-shows">
                {noShows.byUser.length === 0 ? <EmptyState title="Nothing to show" /> : (
                  <Table head={['User', 'Email', 'No-shows']}>
                    {noShows.byUser.map((u: any) => (
                      <tr key={u.UserID} className="border-t border-slate-100"><td className="py-2 pr-3 font-medium">{u.UserName}</td><td className="pr-3 text-slate-500">{u.Email}</td><td>{u.NoShowCount}</td></tr>
                    ))}
                  </Table>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}