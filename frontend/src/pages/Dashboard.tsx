import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Card, ErrorBox, Spinner } from '../components/ui';

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.get('/resources', { params: { pageSize: 1 } }),
      api.get('/reservations/my', { params: { pageSize: 1 } }),
      user?.permissions.includes('approvals.view') ? api.get('/approvals/pending', { params: { pageSize: 1 } }) : Promise.resolve(null)
    ]).then(([resources, reservations, approvals]) => {
      setStats({
        resources: resources.status === 'fulfilled' ? resources.value.data.meta?.total || 0 : 0,
        reservations: reservations.status === 'fulfilled' ? reservations.value.data.meta?.total || 0 : 0,
        approvals: approvals.status === 'fulfilled' && approvals.value ? approvals.value.data.meta?.total || 0 : 0
      });
      const failed = [resources, reservations, approvals].find((r) => r.status === 'rejected');
      if (failed?.status === 'rejected') setError(errorMessage(failed.reason));
    }).finally(() => setLoading(false));
  }, [user]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Welcome, {user?.firstName}</h1>
        <p className="text-sm text-slate-500">Role: <Badge tone="blue">{user?.roles.join(', ')}</Badge></p>
      </div>
      <ErrorBox message={error} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card title="Resources"><p className="text-3xl font-bold text-navy-900">{stats.resources ?? 0}</p><p className="text-sm text-slate-500">Active catalog items</p></Card>
        <Card title="My reservations"><p className="text-3xl font-bold text-navy-900">{stats.reservations ?? 0}</p><p className="text-sm text-slate-500">Total reservations</p></Card>
        <Card title="Pending approvals"><p className="text-3xl font-bold text-navy-900">{stats.approvals ?? 0}</p><p className="text-sm text-slate-500">Items awaiting decision</p></Card>
      </div>
    </div>
  );
}
