import { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, Spinner, Textarea } from '../components/ui';

export function ApprovalsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comments, setComments] = useState<Record<number, string>>({});

  const load = () => {
    setLoading(true); setError('');
    api.get('/approvals/pending', { params: { pageSize: 100 } }).then((r) => setRows(r.data.data)).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const decide = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    try { await api.patch(`/approvals/${id}/decision`, { decision, comments: comments[id] || null }); load(); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">Approvals</h1><p className="text-sm text-slate-500">Review reservation requests assigned to your role</p></div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No pending approvals" /> : (
        <div className="space-y-4">{rows.map((row) => (
          <Card key={row.ApprovalStepID} title={`${row.ReservationCode} — ${row.ResourceName}`}>
            <div className="grid gap-4 md:grid-cols-3">
              <div><p className="text-xs text-slate-400">Requester</p><p className="font-medium">{row.RequesterName}</p></div>
              <div><p className="text-xs text-slate-400">When</p><p className="font-medium">{new Date(row.StartDateTime).toLocaleString()} → {new Date(row.EndDateTime).toLocaleString()}</p></div>
              <div><p className="text-xs text-slate-400">Step</p><p className="font-medium">{row.StepOrder} • {row.RequiredRoleName || 'Any'}</p></div>
            </div>
            <div className="mt-4"><Textarea placeholder="Comments (optional)" value={comments[row.ApprovalStepID] || ''} onChange={(e) => setComments({ ...comments, [row.ApprovalStepID]: e.target.value })} /></div>
            <div className="mt-4 flex gap-2"><Button onClick={() => decide(row.ApprovalStepID, 'APPROVED')}>Approve</Button><Button variant="danger" onClick={() => decide(row.ApprovalStepID, 'REJECTED')}>Reject</Button></div>
          </Card>
        ))}</div>
      )}
    </div>
  );
}
