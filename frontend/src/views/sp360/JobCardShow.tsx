import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { formatDate } from 'src/lib/dates';
import { downloadAuthenticatedFile } from 'src/lib/download';
import { useAuth } from 'src/context/AuthContext';

const colorBadge: Record<string, string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
};

const nextActions: Record<string, { to: string; label: string }[]> = {
  assigned: [{ to: 'on_site', label: 'Arrive On Site' }],
  on_site: [{ to: 'verified', label: 'Verify Asset (QR)' }],
  verified: [{ to: 'in_progress', label: 'Start Work' }],
  in_progress: [{ to: 'evidence_complete', label: 'Mark Evidence Complete' }],
  evidence_complete: [{ to: 'awaiting_user', label: 'Submit for User Sign-off' }],
  rejected: [{ to: 'in_progress', label: 'Resume Work' }],
  blocked: [{ to: 'on_site', label: 'Retry On Site' }],
};

type TechOption = { id: number; name: string; open_jobs?: number };

export default function JobCardShow() {
  const { id } = useParams();
  const { can, user } = useAuth();
  const [job, setJob] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    work_performed: '',
    findings: '',
    recommendations: '',
    parts_replaced: '',
  });
  const [evidenceType, setEvidenceType] = useState<'before' | 'after'>('before');
  const [photo, setPhoto] = useState<File | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [technicians, setTechnicians] = useState<TechOption[]>([]);
  const [assignMode, setAssignMode] = useState<'auto' | 'manual'>('manual');
  const [assignTechId, setAssignTechId] = useState('');

  const load = () => {
    api
      .get(`/api/job-cards/${id}`)
      .then((res) => {
        const data = res.data.job_card;
        setJob(data);
        setForm({
          work_performed: data.work_performed || '',
          findings: data.findings || '',
          recommendations: data.recommendations || '',
          parts_replaced: data.parts_replaced || '',
        });
      })
      .catch(() => setError('Unable to load job card.'));
  };

  useEffect(load, [id]);

  useEffect(() => {
    if (!can('manage job cards')) return;
    api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
  }, [can]);

  const assignTechnician = async () => {
    if (assignMode === 'manual' && !assignTechId) {
      setError('Select a technician.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/api/job-cards/${id}/assign`, {
        assignment_mode: assignMode,
        technician_id: assignMode === 'manual' ? Number(assignTechId) : undefined,
      });
      setJob(data.job_card);
      api.get('/api/tickets/meta/technicians').then((res) => setTechnicians(res.data.data || []));
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to assign technician.');
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.put(`/api/job-cards/${id}`, form);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to save job card.');
    } finally {
      setBusy(false);
    }
  };

  const transition = async (to: string) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/api/job-cards/${id}/transition`, {
        to,
        ...form,
      });
      setJob(data.job_card);
      if (data.job_card.status === 'blocked') {
        setError('Asset verification returned red status. Job blocked.');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.errors?.evidence?.[0] ||
        err?.response?.data?.errors?.work_performed?.[0] ||
        err?.response?.data?.errors?.status?.[0] ||
        'Transition failed.';
      setError(msg);
      load();
    } finally {
      setBusy(false);
    }
  };

  const uploadEvidence = async (e: FormEvent) => {
    e.preventDefault();
    if (!photo) return;
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('type', evidenceType);
      body.append('photo', photo);
      body.append('captured_at', new Date().toISOString());
      await api.post(`/api/job-cards/${id}/evidence`, body);
      setPhoto(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Evidence upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/job-cards', title: 'Job Cards' },
    { title: job?.job_number || 'Job Card' },
  ];

  const actions = nextActions[job?.status] || [];

  return (
    <>
      <BreadcrumbComp title={job?.job_number || 'Job Card'} items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {job && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-3">
            <CardBox className="xl:col-span-2 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{job.job_number}</h2>
                  <p className="text-sm text-muted-foreground">
                    Ticket{' '}
                    <Link className="text-primary hover:underline" to={`/tickets/${job.ticket?.id}`}>
                      {job.ticket?.ticket_number}
                    </Link>{' '}
                    — {job.ticket?.title}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pdfBusy}
                    onClick={async () => {
                      setPdfBusy(true);
                      setError('');
                      try {
                        await downloadAuthenticatedFile(
                          `/api/job-cards/${id}/pdf`,
                          `${job.job_number}-service-proof.pdf`,
                        );
                      } catch {
                        setError('Unable to download PDF service proof.');
                      } finally {
                        setPdfBusy(false);
                      }
                    }}
                  >
                    {pdfBusy ? 'Preparing PDF...' : 'Download PDF Proof'}
                  </Button>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide self-center">
                    {job.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Asset</p>
                  <p className="font-medium">
                    <Link className="text-primary hover:underline" to={`/assets/${job.asset?.id}`}>
                      {job.asset?.asset_tag}
                    </Link>{' '}
                    ({job.asset?.serial_number})
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Technician</p>
                  <p className="font-medium">{job.technician?.name || '—'}</p>
                  {can('manage job cards') && !['closed', 'cancelled'].includes(job.status) && (
                    <div className="mt-2 space-y-2">
                      <select
                        className="w-full rounded-md border bg-background px-2 py-1.5 text-xs"
                        value={assignMode}
                        onChange={(e) => setAssignMode(e.target.value as 'auto' | 'manual')}
                      >
                        <option value="manual">Manual assign</option>
                        <option value="auto">Auto — least open jobs</option>
                      </select>
                      <select
                        className="w-full rounded-md border bg-background px-2 py-1.5 text-xs"
                        value={assignTechId}
                        onChange={(e) => setAssignTechId(e.target.value)}
                        disabled={assignMode !== 'manual'}
                      >
                        <option value="">Select technician</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} — {t.open_jobs ?? 0} open
                          </option>
                        ))}
                      </select>
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={assignTechnician}>
                        {busy ? 'Assigning...' : 'Assign'}
                      </Button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-muted-foreground">Contract</p>
                  <p className="font-medium">{job.contract?.contract_number || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Service Date</p>
                  <p className="font-medium">{formatDate(job.service_date)}</p>
                </div>
              </div>

              {can('manage job cards') && !['closed', 'cancelled'].includes(job.status) && (
                <form className="space-y-3 border-t pt-4" onSubmit={saveNotes}>
                  <div>
                    <Label>Work Performed</Label>
                    <textarea
                      className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                      rows={3}
                      value={form.work_performed}
                      onChange={(e) => setForm({ ...form, work_performed: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <Label>Findings</Label>
                      <textarea
                        className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                        rows={2}
                        value={form.findings}
                        onChange={(e) => setForm({ ...form, findings: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>Recommendations</Label>
                      <textarea
                        className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                        rows={2}
                        value={form.recommendations}
                        onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Parts Replaced</Label>
                    <Input
                      className="mt-1.5"
                      value={form.parts_replaced}
                      onChange={(e) => setForm({ ...form, parts_replaced: e.target.value })}
                    />
                  </div>
                  <Button type="submit" variant="outline" disabled={busy}>
                    Save Notes
                  </Button>
                </form>
              )}
            </CardBox>

            <CardBox className="space-y-4">
              <h3 className="font-semibold">Verification</h3>
              {job.verification_color ? (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-wide ${
                    colorBadge[job.verification_color] || 'bg-slate-100'
                  }`}
                >
                  {job.verification_status?.replace(/_/g, ' ')} ({job.verification_color})
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Not verified yet.</p>
              )}
              {job.rejection_reason && (
                <p className="text-sm text-destructive">{job.rejection_reason}</p>
              )}

              {can('manage job cards') && actions.length > 0 && (
                <div className="space-y-2 border-t pt-4">
                  <h4 className="text-sm font-semibold">Workflow Actions</h4>
                  {actions.map((action) => (
                    <Button
                      key={action.to}
                      className="w-full"
                      disabled={busy}
                      onClick={() => transition(action.to)}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              )}

              {can('approve services') &&
                ['awaiting_user', 'awaiting_ict'].includes(job.status) && (
                  <Button asChild variant="outline" className="w-full">
                    <Link to="/approvals">Go to Approvals</Link>
                  </Button>
                )}
            </CardBox>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <CardBox className="space-y-4">
              <h3 className="font-semibold">Evidence</h3>
              {can('manage job cards') && !['closed', 'cancelled'].includes(job.status) && (
                <form className="grid gap-3 rounded-lg border p-3" onSubmit={uploadEvidence}>
                  <div>
                    <Label>Type</Label>
                    <select
                      className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value as 'before' | 'after')}
                    >
                      <option value="before">Before Service</option>
                      <option value="after">After Service</option>
                    </select>
                  </div>
                  <div>
                    <Label>Photo</Label>
                    <Input
                      className="mt-1.5"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={busy || !photo}>
                    Upload Evidence
                  </Button>
                </form>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {(job.evidences || []).map((ev: any) => {
                  const isImage = String(ev.mime_type || '').startsWith('image/');
                  return (
                    <div key={ev.id} className="rounded-lg border p-2 text-sm">
                      <a href={ev.url} target="_blank" rel="noreferrer" className="hover:text-primary">
                        <p className="font-medium capitalize">{ev.type}</p>
                        <p className="text-xs text-muted-foreground">{ev.original_name}</p>
                        {isImage && ev.url ? (
                          <img
                            src={ev.url}
                            alt={`${ev.type} evidence`}
                            className="mt-2 h-36 w-full rounded object-cover bg-slate-100"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground">Open file to view</p>
                        )}
                      </a>
                      {can('manage job cards') && !['closed', 'cancelled'].includes(job.status) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="mt-2"
                          disabled={busy}
                          onClick={async () => {
                            if (!confirm('Delete this evidence file?')) return;
                            setBusy(true);
                            setError('');
                            try {
                              await api.delete(`/api/job-cards/${id}/evidence/${ev.id}`);
                              load();
                            } catch (err: any) {
                              setError(err?.response?.data?.message || 'Unable to delete evidence.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  );
                })}
                {!(job.evidences || []).length && (
                  <p className="text-sm text-muted-foreground">No evidence uploaded yet.</p>
                )}
              </div>
            </CardBox>

            <CardBox className="space-y-3">
              <h3 className="font-semibold">Approvals</h3>
              {(job.approvals || []).length ? (
                (job.approvals || []).map((approval: any) => (
                  <div key={approval.id} className="rounded-lg border p-3 text-sm">
                    <p className="font-medium capitalize">{approval.role.replace(/_/g, ' ')}</p>
                    <p className="capitalize">Status: {approval.status}</p>
                    {approval.approver_name && <p>By: {approval.approver_name}</p>}
                    {approval.comments && (
                      <p className="text-muted-foreground">{approval.comments}</p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  Approvals appear after evidence is submitted for sign-off.
                  {user ? '' : ''}
                </p>
              )}
            </CardBox>
          </div>
        </div>
      )}
    </>
  );
}
