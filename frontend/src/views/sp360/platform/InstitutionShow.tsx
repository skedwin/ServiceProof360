import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';

type Institution = {
  id: number;
  name: string;
  code: string;
  email?: string | null;
  billing_email?: string | null;
  phone?: string | null;
  city?: string | null;
  country?: string | null;
  type?: string | null;
  plan?: string | null;
  subscription_status?: string;
  trial_ends_at?: string | null;
  is_active?: boolean;
  onboarding_status?: string;
  rejection_reason?: string | null;
  is_locked?: boolean;
  locked_at?: string | null;
  locked_reason?: string | null;
  users_count?: number;
  assets_count?: number;
  contracts_count?: number;
  stripe_id?: string | null;
};

export default function PlatformInstitutionShow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { enterInstitution } = useAuth();
  const [inst, setInst] = useState<Institution | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const [lockReason, setLockReason] = useState('Policy violation');
  const [rejectReason, setRejectReason] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    billing_email: '',
    phone: '',
    city: '',
    country: '',
    plan: 'starter',
    subscription_status: 'trialing',
    is_active: true,
  });

  const load = () => {
    api
      .get(`/api/platform/institutions/${id}`)
      .then((res) => {
        const row = res.data.institution as Institution;
        setInst(row);
        setForm({
          name: row.name || '',
          email: row.email || '',
          billing_email: row.billing_email || '',
          phone: row.phone || '',
          city: row.city || '',
          country: row.country || '',
          plan: row.plan || 'starter',
          subscription_status: row.subscription_status || 'none',
          is_active: row.is_active !== false,
        });
      })
      .catch(() => setError('Unable to load institution.'));
  };

  useEffect(() => {
    load();
  }, [id]);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.put(`/api/platform/institutions/${id}`, form);
      setInst(data.institution);
      setMessage('Institution updated.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to update.');
    } finally {
      setSaving(false);
    }
  };

  const lock = async () => {
    setError('');
    try {
      const { data } = await api.post(`/api/platform/institutions/${id}/lock`, { reason: lockReason });
      setInst(data.institution);
      setMessage('Institution locked.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to lock.');
    }
  };

  const unlock = async () => {
    setError('');
    try {
      const { data } = await api.post(`/api/platform/institutions/${id}/unlock`);
      setInst(data.institution);
      setMessage('Institution unlocked.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to unlock.');
    }
  };

  const approve = async () => {
    setError('');
    try {
      const { data } = await api.post(`/api/platform/institutions/${id}/approve`, {
        plan: form.plan,
        trial_days: 14,
      });
      setInst(data.institution);
      setMessage('Application approved. Email sent to the applicant.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to approve.');
    }
  };

  const reject = async () => {
    setError('');
    try {
      const { data } = await api.post(`/api/platform/institutions/${id}/reject`, {
        reason: rejectReason || undefined,
      });
      setInst(data.institution);
      setMessage('Application rejected. Email sent to the applicant.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to reject.');
    }
  };

  const enterAsInstitution = async () => {
    if (!inst) return;
    setEntering(true);
    setError('');
    try {
      await enterInstitution(inst.id);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.response?.data?.errors?.institution?.[0] || 'Unable to enter institution.');
    } finally {
      setEntering(false);
    }
  };

  if (!inst) {
    return <p className="p-6 text-sm text-muted-foreground">{error || 'Loading...'}</p>;
  }

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/platform/institutions', title: 'Institutions' },
    { title: inst.name },
  ];

  return (
    <>
      <BreadcrumbComp title={inst.name} items={BCrumb} />
      <div className="grid gap-4 lg:grid-cols-3">
        <CardBox className="lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Institution details</h2>
          {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
          {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}
          <form className="grid gap-3 md:grid-cols-2" onSubmit={onSave}>
            <div className="md:col-span-2">
              <Label>Name</Label>
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <Label>Email</Label>
              <Input className="mt-1.5" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label>Billing email</Label>
              <Input className="mt-1.5" value={form.billing_email} onChange={(e) => setForm({ ...form, billing_email: e.target.value })} />
            </div>
            <div>
              <Label>Plan</Label>
              <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <Label>Subscription status</Label>
              <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.subscription_status} onChange={(e) => setForm({ ...form, subscription_status: e.target.value })}>
                <option value="none">none</option>
                <option value="trialing">trialing</option>
                <option value="active">active</option>
                <option value="past_due">past_due</option>
                <option value="canceled">canceled</option>
                <option value="unpaid">unpaid</option>
              </select>
            </div>
            <div className="md:col-span-2 flex items-center gap-2">
              <input id="active" type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              <Label htmlFor="active">Active</Label>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</Button>
              <Button type="button" variant="outline" className="ml-2" asChild>
                <Link to="/platform/institutions">Back</Link>
              </Button>
            </div>
          </form>
        </CardBox>

        <div className="space-y-4">
          <CardBox>
            <h3 className="font-semibold mb-2">Login as institution</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Open this tenant&apos;s workspace with your platform admin account. You can switch or exit anytime.
            </p>
            <Button className="w-full" onClick={enterAsInstitution} disabled={entering || !inst.is_active}>
              {entering ? 'Entering…' : 'Enter institution'}
            </Button>
            <Button variant="outline" className="w-full mt-2" asChild>
              <Link to={`/platform/audit?organization_id=${inst.id}`}>View audit logs</Link>
            </Button>
          </CardBox>

          <CardBox>
            <h3 className="font-semibold mb-2">Usage</h3>
            <ul className="text-sm space-y-1 text-muted-foreground">
              <li>Code: <span className="text-foreground">{inst.code}</span></li>
              <li>Users: <span className="text-foreground">{inst.users_count ?? 0}</span></li>
              <li>Assets: <span className="text-foreground">{inst.assets_count ?? 0}</span></li>
              <li>Contracts: <span className="text-foreground">{inst.contracts_count ?? 0}</span></li>
              <li>Stripe: <span className="text-foreground">{inst.stripe_id || '—'}</span></li>
              <li>Trial ends: <span className="text-foreground">{inst.trial_ends_at ? new Date(inst.trial_ends_at).toLocaleDateString() : '—'}</span></li>
            </ul>
          </CardBox>

          <CardBox>
            <h3 className="font-semibold mb-2">Onboarding</h3>
            <p className="text-sm mb-3">
              Status: <span className="font-medium">{inst.onboarding_status || '—'}</span>
            </p>
            {inst.onboarding_status === 'pending_approval' && (
              <div className="space-y-3">
                <Button className="w-full" onClick={approve}>
                  Approve &amp; email applicant
                </Button>
                <div>
                  <Label>Rejection reason (optional)</Label>
                  <Input
                    className="mt-1.5 mb-2"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                  <Button variant="outline" className="w-full" onClick={reject}>
                    Reject &amp; email applicant
                  </Button>
                </div>
              </div>
            )}
            {inst.onboarding_status === 'rejected' && inst.rejection_reason && (
              <p className="text-sm text-muted-foreground">Reason: {inst.rejection_reason}</p>
            )}
          </CardBox>

          <CardBox>
            <h3 className="font-semibold mb-2">Access lock</h3>
            {inst.is_locked ? (
              <>
                <p className="text-sm text-destructive mb-3">Locked: {inst.locked_reason}</p>
                <Button onClick={unlock}>Unlock institution</Button>
              </>
            ) : (
              <>
                <Label>Reason</Label>
                <Input className="mt-1.5 mb-3" value={lockReason} onChange={(e) => setLockReason(e.target.value)} />
                <Button variant="destructive" onClick={lock}>Lock institution</Button>
              </>
            )}
          </CardBox>
        </div>
      </div>
    </>
  );
}
