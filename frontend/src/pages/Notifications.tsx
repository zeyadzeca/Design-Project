import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, Spinner } from '../components/ui';

const channelTone = (channel: string) => (channel === 'EMAIL' ? 'slate' : channel === 'SMS' ? 'amber' : 'blue');

export function NotificationsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const load = () => {
    setLoading(true); setError('');
    api.get('/notifications', { params: { unreadOnly } })
      .then((r) => setRows(r.data.data))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, [unreadOnly]);

  const changed = () => window.dispatchEvent(new Event('notifications:changed'));

  const markRead = async (id: number) => {
    try { await api.patch(`/notifications/${id}/read`); load(); changed(); }
    catch (e) { setError(errorMessage(e)); }
  };

  const markAllRead = async () => {
    try { await api.patch('/notifications/read-all'); load(); changed(); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Notifications</h1>
          <p className="text-sm text-slate-500">Notification history across in-app, email and SMS channels</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only
          </label>
          <Button variant="secondary" onClick={markAllRead}>Mark all read</Button>
        </div>
      </div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No notifications" /> : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.NotificationID}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className={`text-sm ${row.ReadAt ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>{row.Title}</p>
                    <Badge tone={channelTone(row.Channel)}>{row.Channel}</Badge>
                    {!row.ReadAt && <Badge tone="red">New</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{row.Message}</p>
                  <p className="mt-1 text-xs text-slate-400">{new Date(row.CreatedAt).toLocaleString()}</p>
                </div>
                {!row.ReadAt && <Button variant="ghost" onClick={() => markRead(row.NotificationID)}>Mark read</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}