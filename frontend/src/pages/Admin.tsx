import { FormEvent, useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Badge, Button, Card, EmptyState, ErrorBox, FieldGrid, Input, Select, Spinner, Textarea } from '../components/ui';

export function AdminPage() {
  const [tab, setTab] = useState<'users' | 'trainings' | 'eligibility'>('users');
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">Administration</h1><p className="text-sm text-slate-500">Users, roles, trainings, and eligibility rules</p></div>
      <div className="flex gap-2">{(['users', 'trainings', 'eligibility'] as const).map((t) => <Button key={t} variant={tab === t ? 'primary' : 'secondary'} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</Button>)}</div>
      {tab === 'users' && <UsersTab />}
      {tab === 'trainings' && <TrainingsTab />}
      {tab === 'eligibility' && <EligibilityTab />}
    </div>
  );
}

function UsersTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [editingRoles, setEditingRoles] = useState<any>(null);
  const [selectedRoles, setSelectedRoles] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true); setError('');
    Promise.all([api.get('/users', { params: { search, pageSize: 50 } }), api.get('/users/roles')])
      .then(([users, roleList]) => { setRows(users.data.data); setRoles(roleList.data.data); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [search]);

  const setStatus = async (user: any) => {
    try { await api.patch(`/users/${user.UserID}/status`, { isActive: !user.IsActive }); load(); } catch (e) { setError(errorMessage(e)); }
  };
  const saveRoles = async () => {
    try { await api.patch(`/users/${editingRoles.UserID}/roles`, { roleIds: selectedRoles }); setEditingRoles(null); load(); } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <Card>
      <div className="mb-4 flex gap-2"><Input placeholder="Search users" value={search} onChange={(e) => setSearch(e.target.value)} /><Button variant="secondary" onClick={load}>Refresh</Button></div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No users" /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400"><th className="py-2">Name</th><th>Email</th><th>Roles</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{rows.map((u) => <tr key={u.UserID} className="border-t border-slate-100">
            <td className="py-2">{u.FirstName} {u.LastName}</td><td>{u.Email}</td><td>{u.Roles || '—'}</td><td>{u.IsActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
            <td className="text-right space-x-1"><Button variant="ghost" onClick={() => { setEditingRoles(u); setSelectedRoles(roles.filter((r) => (u.Roles || '').includes(r.RoleName)).map((r) => r.RoleID)); }}>Roles</Button><Button variant="ghost" onClick={() => setStatus(u)}>{u.IsActive ? 'Deactivate' : 'Activate'}</Button></td>
          </tr>)}</tbody>
        </table></div>
      )}
      {editingRoles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"><Card title={`Roles for ${editingRoles.FirstName} ${editingRoles.LastName}`}>
          <div className="space-y-2">{roles.map((role) => <label key={role.RoleID} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedRoles.includes(role.RoleID)} onChange={(e) => setSelectedRoles(e.target.checked ? [...selectedRoles, role.RoleID] : selectedRoles.filter((id) => id !== role.RoleID))} />{role.RoleName}</label>)}</div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setEditingRoles(null)}>Cancel</Button><Button onClick={saveRoles}>Save</Button></div>
        </Card></div>
      )}
    </Card>
  );
}

function TrainingsTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ trainingCode: '', trainingName: '', description: '', validityMonths: '' });
  const [assign, setAssign] = useState({ userId: '', trainingId: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true); setError('');
    Promise.all([api.get('/trainings', { params: { includeInactive: true } }), api.get('/users', { params: { pageSize: 100 } })])
      .then(([t, u]) => { setRows(t.data.data); setUsers(u.data.data); }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.post('/trainings', { ...form, validityMonths: form.validityMonths ? Number(form.validityMonths) : null }); setForm({ trainingCode: '', trainingName: '', description: '', validityMonths: '' }); load(); } catch (err) { setError(errorMessage(err)); }
  };
  const assignTraining = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.post(`/trainings/users/${assign.userId}`, { trainingId: Number(assign.trainingId) }); setAssign({ userId: '', trainingId: '' }); } catch (err) { setError(errorMessage(err)); }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Training catalog">
        <ErrorBox message={error} />
        {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No trainings" /> : (
          <ul className="space-y-2 text-sm">{rows.map((t) => <li key={t.TrainingID} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"><div><p className="font-medium">{t.TrainingName}</p><p className="text-xs text-slate-400">{t.TrainingCode} • {t.ValidityMonths ? `${t.ValidityMonths} months` : 'No expiry'}</p></div>{t.IsActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</li>)}</ul>
        )}
        <form onSubmit={create} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <FieldGrid><Input placeholder="Code" required value={form.trainingCode} onChange={(e) => setForm({ ...form, trainingCode: e.target.value })} /><Input placeholder="Name" required value={form.trainingName} onChange={(e) => setForm({ ...form, trainingName: e.target.value })} /></FieldGrid>
          <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Input placeholder="Validity months" type="number" value={form.validityMonths} onChange={(e) => setForm({ ...form, validityMonths: e.target.value })} />
          <Button type="submit">Add training</Button>
        </form>
      </Card>
      <Card title="Assign completed training">
        <form onSubmit={assignTraining} className="space-y-3">
          <Select label="User" required value={assign.userId} onChange={(e) => setAssign({ ...assign, userId: e.target.value })}><option value="">Select user</option>{users.map((u) => <option key={u.UserID} value={u.UserID}>{u.FirstName} {u.LastName}</option>)}</Select>
          <Select label="Training" required value={assign.trainingId} onChange={(e) => setAssign({ ...assign, trainingId: e.target.value })}><option value="">Select training</option>{rows.filter((t) => t.IsActive).map((t) => <option key={t.TrainingID} value={t.TrainingID}>{t.TrainingName}</option>)}</Select>
          <Button type="submit">Assign</Button>
        </form>
      </Card>
    </div>
  );
}

function EligibilityTab() {
  const [rules, setRules] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [trainings, setTrainings] = useState<any[]>([]);
  const [form, setForm] = useState({ resourceId: '', trainingId: '', ruleName: '', maxBookingMinutes: '', minimumNoticeMinutes: '', maximumAdvanceDays: '', requiresApproval: false, description: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true); setError('');
    Promise.all([api.get('/eligibility/rules'), api.get('/resources', { params: { pageSize: 100 } }), api.get('/trainings')])
      .then(([r, res, t]) => { setRules(r.data.data); setResources(res.data.data); setTrainings(t.data.data); }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/eligibility/rules', { resourceId: Number(form.resourceId), trainingId: form.trainingId ? Number(form.trainingId) : null, ruleName: form.ruleName, maxBookingMinutes: form.maxBookingMinutes ? Number(form.maxBookingMinutes) : null, minimumNoticeMinutes: form.minimumNoticeMinutes ? Number(form.minimumNoticeMinutes) : null, maximumAdvanceDays: form.maximumAdvanceDays ? Number(form.maximumAdvanceDays) : null, requiresApproval: form.requiresApproval, description: form.description || null });
      setForm({ resourceId: '', trainingId: '', ruleName: '', maxBookingMinutes: '', minimumNoticeMinutes: '', maximumAdvanceDays: '', requiresApproval: false, description: '' }); load();
    } catch (err) { setError(errorMessage(err)); }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Eligibility rules">
        <ErrorBox message={error} />
        {loading ? <Spinner /> : rules.length === 0 ? <EmptyState title="No rules" /> : (
          <ul className="space-y-2 text-sm">{rules.map((rule) => <li key={rule.EligibilityRuleID} className="rounded-lg border border-slate-100 px-3 py-2"><p className="font-medium">{rule.RuleName}</p><p className="text-xs text-slate-500">{rule.ResourceName} • {rule.TrainingName || 'No training'} • max {rule.MaxBookingMinutes || '—'} min • approval {rule.RequiresApproval ? 'yes' : 'no'}</p></li>)}</ul>
        )}
      </Card>
      <Card title="Create rule">
        <form onSubmit={create} className="space-y-3">
          <Select label="Resource" required value={form.resourceId} onChange={(e) => setForm({ ...form, resourceId: e.target.value })}><option value="">Select resource</option>{resources.map((r) => <option key={r.ResourceID} value={r.ResourceID}>{r.ResourceName}</option>)}</Select>
          <Select label="Required training" value={form.trainingId} onChange={(e) => setForm({ ...form, trainingId: e.target.value })}><option value="">None</option>{trainings.map((t) => <option key={t.TrainingID} value={t.TrainingID}>{t.TrainingName}</option>)}</Select>
          <Input label="Rule name" required value={form.ruleName} onChange={(e) => setForm({ ...form, ruleName: e.target.value })} />
          <FieldGrid>
            <Input label="Max booking minutes" type="number" value={form.maxBookingMinutes} onChange={(e) => setForm({ ...form, maxBookingMinutes: e.target.value })} />
            <Input label="Min notice minutes" type="number" value={form.minimumNoticeMinutes} onChange={(e) => setForm({ ...form, minimumNoticeMinutes: e.target.value })} />
            <Input label="Max advance days" type="number" value={form.maximumAdvanceDays} onChange={(e) => setForm({ ...form, maximumAdvanceDays: e.target.value })} />
          </FieldGrid>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requiresApproval} onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })} /> Requires approval</label>
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Button type="submit">Create rule</Button>
        </form>
      </Card>
    </div>
  );
}
