import { FormEvent, useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, EmptyState, ErrorBox, FieldGrid, Input, Spinner } from '../components/ui';

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ firstName: '', lastName: '', phoneNumber: '' });
  const [trainings, setTrainings] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setForm({ firstName: user.firstName, lastName: user.lastName, phoneNumber: user.phoneNumber || '' });
    Promise.all([api.get(`/trainings/users/${user.userId}`), api.get('/notifications')])
      .then(([t, n]) => { setTrainings(t.data.data); setNotifications(n.data.data); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [user]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setNotice('');
    try { await api.patch('/auth/me', form); await refresh(); setNotice('Profile updated.'); }
    catch (err) { setError(errorMessage(err)); }
  };

  const markRead = async (id: number) => {
    try { await api.patch(`/notifications/${id}/read`); setNotifications(notifications.map((n) => n.NotificationID === id ? { ...n, ReadAt: new Date().toISOString() } : n)); }
    catch (e) { setError(errorMessage(e)); }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">Profile</h1><p className="text-sm text-slate-500">{user?.email} • {user?.roles.join(', ')}</p></div>
      <ErrorBox message={error} />
      {notice && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Account details">
          <form onSubmit={save} className="space-y-4">
            <FieldGrid>
              <Input label="First name" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              <Input label="Last name" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </FieldGrid>
            <Input label="Phone" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
            <Button type="submit">Save profile</Button>
          </form>
        </Card>
        <Card title="Training status">
          {trainings.length === 0 ? <EmptyState title="No trainings" message="Completed trainings will appear here." /> : (
            <ul className="space-y-2 text-sm">{trainings.map((t) => <li key={t.UserTrainingID} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"><div><p className="font-medium">{t.TrainingName}</p><p className="text-xs text-slate-400">Completed {new Date(t.CompletedAt).toLocaleDateString()}{t.ExpiresAt ? ` • Expires ${new Date(t.ExpiresAt).toLocaleDateString()}` : ''}</p></div>{Number(t.IsCurrent) ? <Badge tone="green">Current</Badge> : <Badge tone="red">Expired</Badge>}</li>)}</ul>
          )}
        </Card>
      </div>
      <Card title="Notifications">
        {notifications.length === 0 ? <EmptyState title="No notifications" /> : (
          <ul className="space-y-2 text-sm">{notifications.map((n) => <li key={n.NotificationID} className={`flex items-center justify-between rounded-lg border px-3 py-2 ${n.ReadAt ? 'border-slate-100' : 'border-sky-200 bg-sky-50'}`}><div><p className="font-medium">{n.Title}</p><p className="text-xs text-slate-500">{n.Message}</p></div>{!n.ReadAt && <Button variant="ghost" onClick={() => markRead(n.NotificationID)}>Mark read</Button>}</li>)}</ul>
        )}
      </Card>
    </div>
  );
}
