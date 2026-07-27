import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';

type JobCard = {
  id: number;
  job_number: string;
  status: string;
  asset?: { id: number; asset_tag: string; serial_number: string } | null;
  technician?: { id: number; name: string } | null;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Approvals' }];

export default function Approvals() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [selected, setSelected] = useState<JobCard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    approver_name: '',
    approver_designation: '',
    comments: '',
    signature_data: '',
  });

  const load = () => {
    api
      .get('/api/job-cards/approvals/inbox')
      .then((res) => setJobs(res.data.data || []))
      .catch(() => setError('Unable to load approvals inbox.'));
  };

  useEffect(() => {
    load();
    setForm((prev) => ({
      ...prev,
      approver_name: user?.name || '',
      approver_designation: user?.roles?.includes('ICT Officer') ? 'ICT Officer' : 'End User',
    }));
  }, [user]);

  const decide = async (decision: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/api/job-cards/${selected.id}/approve`, {
        decision,
        ...form,
      });
      setSelected(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Approval action failed.');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void decide('approved');
  };

  return (
    <>
      <BreadcrumbComp title="Service Approvals" items={BCrumb} />
      <div className="grid gap-6 xl:grid-cols-2">
        <CardBox>
          <h2 className="mb-1 text-lg font-semibold">Pending Approvals</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            End-user confirmation and ICT officer approval inbox.
          </p>
          {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
          <div className="space-y-3">
            {jobs.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => setSelected(job)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  selected?.id === job.id ? 'border-primary bg-primary/5' : 'hover:border-primary/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{job.job_number}</p>
                  <span className="text-xs uppercase text-muted-foreground">
                    {job.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {job.asset?.asset_tag} — {job.technician?.name || 'Unassigned'}
                </p>
              </button>
            ))}
            {!jobs.length && (
              <p className="text-sm text-muted-foreground">No jobs awaiting approval.</p>
            )}
          </div>
        </CardBox>

        <CardBox>
          <h2 className="mb-4 text-lg font-semibold">Sign-off</h2>
          {!selected && (
            <p className="text-sm text-muted-foreground">Select a job card to approve or reject.</p>
          )}
          {selected && (
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="rounded-lg border p-3 text-sm">
                <p className="font-medium">{selected.job_number}</p>
                <p>
                  Asset:{' '}
                  <Link className="text-primary hover:underline" to={`/assets/${selected.asset?.id}`}>
                    {selected.asset?.asset_tag}
                  </Link>
                </p>
                <p className="capitalize">Stage: {selected.status.replace(/_/g, ' ')}</p>
                <Button asChild variant="link" className="px-0">
                  <Link to={`/job-cards/${selected.id}`}>View full job card</Link>
                </Button>
              </div>
              <div>
                <Label>Name</Label>
                <Input
                  className="mt-1.5"
                  value={form.approver_name}
                  onChange={(e) => setForm({ ...form, approver_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Designation</Label>
                <Input
                  className="mt-1.5"
                  value={form.approver_designation}
                  onChange={(e) => setForm({ ...form, approver_designation: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Comments</Label>
                <textarea
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  rows={3}
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                />
              </div>
              <div>
                <Label>Signature (type full name)</Label>
                <Input
                  className="mt-1.5 italic"
                  value={form.signature_data}
                  onChange={(e) => setForm({ ...form, signature_data: e.target.value })}
                  placeholder="Signed name"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => decide('rejected')}
                >
                  Reject
                </Button>
              </div>
            </form>
          )}
        </CardBox>
      </div>
    </>
  );
}
