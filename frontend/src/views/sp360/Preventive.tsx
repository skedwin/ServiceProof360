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
import { formatDate, toDateInput, todayInput } from 'src/lib/dates';
import { useAuth } from 'src/context/AuthContext';

type Schedule = {
  id: number;
  title: string;
  frequency: string;
  plan_frequency?: string | null;
  period_label?: string | null;
  start_date?: string;
  next_due_date: string;
  last_generated_at?: string | null;
  notes?: string | null;
  status: string;
  can_delete?: boolean;
  delete_blocked_reason?: string | null;
  contract_id?: number | null;
  default_technician_id?: number | null;
  asset?: { id: number; asset_tag: string } | null;
  contract?: { id: number; contract_number: string; title?: string } | null;
  default_technician?: { id: number; name: string } | null;
};

type ContractOption = { id: number; contract_number: string; title?: string };
type TechOption = { id: number; name: string; email: string; open_jobs?: number; open_tickets?: number };
type PeriodPreview = {
  planning_year_type: string;
  year_label: string;
  year_start: string;
  year_end: string;
  frequency: string;
  count: number;
  periods: { date: string; label: string; key: string }[];
};

const emptyForm = () => ({
  title: '',
  frequency: 'quarterly',
  contract_id: '',
  default_technician_id: '',
  start_date: todayInput(),
  next_due_date: todayInput(),
  notes: '',
  status: 'active',
});

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Preventive' }];

export default function Preventive() {
  const { can } = useAuth();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [contracts, setContracts] = useState<ContractOption[]>([]);
  const [technicians, setTechnicians] = useState<TechOption[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [assignMode, setAssignMode] = useState<'schedule' | 'auto' | 'manual'>('schedule');
  const [assignTechnicianId, setAssignTechnicianId] = useState('');
  const [createYearPlan, setCreateYearPlan] = useState(true);
  const [periodPreview, setPeriodPreview] = useState<PeriodPreview | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = () => {
    setLoading(true);
    api
      .get('/api/schedules', { params: { per_page: 50 } })
      .then((res) => setSchedules(res.data.data || []))
      .catch(() => setError('Unable to load schedules.'))
      .finally(() => setLoading(false));
  };

  const loadTechnicians = () => {
    api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
  };

  useEffect(() => {
    load();
    if (can('manage tickets')) {
      api.get('/api/contracts', { params: { per_page: 100 } }).then((res) => setContracts(res.data.data || []));
      loadTechnicians();
    }
  }, [can]);

  useEffect(() => {
    if (!showForm || editingId || !createYearPlan) {
      setPeriodPreview(null);
      return;
    }
    api
      .get('/api/schedules/year-plan/preview', { params: { frequency: form.frequency } })
      .then((res) => setPeriodPreview(res.data))
      .catch(() => setPeriodPreview(null));
  }, [showForm, editingId, createYearPlan, form.frequency]);

  const assignmentPayload = () => {
    if (assignMode === 'manual') {
      return {
        assignment_mode: 'manual' as const,
        technician_id: assignTechnicianId ? Number(assignTechnicianId) : undefined,
      };
    }
    return { assignment_mode: assignMode };
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setCreateYearPlan(true);
    setShowForm(true);
  };

  const openEdit = (schedule: Schedule) => {
    setEditingId(schedule.id);
    setCreateYearPlan(false);
    setForm({
      title: schedule.title || '',
      frequency: schedule.frequency || 'quarterly',
      contract_id: schedule.contract_id ? String(schedule.contract_id) : schedule.contract?.id ? String(schedule.contract.id) : '',
      default_technician_id: schedule.default_technician_id
        ? String(schedule.default_technician_id)
        : schedule.default_technician?.id
          ? String(schedule.default_technician.id)
          : '',
      start_date: toDateInput(schedule.start_date) || todayInput(),
      next_due_date: toDateInput(schedule.next_due_date) || todayInput(),
      notes: schedule.notes || '',
      status: schedule.status || 'active',
    });
    setShowForm(true);
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (editingId) {
        const payload = {
          title: form.title,
          frequency: form.frequency,
          contract_id: form.contract_id ? Number(form.contract_id) : null,
          default_technician_id: form.default_technician_id ? Number(form.default_technician_id) : null,
          start_date: form.start_date,
          next_due_date: form.next_due_date || form.start_date,
          notes: form.notes || null,
          status: form.status,
        };
        await api.put(`/api/schedules/${editingId}`, payload);
        setMessage('Schedule amended.');
      } else if (createYearPlan) {
        const payload = {
          title: form.title,
          frequency: form.frequency,
          contract_id: form.contract_id ? Number(form.contract_id) : null,
          default_technician_id: form.default_technician_id ? Number(form.default_technician_id) : null,
          notes: form.notes || null,
          status: form.status,
        };
        const { data } = await api.post('/api/schedules/year-plan', payload);
        setMessage(data.message);
      } else {
        const payload = {
          title: form.title,
          frequency: form.frequency,
          contract_id: form.contract_id ? Number(form.contract_id) : null,
          default_technician_id: form.default_technician_id ? Number(form.default_technician_id) : null,
          start_date: form.start_date,
          next_due_date: form.next_due_date || form.start_date,
          notes: form.notes || null,
          status: form.status,
        };
        await api.post('/api/schedules', payload);
        setMessage('Schedule created.');
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to save schedule.');
    } finally {
      setBusy(false);
    }
  };

  const generateOne = async (id: number) => {
    if (assignMode === 'manual' && !assignTechnicianId) {
      setError('Select a technician for manual assignment.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(`/api/schedules/${id}/generate`, assignmentPayload());
      setMessage(data.message);
      load();
      loadTechnicians();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Generate failed.');
    } finally {
      setBusy(false);
    }
  };

  const generateDue = async () => {
    if (assignMode === 'manual' && !assignTechnicianId) {
      setError('Select a technician for manual assignment.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/api/schedules/generate-due', assignmentPayload());
      setMessage(data.message);
      load();
      loadTechnicians();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Generate due failed.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (schedule: Schedule, status: string) => {
    setBusy(true);
    setError('');
    try {
      await api.put(`/api/schedules/${schedule.id}`, { status });
      setMessage(`Schedule marked ${status}.`);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to update schedule.');
    } finally {
      setBusy(false);
    }
  };

  const removeSchedule = async (schedule: Schedule) => {
    if (schedule.can_delete === false) {
      setError(schedule.delete_blocked_reason || 'This schedule cannot be deleted.');
      return;
    }
    if (!window.confirm(`Delete schedule "${schedule.title}"? This cannot be undone.`)) {
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.delete(`/api/schedules/${schedule.id}`);
      setMessage('Schedule deleted.');
      if (editingId === schedule.id) {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm());
      }
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to delete schedule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Preventive Maintenance" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">PM Schedules</h2>
            <p className="text-sm text-muted-foreground">
              Create, amend, pause, delete, or generate preventive tickets and job cards.
            </p>
          </div>
          <div className="flex gap-2">
            {can('manage tickets') && (
              <>
                <Button variant="outline" disabled={busy} onClick={generateDue}>
                  Generate Due
                </Button>
                <Button
                  onClick={() => {
                    if (showForm && !editingId) {
                      setShowForm(false);
                    } else {
                      openCreate();
                    }
                  }}
                >
                  {showForm && !editingId ? 'Close' : 'New Schedule'}
                </Button>
              </>
            )}
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
        {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}

        {can('manage tickets') && (
          <div className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2">
            <div>
              <Label>Assign jobs when generating</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={assignMode}
                onChange={(e) => setAssignMode(e.target.value as 'schedule' | 'auto' | 'manual')}
              >
                <option value="schedule">Schedule default (or auto by workload)</option>
                <option value="auto">Auto — least open jobs</option>
                <option value="manual">Manual — pick technician</option>
              </select>
            </div>
            <div>
              <Label>Technician {assignMode === 'manual' ? '(required)' : '(workload)'}</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={assignTechnicianId}
                onChange={(e) => setAssignTechnicianId(e.target.value)}
                disabled={assignMode !== 'manual'}
              >
                <option value="">Select technician</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name} — {tech.open_jobs ?? 0} open jobs
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {showForm && (
          <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onSave}>
            <div className="md:col-span-2">
              <h3 className="font-semibold">{editingId ? 'Amend Schedule' : 'New Schedule'}</h3>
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
            <div>
              <Label>Frequency</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="biannual">Biannual</option>
                <option value="annual">Annual</option>
              </select>
            </div>
            <div>
              <Label>Contract (optional — covers all assets under it)</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.contract_id}
                onChange={(e) => setForm({ ...form, contract_id: e.target.value })}
              >
                <option value="">All active assets</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contract_number} {c.title ? `— ${c.title}` : ''}
                  </option>
                ))}
              </select>
            </div>
            {!editingId && (
              <div className="md:col-span-2 rounded-md border bg-muted/30 p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={createYearPlan}
                    onChange={(e) => setCreateYearPlan(e.target.checked)}
                  />
                  <span>
                    <span className="font-medium">Create year plan (N periods)</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Uses organization Settings (fiscal 1 Jul–30 Jun or calendar 1 Jan–31 Dec) to create one
                      schedule per period for the current year.
                    </span>
                  </span>
                </label>
                {createYearPlan && periodPreview && (
                  <div className="mt-3">
                    <p className="text-xs text-muted-foreground">
                      {periodPreview.year_label} · {periodPreview.planning_year_type} · {periodPreview.count}{' '}
                      period(s)
                    </p>
                    <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                      {periodPreview.periods.map((p) => (
                        <li key={p.key} className="rounded border bg-background px-2 py-1">
                          {p.label} — due {formatDate(p.date)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {(!createYearPlan || editingId) && (
              <>
                <div>
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    className="mt-1.5"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    required
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    When this PM program began (historical / planning anchor). Not used to decide generation.
                  </p>
                </div>
                <div>
                  <Label>Next Due</Label>
                  <Input
                    type="date"
                    className="mt-1.5"
                    value={form.next_due_date}
                    onChange={(e) => setForm({ ...form, next_due_date: e.target.value })}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Next date tickets/jobs are generated. After Generate, this advances by frequency.
                  </p>
                </div>
              </>
            )}
            <div>
              <Label>Default Technician</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.default_technician_id}
                onChange={(e) => setForm({ ...form, default_technician_id: e.target.value })}
              >
                <option value="">Auto — least open jobs</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name} — {tech.open_jobs ?? 0} open jobs
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Status</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <Label>Notes</Label>
              <textarea
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy
                  ? 'Saving...'
                  : editingId
                    ? 'Save Amendments'
                    : createYearPlan
                      ? `Create ${periodPreview?.count ?? 'N'} Period Schedules`
                      : 'Create Schedule'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm());
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Contract / Asset</TableHead>
              <TableHead>Technician</TableHead>
              <TableHead>Next Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.map((schedule) => (
              <TableRow key={schedule.id}>
                <TableCell className="font-medium">{schedule.title}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {schedule.period_label || '—'}
                </TableCell>
                <TableCell className="capitalize">
                  {schedule.plan_frequency || schedule.frequency}
                </TableCell>
                <TableCell>
                  {schedule.contract ? (
                    <Link className="text-primary hover:underline" to={`/contracts/${schedule.contract.id}`}>
                      {schedule.contract.contract_number}
                    </Link>
                  ) : schedule.asset ? (
                    schedule.asset.asset_tag
                  ) : (
                    'All assets'
                  )}
                </TableCell>
                <TableCell>{schedule.default_technician?.name || 'Auto (workload)'}</TableCell>
                <TableCell>{formatDate(schedule.next_due_date)}</TableCell>
                <TableCell className="capitalize">{schedule.status}</TableCell>
                <TableCell>
                  {can('manage tickets') && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => openEdit(schedule)}>
                        Amend
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || schedule.status !== 'active'}
                        onClick={() => generateOne(schedule.id)}
                      >
                        Generate Now
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          setStatus(schedule, schedule.status === 'active' ? 'paused' : 'active')
                        }
                      >
                        {schedule.status === 'active' ? 'Pause' : 'Activate'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive hover:text-destructive disabled:text-muted-foreground"
                        disabled={busy || schedule.can_delete === false}
                        title={
                          schedule.can_delete === false
                            ? schedule.delete_blocked_reason || 'Cannot delete this schedule'
                            : 'Delete schedule'
                        }
                        onClick={() => removeSchedule(schedule)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!loading && !schedules.length && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  No schedules yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardBox>
    </>
  );
}
