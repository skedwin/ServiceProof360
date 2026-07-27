import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';

type TechOption = { id: number; name: string; email: string; open_jobs?: number };

export default function TicketShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const [ticket, setTicket] = useState<any>(null);
  const [technicians, setTechnicians] = useState<TechOption[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [assignmentMode, setAssignmentMode] = useState<'auto' | 'manual'>('auto');
  const [technicianId, setTechnicianId] = useState('');
  const [createJobCard, setCreateJobCard] = useState(true);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    status: 'open',
  });

  const load = () => {
    api
      .get(`/api/tickets/${id}`)
      .then((res) => {
        const t = res.data.ticket;
        setTicket(t);
        setEditForm({
          title: t.title || '',
          description: t.description || '',
          priority: t.priority || 'medium',
          status: t.status || 'open',
        });
      })
      .catch(() => setError('Unable to load ticket.'));
  };

  useEffect(load, [id]);

  useEffect(() => {
    if (!can('manage tickets')) return;
    api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
  }, [can]);

  const assign = async () => {
    if (assignmentMode === 'manual' && !technicianId) {
      setError('Select a technician.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.put(`/api/tickets/${id}`, {
        assignment_mode: assignmentMode,
        assigned_to: assignmentMode === 'manual' ? Number(technicianId) : null,
        create_job_card: createJobCard,
      });
      setMessage('Assignment saved.');
      load();
      api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to assign technician.');
    } finally {
      setBusy(false);
    }
  };

  const saveTicket = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.put(`/api/tickets/${id}`, editForm);
      setMessage('Ticket updated.');
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to update ticket.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status: string) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.put(`/api/tickets/${id}`, { status });
      setMessage(`Ticket marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to change status.');
    } finally {
      setBusy(false);
    }
  };

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/tickets', title: 'Tickets' },
    { title: ticket?.ticket_number || 'Ticket' },
  ];

  return (
    <>
      <BreadcrumbComp title={ticket?.ticket_number || 'Ticket Detail'} items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}
      {ticket && (
        <div className="grid gap-6 xl:grid-cols-3">
          <CardBox className="xl:col-span-2 space-y-4">
            <div>
              <h2 className="text-xl font-semibold">{ticket.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{ticket.description || 'No description'}</p>
            </div>
            {can('manage tickets') && !['closed', 'cancelled'].includes(ticket.status) && (
              <form className="grid gap-3 rounded-lg border p-3 md:grid-cols-2" onSubmit={saveTicket}>
                <div className="md:col-span-2">
                  <Label>Title</Label>
                  <Input className="mt-1.5" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} required />
                </div>
                <div className="md:col-span-2">
                  <Label>Description</Label>
                  <textarea className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" rows={2} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                </div>
                <div>
                  <Label>Priority</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={busy}>Save</Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setStatus('resolved')}>Resolve</Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setStatus('cancelled')}>Cancel</Button>
                </div>
              </form>
            )}
            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-muted-foreground">Priority</p>
                <p className="font-medium capitalize">{ticket.priority}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p className="font-medium capitalize">{ticket.status.replace(/_/g, ' ')}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Asset</p>
                <p className="font-medium">
                  {ticket.asset ? (
                    <Link className="text-primary hover:underline" to={`/assets/${ticket.asset.id}`}>
                      {ticket.asset.asset_tag}
                    </Link>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Assignee</p>
                <p className="font-medium">{ticket.assignee?.name || 'Unassigned'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Contract</p>
                <p className="font-medium">{ticket.contract?.contract_number || '—'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Fault Category</p>
                <p className="font-medium">{ticket.fault_category || '—'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">SLA</p>
                <p className="font-medium">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      ticket.sla?.status === 'breached'
                        ? 'bg-rose-100 text-rose-800'
                        : ticket.sla?.status === 'due_soon'
                          ? 'bg-amber-100 text-amber-800'
                          : ticket.sla?.status === 'on_track'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {ticket.sla?.label || 'N/A'}
                  </span>
                  {ticket.sla?.due_at && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Due {ticket.sla.due_at}
                      {typeof ticket.sla.hours_remaining === 'number'
                        ? ` · ${ticket.sla.hours_remaining}h`
                        : ''}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </CardBox>

          <div className="space-y-6">
            <CardBox className="space-y-3">
              <h3 className="font-semibold">Job Card</h3>
              {ticket.job_card ? (
                <>
                  <p className="text-sm">
                    <span className="text-muted-foreground">Number:</span>{' '}
                    <Link className="text-primary hover:underline" to={`/job-cards/${ticket.job_card.id}`}>
                      {ticket.job_card.job_number}
                    </Link>
                  </p>
                  <p className="text-sm capitalize">
                    <span className="text-muted-foreground">Status:</span>{' '}
                    {ticket.job_card.status.replace(/_/g, ' ')}
                  </p>
                  <p className="text-sm">
                    <span className="text-muted-foreground">Technician:</span>{' '}
                    {ticket.job_card.technician?.name || ticket.assignee?.name || '—'}
                  </p>
                  <Button asChild>
                    <Link to={`/job-cards/${ticket.job_card.id}`}>Open Job Card</Link>
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No job card linked yet.</p>
              )}
            </CardBox>

            {can('manage tickets') && !['closed', 'cancelled', 'resolved'].includes(ticket.status) && (
              <CardBox className="space-y-3">
                <h3 className="font-semibold">
                  {ticket.assigned_to ? 'Reassign Technician' : 'Assign Technician'}
                </h3>
                <div>
                  <Label>Mode</Label>
                  <select
                    className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    value={assignmentMode}
                    onChange={(e) => setAssignmentMode(e.target.value as 'auto' | 'manual')}
                  >
                    <option value="auto">Auto — least open jobs</option>
                    <option value="manual">Manual — pick technician</option>
                  </select>
                </div>
                <div>
                  <Label>Technician</Label>
                  <select
                    className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    value={technicianId}
                    onChange={(e) => setTechnicianId(e.target.value)}
                    disabled={assignmentMode !== 'manual'}
                  >
                    <option value="">Select technician</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} — {t.open_jobs ?? 0} open jobs
                      </option>
                    ))}
                  </select>
                </div>
                {!ticket.job_card && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={createJobCard}
                      onChange={(e) => setCreateJobCard(e.target.checked)}
                    />
                    Create job card on assign
                  </label>
                )}
                <Button onClick={assign} disabled={busy}>
                  {busy ? 'Saving...' : ticket.assigned_to ? 'Reassign' : 'Assign'}
                </Button>
              </CardBox>
            )}
          </div>
        </div>
      )}
    </>
  );
}
