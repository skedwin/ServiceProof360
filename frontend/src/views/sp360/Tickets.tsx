import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';
import TablePagination, { PageMeta } from 'src/components/shared/TablePagination';

type Ticket = {
  id: number;
  ticket_number: string;
  title: string;
  priority: string;
  status: string;
  type: string;
  asset?: { id: number; asset_tag: string } | null;
  assignee?: { id: number; name: string } | null;
  job_card?: { id: number; job_number: string; status: string } | null;
  sla?: { status: string; label: string; hours_remaining?: number | null };
};

type AssetOption = { id: number; asset_tag: string; serial_number: string };
type TechOption = { id: number; name: string; email: string; open_jobs?: number; open_tickets?: number };

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Tickets' }];
const PER_PAGE = 10;

export default function Tickets() {
  const { can } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [technicians, setTechnicians] = useState<TechOption[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [slaFilter, setSlaFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    asset_id: '',
    title: '',
    description: '',
    priority: 'medium',
    assignment_mode: 'auto',
    assigned_to: '',
    create_job_card: true,
  });

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/tickets', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
          sla: slaFilter || undefined,
          per_page: PER_PAGE,
          page: pageNum,
        },
      })
      .then((res) => {
        setTickets(res.data.data || []);
        setPageMeta({
          current_page: res.data.current_page ?? pageNum,
          last_page: res.data.last_page ?? 1,
          per_page: res.data.per_page ?? PER_PAGE,
          total: res.data.total ?? 0,
          from: res.data.from,
          to: res.data.to,
        });
      })
      .catch(() => setError('Unable to load tickets.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sla = params.get('sla');
    if (sla) setSlaFilter(sla);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, slaFilter]);

  useEffect(() => {
    const timer = setTimeout(() => load(page), 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter, slaFilter, page]);

  useEffect(() => {
    if (!can('manage tickets')) return;
    api.get('/api/assets', { params: { per_page: 100 } }).then((res) => setAssets(res.data.data || []));
    api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
  }, [can]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/api/tickets', {
        asset_id: Number(form.asset_id),
        title: form.title,
        description: form.description,
        priority: form.priority,
        assignment_mode: form.assignment_mode,
        assigned_to:
          form.assignment_mode === 'manual' && form.assigned_to
            ? Number(form.assigned_to)
            : null,
        create_job_card: form.create_job_card,
      });
      setShowForm(false);
      setForm({
        asset_id: '',
        title: '',
        description: '',
        priority: 'medium',
        assignment_mode: 'auto',
        assigned_to: '',
        create_job_card: true,
      });
      setPage(1);
      load(1);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create ticket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Corrective Tickets" items={BCrumb} />
      <div className="space-y-6">
        <CardBox>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Service Tickets</h2>
              <p className="text-sm text-muted-foreground">
                Fault reports linked to contract-covered assets.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input
                className="sm:max-w-xs"
                placeholder="Search tickets..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="rounded-md border bg-background px-3 py-2 text-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="open">Open</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                className="rounded-md border bg-background px-3 py-2 text-sm"
                value={slaFilter}
                onChange={(e) => setSlaFilter(e.target.value)}
              >
                <option value="">All SLA</option>
                <option value="breached">Breached</option>
                <option value="due_soon">Due soon</option>
                <option value="on_track">On track</option>
              </select>
              {can('manage tickets') && (
                <Button onClick={() => setShowForm((v) => !v)}>
                  {showForm ? 'Close' : 'New Ticket'}
                </Button>
              )}
            </div>
          </div>

          {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

          {showForm && (
            <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onCreate}>
              <div className="md:col-span-2">
                <Label>Asset</Label>
                <select
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.asset_id}
                  onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
                  required
                >
                  <option value="">Select asset</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.asset_tag} — {a.serial_number}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <Label>Title</Label>
                <Input
                  className="mt-1.5"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="md:col-span-2">
                <Label>Description</Label>
                <textarea
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div>
                <Label>Priority</Label>
                <select
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <Label>Assignment</Label>
                <select
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.assignment_mode}
                  onChange={(e) => setForm({ ...form, assignment_mode: e.target.value })}
                >
                  <option value="auto">Auto — least open jobs</option>
                  <option value="manual">Manual — pick technician</option>
                  <option value="none">Unassigned</option>
                </select>
              </div>
              <div>
                <Label>Technician</Label>
                <select
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.assigned_to}
                  onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                  disabled={form.assignment_mode !== 'manual'}
                  required={form.assignment_mode === 'manual'}
                >
                  <option value="">Select technician</option>
                  {technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.open_jobs ?? 0} open jobs
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 flex items-center gap-2">
                <input
                  id="create_job_card"
                  type="checkbox"
                  checked={form.create_job_card}
                  onChange={(e) => setForm({ ...form, create_job_card: e.target.checked })}
                />
                <Label htmlFor="create_job_card">Create job card when assigned</Label>
              </div>
              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Create Ticket'}
                </Button>
              </div>
            </form>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Asset</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Job Card</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-medium">{ticket.ticket_number}</TableCell>
                  <TableCell>{ticket.title}</TableCell>
                  <TableCell>{ticket.asset?.asset_tag || '—'}</TableCell>
                  <TableCell className="capitalize">{ticket.priority}</TableCell>
                  <TableCell>{ticket.assignee?.name || '—'}</TableCell>
                  <TableCell className="capitalize">{ticket.status.replace(/_/g, ' ')}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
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
                  </TableCell>
                  <TableCell>
                    {ticket.job_card ? (
                      <Link className="text-primary hover:underline" to={`/job-cards/${ticket.job_card.id}`}>
                        {ticket.job_card.job_number}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/tickets/${ticket.id}`}>Open</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!loading && !tickets.length && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground">
                    No tickets found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <TablePagination
            meta={pageMeta}
            disabled={loading}
            onPageChange={(next) => setPage(next)}
          />
        </CardBox>
      </div>
    </>
  );
}
