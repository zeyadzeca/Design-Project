import { AvailabilityCalendar } from '../components/AvailabilityCalendar';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ResourceDetails, ResourceNode } from '../types';
import { Badge, Button, Card, EmptyState, ErrorBox, FieldGrid, Input, Select, Spinner, Textarea } from '../components/ui';

function flatten(nodes: ResourceNode[]): ResourceNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children || [])]);
}

function fmtTime(value?: string | null): string {
  if (!value) return '—';
  return value.length > 5 ? value.slice(11, 16) : value.slice(0, 5);
}

function TreeNode({ node, depth = 0 }: { node: ResourceNode; depth?: number }) {
  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <Link className="block rounded px-2 py-1 text-sm hover:bg-slate-100" to={`/resources/${node.ResourceID}`}>
        <span className="font-medium">{node.ResourceName}</span> <span className="text-xs text-slate-400">{node.ResourceCode}</span>
      </Link>
      {(node.children || []).map((child) => <TreeNode key={child.ResourceID} node={child} depth={depth + 1} />)}
    </div>
  );
}

export function ResourceCatalogPage() {
  const { hasPermission } = useAuth();
  const [tree, setTree] = useState<ResourceNode[]>([]);
  const [rows, setRows] = useState<ResourceNode[]>([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ search: '', resourceType: '', isAccessible: '', isActive: 'true', availableFrom: '', availableTo: '', capacityMin: '', page: 1 });  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/resources/tree').then((r) => setTree(r.data.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    setLoading(true); setError('');
    const params: Record<string, unknown> = { page: filters.page, pageSize: 12, sortBy: 'resourceName' };
    if (filters.search) params.search = filters.search;
    if (filters.resourceType) params.resourceType = filters.resourceType;
    if (filters.isAccessible) params.isAccessible = filters.isAccessible === 'true';
    if (filters.isActive) params.isActive = filters.isActive === 'true';
    if (filters.availableFrom && filters.availableTo) {
      params.availableFrom = new Date(filters.availableFrom).toISOString();
      params.availableTo = new Date(filters.availableTo).toISOString();
    }
    if (filters.capacityMin) params.capacityMin = Number(filters.capacityMin);
    api.get('/resources', { params }).then((r) => { setRows(r.data.data); setTotal(r.data.meta?.total || 0); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [filters]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-navy-900">Resource catalog</h1><p className="text-sm text-slate-500">Browse buildings, rooms, and equipment</p></div>
        {hasPermission('resources.create') && <Link to="/resources/manage"><Button>Manage resources</Button></Link>}
      </div>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card title="Hierarchy">
          {tree.length === 0 ? <EmptyState title="No resources" /> : tree.map((node) => <TreeNode key={node.ResourceID} node={node} />)}
        </Card>
        <div className="space-y-4">
          <Card>
            <div className="grid gap-3 sm:grid-cols-5">
              <Input placeholder="Search name/code" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })} />
              <Select value={filters.resourceType} onChange={(e) => setFilters({ ...filters, resourceType: e.target.value, page: 1 })}>
                <option value="">All types</option><option value="BUILDING">Building</option><option value="ROOM">Room</option><option value="EQUIPMENT">Equipment</option>
              </Select>
              <Select value={filters.isAccessible} onChange={(e) => setFilters({ ...filters, isAccessible: e.target.value, page: 1 })}>
                <option value="">Accessibility</option><option value="true">Accessible</option><option value="false">Not accessible</option>
              </Select>
              <Select value={filters.isActive} onChange={(e) => setFilters({ ...filters, isActive: e.target.value, page: 1 })}>
                <option value="true">Active</option><option value="false">Inactive</option><option value="">All statuses</option>
              </Select>
              <Button variant="secondary" onClick={() => setFilters({ search: '', resourceType: '', isAccessible: '', isActive: 'true', availableFrom: '', availableTo: '', capacityMin: '', page: 1 })}>Reset</Button>
              <Input label="Free from" type="datetime-local" value={filters.availableFrom} onChange={(e) => setFilters({ ...filters, availableFrom: e.target.value, page: 1 })} />
              <Input label="Free until" type="datetime-local" value={filters.availableTo} onChange={(e) => setFilters({ ...filters, availableTo: e.target.value, page: 1 })} />
              <Input label="Min capacity" type="number" min={1} value={filters.capacityMin} onChange={(e) => setFilters({ ...filters, capacityMin: e.target.value, page: 1 })} />            </div>
          </Card>
          <ErrorBox message={error} />
          {loading ? <Spinner /> : rows.length === 0 ? <EmptyState title="No resources match" /> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((resource) => (
                <Link key={resource.ResourceID} to={`/resources/${resource.ResourceID}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-navy-300">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-semibold text-navy-900">{resource.ResourceName}</p><p className="text-xs text-slate-400">{resource.ResourceCode}</p></div>
                    <Badge tone={resource.ResourceType === 'BUILDING' ? 'blue' : resource.ResourceType === 'ROOM' ? 'green' : 'amber'}>{resource.ResourceType}</Badge>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-slate-600">{resource.Description || 'No description'}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
                    {resource.Capacity && <span>Capacity {resource.Capacity}</span>}
                    {resource.IsAccessible && <span>Accessible</span>}
                    {!resource.IsActive && <Badge tone="red">Inactive</Badge>}
                  </div>
                </Link>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>{total} resources</span>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</Button>
              <Button variant="secondary" disabled={rows.length < 12} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResourceDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [resource, setResource] = useState<ResourceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState({ start: '', end: '', attendeeCount: 1, purpose: '' });
  const [availability, setAvailability] = useState<any>(null);

  const load = () => {
    setLoading(true); setError('');
    api.get(`/resources/${id}`).then((r) => setResource(r.data.data)).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [id]);

  const checkAvailability = async () => {
    setError(''); setNotice('');
    try {
      const r = await api.get('/reservations/availability', { params: { resourceId: id, startDateTime: new Date(booking.start).toISOString(), endDateTime: new Date(booking.end).toISOString() } });
      setAvailability(r.data.data);
    } catch (e) { setError(errorMessage(e)); }
  };

  const submitReservation = async () => {
    setError(''); setNotice('');
    try {
      await api.post('/reservations', { resourceId: Number(id), startDateTime: new Date(booking.start).toISOString(), endDateTime: new Date(booking.end).toISOString(), attendeeCount: booking.attendeeCount, purpose: booking.purpose || null });
      setNotice('Reservation submitted successfully.');
      setBooking({ start: '', end: '', attendeeCount: 1, purpose: '' });
      setAvailability(null);
    } catch (e) {
      const ax = e as any;
      setError(ax.response?.data?.error?.details?.reasons?.join(' ') || errorMessage(e));
    }
  };

  const joinWaitlist = async () => {
    setError(''); setNotice('');
    try {
      await api.post('/waitlists/join', { resourceId: Number(id), startDateTime: new Date(booking.start).toISOString(), endDateTime: new Date(booking.end).toISOString() });
      setNotice('Joined waitlist.');
    } catch (e) { setError(errorMessage(e)); }
  };

  if (loading) return <Spinner />;
  if (!resource) return <ErrorBox message={error} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><Button variant="ghost" onClick={() => navigate('/resources')}>← Back</Button><h1 className="text-2xl font-bold text-navy-900">{resource.ResourceName}</h1><p className="text-sm text-slate-500">{resource.ResourceCode} • {resource.ResourceType}</p></div>
        <Badge tone={resource.ResourceType === 'BUILDING' ? 'blue' : 'green'}>{resource.ResourceType}</Badge>
      </div>
      <ErrorBox message={error} />
      {notice && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Details">
            <p className="text-sm text-slate-600">{resource.Description || 'No description'}</p>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div><p className="text-slate-400">Capacity</p><p className="font-medium">{resource.Capacity || '—'}</p></div>
              <div><p className="text-slate-400">Location</p><p className="font-medium">{resource.LocationDescription || '—'}</p></div>
              <div><p className="text-slate-400">Accessible</p><p className="font-medium">{resource.IsAccessible ? 'Yes' : 'No'}</p></div>
            </div>
          </Card>
          <Card title="Features">
            {(resource.features || []).length === 0 ? <EmptyState title="No features" /> : (
              <div className="flex flex-wrap gap-2">{resource.features!.map((f) => <Badge key={f.ResourceFeatureID} tone="blue">{f.FeatureName}{f.FeatureValue ? `: ${f.FeatureValue}` : ''}</Badge>)}</div>
            )}
          </Card>
          <Card title="Operating hours">
            {(resource.operatingHours || []).length === 0 ? <EmptyState title="No operating hours configured" /> : (
              <table className="w-full text-sm"><thead><tr className="text-left text-slate-400"><th className="py-1">Day</th><th>Open</th><th>Close</th><th>Status</th></tr></thead>
                <tbody>{resource.operatingHours!.map((h) => <tr key={h.OperatingHoursID} className="border-t border-slate-100"><td className="py-2">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][h.DayOfWeek - 1]}</td><td>{fmtTime(h.OpenTime)}</td><td>{fmtTime(h.CloseTime)}</td><td>{h.IsClosed ? 'Closed' : 'Open'}</td></tr>)}</tbody></table>
            )}
          </Card>
          <Card title="Maintenance">
            {(resource.maintenance || []).length === 0 ? <EmptyState title="No upcoming maintenance" /> : (
              <ul className="space-y-2 text-sm">{resource.maintenance!.map((m) => <li key={m.MaintenancePeriodID} className="rounded-lg bg-amber-50 px-3 py-2"><span className="font-medium">{m.Reason}</span> • {new Date(m.StartDateTime).toLocaleString()} → {new Date(m.EndDateTime).toLocaleString()} <Badge tone="amber">{m.Status}</Badge></li>)}</ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          {resource.ResourceType !== 'BUILDING' && <AvailabilityCalendar resourceId={resource.ResourceID} />}
          {resource.ResourceType !== 'BUILDING' && hasPermission('reservations.create') && (
            <Card title="Make reservation">
              <div className="space-y-3">
                <Input label="Start" type="datetime-local" value={booking.start} onChange={(e) => setBooking({ ...booking, start: e.target.value })} />
                <Input label="End" type="datetime-local" value={booking.end} onChange={(e) => setBooking({ ...booking, end: e.target.value })} />
                <FieldGrid><Input label="Attendees" type="number" min={1} value={booking.attendeeCount} onChange={(e) => setBooking({ ...booking, attendeeCount: Number(e.target.value) })} /><Input label="Purpose" value={booking.purpose} onChange={(e) => setBooking({ ...booking, purpose: e.target.value })} /></FieldGrid>
                <div className="flex gap-2"><Button variant="secondary" onClick={checkAvailability} disabled={!booking.start || !booking.end}>Check</Button><Button onClick={submitReservation} disabled={!booking.start || !booking.end}>Reserve</Button></div>
                {availability && <div className="rounded-lg bg-slate-50 p-3 text-sm">{availability.available ? <Badge tone="green">Available</Badge> : <Badge tone="red">Unavailable</Badge>} {availability.bookableReason && <p className="mt-2 text-slate-600">{availability.bookableReason}</p>}</div>}
                <Button variant="ghost" className="w-full" onClick={joinWaitlist} disabled={!booking.start || !booking.end}>Join waitlist</Button>
              </div>
            </Card>
          )}
          {(resource.children || []).length > 0 && (
            <Card title="Contents">
              <ul className="space-y-2 text-sm">{resource.children!.map((child) => <li key={child.ResourceID}><Link className="text-navy-700 hover:underline" to={`/resources/${child.ResourceID}`}>{child.ResourceName}</Link> <span className="text-xs text-slate-400">{child.ResourceType}</span></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export function ResourceAdminPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<ResourceNode[]>([]);
  const [tree, setTree] = useState<ResourceNode[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [formType, setFormType] = useState('BUILDING');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const openEditor = (resource: any) => {
    setFormType(resource.resourceType || resource.ResourceType || 'BUILDING');
    setEditing(resource);
  };

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/resources', { params: { pageSize: 100, isActive: undefined } }), api.get('/resources/tree', { params: { includeInactive: 'true' } })])
      .then(([list, hierarchy]) => { setRows(list.data.data); setTree(hierarchy.data.data); })
      .catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const parentOptions = useMemo(() => {
    const wanted = formType === 'ROOM' ? 'BUILDING' : formType === 'EQUIPMENT' ? 'ROOM' : null;
    return wanted ? flatten(tree).filter((r) => r.ResourceType === wanted) : [];
  }, [tree, formType]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const type = String(form.get('resourceType'));
    const payload = {
      parentResourceId: type !== 'BUILDING' && form.get('parentResourceId') ? Number(form.get('parentResourceId')) : null,
      resourceType: type,
      resourceCode: form.get('resourceCode'),
      resourceName: form.get('resourceName'),
      description: form.get('description') || null,
      capacity: type === 'ROOM' && form.get('capacity') ? Number(form.get('capacity')) : null,
      locationDescription: form.get('locationDescription') || null,
      isAccessible: form.get('isAccessible') === 'on',
      isActive: form.get('isActive') === 'on'
    };
    try {
      if (editing?.ResourceID) await api.put(`/resources/${editing.ResourceID}`, payload);
      else await api.post('/resources', payload);
      setEditing(null); load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const toggleActive = async (resource: ResourceNode) => {
    try { await api.patch(`/resources/${resource.ResourceID}/status`, { isActive: !resource.IsActive }); load(); } catch (e) { setError(errorMessage(e)); }
  };

  if (!hasPermission('resources.create', 'resources.update')) return <ErrorBox message="You do not have permission to manage resources" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-navy-900">Resource management</h1><p className="text-sm text-slate-500">Create and maintain buildings, rooms, and equipment</p></div><Button onClick={() => openEditor({ resourceType: 'BUILDING', isAccessible: false, isActive: true })}>New resource</Button></div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : (
        <Card><div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400"><th className="py-2">Code</th><th>Name</th><th>Type</th><th>Capacity</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.ResourceID} className="border-t border-slate-100">
            <td className="py-2 font-mono text-xs">{r.ResourceCode}</td><td>{r.ResourceName}</td><td><Badge>{r.ResourceType}</Badge></td><td>{r.Capacity || '—'}</td><td>{r.IsActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
            <td className="text-right"><Button variant="ghost" onClick={() => openEditor(r)}>Edit</Button><Button variant="ghost" onClick={() => toggleActive(r)}>{r.IsActive ? 'Deactivate' : 'Activate'}</Button></td>
          </tr>)}</tbody>
        </table></div></Card>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <Card title={editing.ResourceID ? 'Edit resource' : 'New resource'}>
            <form onSubmit={save} className="w-[min(560px,90vw)] space-y-4">
              <FieldGrid>
                <Select label="Type" name="resourceType" defaultValue={editing.resourceType || editing.ResourceType} required onChange={(e) => setFormType(e.target.value)}>
                  <option value="BUILDING">Building</option><option value="ROOM">Room</option><option value="EQUIPMENT">Equipment</option>
                </Select>
                {formType !== 'BUILDING' && (
                  <Select label="Parent" name="parentResourceId" defaultValue={editing.ParentResourceID || editing.parentResourceId || ''} required>
                    <option value="">Select parent</option>{parentOptions.map((p) => <option key={p.ResourceID} value={p.ResourceID}>{p.ResourceName} ({p.ResourceType})</option>)}
                  </Select>
                )}
              </FieldGrid>
              <FieldGrid>
                <Input label="Code" name="resourceCode" defaultValue={editing.resourceCode || editing.ResourceCode} required />
                <Input label="Name" name="resourceName" defaultValue={editing.resourceName || editing.ResourceName} required />
              </FieldGrid>
              <Textarea label="Description" name="description" defaultValue={editing.description || editing.Description || ''} />
              <FieldGrid>
                {formType === 'ROOM' && <Input label="Capacity" name="capacity" type="number" min={1} required defaultValue={editing.capacity || editing.Capacity || ''} />}
                <Input label="Location" name="locationDescription" defaultValue={editing.locationDescription || editing.LocationDescription || ''} />
              </FieldGrid>
              <div className="flex gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="isAccessible" defaultChecked={editing.isAccessible ?? editing.IsAccessible} /> Accessible</label><label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={editing.isActive ?? editing.IsActive ?? true} /> Active</label></div>
              <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit">Save</Button></div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
