import { FormEvent, useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, FieldGrid, Input, Spinner } from '../components/ui';

export function WaitlistPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ resourceId: '', start: '', end: '' });
  const [resources, setResources] = useState<any[]>([]);

  const load = () => {
    setLoading(true); setError('');
    api.get('/waitlists/my').then((r) => setRows(r.data.data)).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    api.get('/resources', { params: { pageSize: 100, isActive: true, resourceType: undefined } }).then((r) => setResources(r.data.data)).catch(() => {});
  }, []);

  const join = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    try {
      await api.post('/waitlists/join', { resourceId: Number(form.resourceId), startDateTime: new Date(form.start).toISOString(), endDateTime: new Date(form.end).toISOString() });
      setForm({ resourceId: '', start: '', end: '' }); load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const respond = async (entryId: number, decision: 'ACCEPTED' | 'DECLINED') => {
    try { await api.post(`/waitlists/entries/${entryId}/respond`, { decision }); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const leave = async (entryId: number) => {
    try { await api.delete(`/waitlists/entries/${entryId}`); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">Waitlist</h1><p className="text-sm text-slate-500">Join queues for fully booked resources and respond to offers</p></div>
      <Card title="Join a waitlist">
        <form onSubmit={join} className="grid gap-3 md:grid-cols-4">
          <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" required value={form.resourceId} onChange={(e) => setForm({ ...form, resourceId: e.target.value })}>
            <option value="">Select resource</option>{resources.filter((r) => r.ResourceType !== 'BUILDING').map((r) => <option key={r.ResourceID} value={r.ResourceID}>{r.ResourceName}</option>)}
          </select>
          <Input type="datetime-local" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          <Input type="datetime-local" required value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
          <Button type="submit">Join</Button>
        </form>
      </Card>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No waitlist entries" /> : (
        <div className="space-y-3">{rows.map((row) => (
          <Card key={row.WaitlistEntryID} title={`${row.ResourceName} — ${new Date(row.DesiredStartDateTime).toLocaleString()}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-slate-600">Queue position {row.QueuePosition} • Joined {new Date(row.JoinedAt).toLocaleString()}</div>
              <div className="flex items-center gap-2"><Badge tone={row.Status === 'OFFERED' ? 'amber' : row.Status === 'ACCEPTED' ? 'green' : 'slate'}>{row.Status}</Badge>
                {row.Status === 'OFFERED' && <><Button onClick={() => respond(row.WaitlistEntryID, 'ACCEPTED')}>Accept</Button><Button variant="secondary" onClick={() => respond(row.WaitlistEntryID, 'DECLINED')}>Decline</Button></>}
                {['WAITING', 'OFFERED'].includes(row.Status) && <Button variant="ghost" onClick={() => leave(row.WaitlistEntryID)}>Leave</Button>}
              </div>
            </div>
          </Card>
        ))}</div>
      )}
    </div>
  );
}
