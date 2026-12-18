import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Reservation } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Select, Spinner } from '../components/ui';
export function ReservationsPage() {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () => {
    setLoading(true); setError('');
    api.get('/reservations/my', { params: { page, pageSize: 20, status: status || undefined } })
      .then((r) => { setRows(r.data.data); setTotal(r.data.meta?.total || 0); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [page, status]);

  const cancel = async (id: number) => {
    const reason = window.prompt('Cancellation reason (optional):') || '';
    try { await api.delete(`/reservations/${id}`, { data: { reason } }); setNotice('Reservation cancelled.'); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const checkIn = async (id: number) => {
    try { await api.post('/checkins', { reservationId: id }); setNotice('Checked in.'); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const noShow = async (id: number) => {
    try { await api.post(`/reservations/${id}/no-show`); setNotice('Marked as no-show.'); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  // Helper function to convert ISO string to local datetime string for input fields
  const toLocal = (iso: string) => {
  const d = new Date(iso);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [form, setForm] = useState({ start: '', end: '', attendeeCount: 1, purpose: '' });

  const startEdit = (r: Reservation) => {
    setError(''); setNotice('');
    setEditing(r);
    setForm({ start: toLocal(r.StartDateTime), end: toLocal(r.EndDateTime), attendeeCount: r.AttendeeCount, purpose: r.Purpose || '' });
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      await api.patch(`/reservations/${editing.ReservationID}`, {
        startDateTime: new Date(form.start).toISOString(),
        endDateTime: new Date(form.end).toISOString(),
        attendeeCount: form.attendeeCount,
        purpose: form.purpose
      });
      setNotice('Reservation updated.'); setEditing(null); load();
    } catch (e) { setError(errorMessage(e)); }
  };



  const complete = async (id: number) => {
    try { await api.post(`/reservations/${id}/complete`); setNotice('Reservation completed.'); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-navy-900">My reservations</h1><p className="text-sm text-slate-500">Create reservations from the resource catalog</p></div>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-48"><option value="">All statuses</option>{['PENDING_APPROVAL','APPROVED','REJECTED','CANCELLED','COMPLETED','CHECKED_IN','NO_SHOW'].map((s) => <option key={s}>{s}</option>)}</Select>
      </div>
      <ErrorBox message={error} />
      {notice && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      {editing && (
        <Card title={`Edit ${editing.ReservationCode}`}>
          <div className="grid gap-3 sm:grid-cols-4">
            <Input label="Start" type="datetime-local" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
            <Input label="End" type="datetime-local" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
            <Input label="Attendees" type="number" min={1} value={form.attendeeCount} onChange={(e) => setForm({ ...form, attendeeCount: Number(e.target.value) })} />
            <Input label="Purpose" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
          </div>
          <div className="mt-3 flex gap-2"><Button onClick={saveEdit}>Save changes</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div>
        </Card>
      )}
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No reservations" message="Browse resources to make your first reservation." /> : (
        <Card><div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400"><th className="py-2">Code</th><th>Resource</th><th>When</th><th>Purpose</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.ReservationID} className="border-t border-slate-100">
            <td className="py-2 font-mono text-xs">{r.ReservationCode}</td><td>{r.ResourceName || r.ResourceID}</td>
            <td>{new Date(r.StartDateTime).toLocaleString()} → {new Date(r.EndDateTime).toLocaleString()}</td>
            <td className="max-w-[220px] truncate">{r.Purpose || '—'}</td><td><Badge tone={r.Status === 'APPROVED' ? 'green' : r.Status === 'REJECTED' || r.Status === 'CANCELLED' ? 'red' : 'amber'}>{r.Status}</Badge></td>
            <td className="text-right space-x-1">{r.canModify && <Button variant="ghost" onClick={() => startEdit(r)}>Edit</Button>}{r.allowedTransitions?.includes('CHECKED_IN') && <Button variant="ghost" onClick={() => checkIn(r.ReservationID)}>Check in</Button>}{r.allowedTransitions?.includes('NO_SHOW') && <Button variant="ghost" onClick={() => noShow(r.ReservationID)}>No-show</Button>}{r.allowedTransitions?.includes('COMPLETED') && <Button variant="ghost" onClick={() => complete(r.ReservationID)}>Complete</Button>}{r.allowedTransitions?.includes('CANCELLED') && <Button variant="ghost" onClick={() => cancel(r.ReservationID)}>Cancel</Button>}</td>          </tr>)}</tbody>
        </table></div></Card>
      )}
      <div className="flex items-center justify-between text-sm text-slate-500"><span>{total} reservations</span><div className="flex gap-2"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="secondary" disabled={rows.length < 20} onClick={() => setPage(page + 1)}>Next</Button></div></div>
    </div>
  );
}
