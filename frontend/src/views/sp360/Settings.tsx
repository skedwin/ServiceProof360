import { FormEvent, useEffect, useState } from 'react';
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

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Settings' }];

type Dept = { id: number; name: string; code?: string; is_active: boolean; assets_count?: number };
type Loc = {
  id: number;
  name: string;
  building?: string;
  floor?: string;
  room?: string;
  is_active: boolean;
  assets_count?: number;
};

export default function Settings() {
  const { can, refreshUser } = useAuth();
  const [tab, setTab] = useState<'org' | 'billing' | 'departments' | 'locations'>('org');
  const [billing, setBilling] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [billingBusy, setBillingBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: 'Kenya',
    planning_year_type: 'fiscal',
  });
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [yearLabel, setYearLabel] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState<Dept[]>([]);
  const [locations, setLocations] = useState<Loc[]>([]);
  const [deptForm, setDeptForm] = useState({ name: '', code: '' });
  const [locForm, setLocForm] = useState({ name: '', building: '', floor: '', room: '' });

  const planningHint = (type: string) => {
    if (type === 'calendar') {
      const y = new Date().getFullYear();
      return `CY ${y} (1 Jan ${y} – 31 Dec ${y})`;
    }
    const now = new Date();
    const startYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
    const endYear = startYear + 1;
    return `FY ${startYear}/${String(endYear).slice(-2)} (1 Jul ${startYear} – 30 Jun ${endYear})`;
  };

  const loadOrg = () => {
    api
      .get('/api/settings')
      .then((res) => {
        const org = res.data.organization || {};
        const yearType = org.planning_year_type === 'calendar' ? 'calendar' : 'fiscal';
        setForm({
          name: org.name || '',
          email: org.email || '',
          phone: org.phone || '',
          address: org.address || '',
          city: org.city || '',
          country: org.country || 'Kenya',
          planning_year_type: yearType,
        });
        setYearLabel(planningHint(yearType));
        setLogoUrl(org.logo_url || null);
      })
      .catch(() => setError('Unable to load settings.'));
  };

  const loadBilling = () => {
    api
      .get('/api/billing')
      .then((res) => {
        setBilling(res.data.billing || null);
        setPlans(res.data.plans || []);
      })
      .catch(() => {
        /* billing optional if Stripe not configured */
      });
  };

  const loadDepts = () => {
    api.get('/api/departments').then((res) => setDepartments(res.data.data || []));
  };

  const loadLocs = () => {
    api.get('/api/locations').then((res) => setLocations(res.data.data || []));
  };

  useEffect(() => {
    loadOrg();
    if (can('manage settings')) {
      loadBilling();
    }
    if (can('manage assets') || can('manage settings')) {
      loadDepts();
      loadLocs();
    }
  }, [can]);

  const startCheckout = async (planKey: string) => {
    setBillingBusy(true);
    setError('');
    try {
      const { data } = await api.post('/api/billing/checkout', { plan: planKey });
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setError('Checkout URL missing. Configure Stripe price IDs.');
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? Object.values(errors).flat()[0] : null;
      setError((first as string) || err?.response?.data?.message || 'Unable to start checkout.');
    } finally {
      setBillingBusy(false);
    }
  };

  const openPortal = async () => {
    setBillingBusy(true);
    setError('');
    try {
      const { data } = await api.post('/api/billing/portal');
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setError('Billing portal unavailable.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to open billing portal.');
    } finally {
      setBillingBusy(false);
    }
  };

  const onSubmitOrg = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value ?? ''));
      if (logoFile) body.append('logo', logoFile);
      body.append('_method', 'PUT');
      const { data } = await api.post('/api/settings', body);
      setLogoUrl(data.organization?.logo_url || null);
      setLogoFile(null);
      await refreshUser();
      setMessage('Organization settings saved.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const createDept = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/api/departments', deptForm);
      setDeptForm({ name: '', code: '' });
      setMessage('Department created.');
      loadDepts();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create department.');
    }
  };

  const toggleDept = async (d: Dept) => {
    await api.put(`/api/departments/${d.id}`, { is_active: !d.is_active });
    loadDepts();
  };

  const createLoc = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/api/locations', locForm);
      setLocForm({ name: '', building: '', floor: '', room: '' });
      setMessage('Location created.');
      loadLocs();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create location.');
    }
  };

  const toggleLoc = async (l: Loc) => {
    await api.put(`/api/locations/${l.id}`, { is_active: !l.is_active });
    loadLocs();
  };

  const canMaster = can('manage assets') || can('manage settings');

  return (
    <>
      <BreadcrumbComp title="Organization Settings" items={BCrumb} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant={tab === 'org' ? 'default' : 'outline'} onClick={() => setTab('org')}>
          Organization
        </Button>
        {can('manage settings') && (
          <Button size="sm" variant={tab === 'billing' ? 'default' : 'outline'} onClick={() => setTab('billing')}>
            Billing
          </Button>
        )}
        {canMaster && (
          <>
            <Button size="sm" variant={tab === 'departments' ? 'default' : 'outline'} onClick={() => setTab('departments')}>
              Departments
            </Button>
            <Button size="sm" variant={tab === 'locations' ? 'default' : 'outline'} onClick={() => setTab('locations')}>
              Locations
            </Button>
          </>
        )}
      </div>

      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}

      {tab === 'billing' && (
        <CardBox>
          <h2 className="mb-1 text-lg font-semibold">Subscription & billing</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Flat monthly plan for your institution. Card payments via Stripe.
          </p>
          {billing && (
            <div className="mb-6 rounded-lg border p-4 text-sm space-y-1">
              <p>Plan: <span className="font-medium capitalize">{billing.plan || '—'}</span></p>
              <p>Status: <span className="font-medium">{billing.subscription_status || 'none'}</span></p>
              <p>
                Trial ends:{' '}
                {billing.trial_ends_at ? new Date(billing.trial_ends_at).toLocaleDateString() : '—'}
              </p>
              <p>
                Card:{' '}
                {billing.pm_last_four ? `${billing.pm_type || 'card'} •••• ${billing.pm_last_four}` : 'Not on file'}
              </p>
              {billing.is_locked && (
                <p className="text-destructive">Locked: {billing.locked_reason}</p>
              )}
              {billing.stripe_id && (
                <Button className="mt-3" variant="outline" disabled={billingBusy} onClick={openPortal}>
                  Open Stripe billing portal
                </Button>
              )}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.key} className="rounded-lg border p-4">
                <h3 className="font-semibold">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{plan.amount_display}</p>
                <Button
                  className="mt-4 w-full"
                  disabled={billingBusy || !plan.checkout_ready}
                  onClick={() => startCheckout(plan.key)}
                >
                  {plan.checkout_ready ? 'Subscribe' : 'Configure Stripe'}
                </Button>
              </div>
            ))}
          </div>
        </CardBox>
      )}

      {tab === 'org' && (
        <CardBox>
          <h2 className="mb-1 text-lg font-semibold">Organization Profile</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Basic client organization details used across ServiceProof360.
          </p>
          <form className="grid max-w-3xl gap-3 md:grid-cols-2" onSubmit={onSubmitOrg}>
            <div className="md:col-span-2">
              <Label>Organization Name</Label>
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="md:col-span-2">
              <Label>Logo (used on Service Proof PDFs)</Label>
              <div className="mt-1.5 flex flex-wrap items-center gap-4">
                {logoUrl && (
                  <img src={logoUrl} alt="Organization logo" className="h-14 max-w-[160px] object-contain rounded border bg-white p-1" />
                )}
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" className="mt-1.5" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input className="mt-1.5" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label>Address</Label>
              <Input className="mt-1.5" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <Label>City</Label>
              <Input className="mt-1.5" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <Label>Country</Label>
              <Input className="mt-1.5" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </div>
            <div className="md:col-span-2 rounded-lg border p-4">
              <Label>Planning year</Label>
              <p className="mt-1 mb-3 text-xs text-muted-foreground">
                Used when creating preventive year plans (quarterly = 4 periods, monthly = 12, etc.).
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="planning_year_type"
                    className="mt-1"
                    checked={form.planning_year_type === 'fiscal'}
                    onChange={() => {
                      setForm({ ...form, planning_year_type: 'fiscal' });
                      setYearLabel(planningHint('fiscal'));
                    }}
                  />
                  <span>
                    <span className="font-medium">Fiscal year</span>
                    <span className="block text-muted-foreground">1 July – 30 June</span>
                  </span>
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="planning_year_type"
                    className="mt-1"
                    checked={form.planning_year_type === 'calendar'}
                    onChange={() => {
                      setForm({ ...form, planning_year_type: 'calendar' });
                      setYearLabel(planningHint('calendar'));
                    }}
                  />
                  <span>
                    <span className="font-medium">Calendar year</span>
                    <span className="block text-muted-foreground">1 January – 31 December</span>
                  </span>
                </label>
              </div>
              {yearLabel && (
                <p className="mt-3 text-sm text-emerald-800">Active window: {yearLabel}</p>
              )}
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </form>
        </CardBox>
      )}

      {tab === 'departments' && canMaster && (
        <CardBox>
          <h2 className="mb-4 text-lg font-semibold">Departments</h2>
          <form className="mb-4 grid gap-3 md:grid-cols-3" onSubmit={createDept}>
            <Input placeholder="Name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} required />
            <Input placeholder="Code" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} />
            <Button type="submit">Add Department</Button>
          </form>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Assets</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departments.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.name}</TableCell>
                  <TableCell>{d.code || '—'}</TableCell>
                  <TableCell>{d.assets_count ?? 0}</TableCell>
                  <TableCell>{d.is_active ? 'Active' : 'Inactive'}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" onClick={() => toggleDept(d)}>
                      {d.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBox>
      )}

      {tab === 'locations' && canMaster && (
        <CardBox>
          <h2 className="mb-4 text-lg font-semibold">Locations</h2>
          <form className="mb-4 grid gap-3 md:grid-cols-5" onSubmit={createLoc}>
            <Input placeholder="Name" value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} required />
            <Input placeholder="Building" value={locForm.building} onChange={(e) => setLocForm({ ...locForm, building: e.target.value })} />
            <Input placeholder="Floor" value={locForm.floor} onChange={(e) => setLocForm({ ...locForm, floor: e.target.value })} />
            <Input placeholder="Room" value={locForm.room} onChange={(e) => setLocForm({ ...locForm, room: e.target.value })} />
            <Button type="submit">Add Location</Button>
          </form>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Building / Floor / Room</TableHead>
                <TableHead>Assets</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{l.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {[l.building, l.floor, l.room].filter(Boolean).join(' / ') || '—'}
                  </TableCell>
                  <TableCell>{l.assets_count ?? 0}</TableCell>
                  <TableCell>{l.is_active ? 'Active' : 'Inactive'}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" onClick={() => toggleLoc(l)}>
                      {l.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBox>
      )}
    </>
  );
}
