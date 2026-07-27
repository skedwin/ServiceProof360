import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Badge } from 'src/components/ui/badge';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { formatDate, toDateInput } from 'src/lib/dates';
import { downloadAuthenticatedFile } from 'src/lib/download';
import { useAuth } from 'src/context/AuthContext';

const colorMap: Record<string, string> = {
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-rose-100 text-rose-800',
};

type Option = { id: number; name: string };

export default function AssetShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const [payload, setPayload] = useState<any>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Option[]>([]);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [locations, setLocations] = useState<Option[]>([]);
  const [form, setForm] = useState({
    asset_tag: '',
    serial_number: '',
    manufacturer: '',
    model: '',
    asset_category_id: '',
    department_id: '',
    location_id: '',
    warranty_expiry: '',
    status: 'active',
    notes: '',
  });

  const load = () => {
    api
      .get(`/api/assets/${id}`)
      .then((res) => {
        setPayload(res.data);
        const a = res.data.asset;
        setForm({
          asset_tag: a.asset_tag || '',
          serial_number: a.serial_number || '',
          manufacturer: a.manufacturer || '',
          model: a.model || '',
          asset_category_id: a.asset_category_id ? String(a.asset_category_id) : '',
          department_id: a.department_id ? String(a.department_id) : '',
          location_id: a.location_id ? String(a.location_id) : '',
          warranty_expiry: toDateInput(a.warranty_expiry),
          status: a.status || 'active',
          notes: a.notes || '',
        });
      })
      .catch(() => setError('Unable to load asset.'));
  };

  useEffect(load, [id]);

  useEffect(() => {
    if (!can('manage assets')) return;
    api.get('/api/assets/meta/form-options').then((res) => {
      setCategories(res.data.categories || []);
      setDepartments(res.data.departments || []);
      setLocations(res.data.locations || []);
    });
  }, [can]);

  const asset = payload?.asset;
  const verification = payload?.verification;

  const downloadQr = async () => {
    if (!id) return;
    setDownloading(true);
    setError('');
    try {
      await downloadAuthenticatedFile(`/api/assets/${id}/qr`, `${asset?.asset_tag || id}-qr.svg`);
    } catch {
      setError('Unable to download QR label.');
    } finally {
      setDownloading(false);
    }
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.put(`/api/assets/${id}`, {
        ...form,
        asset_category_id: form.asset_category_id ? Number(form.asset_category_id) : null,
        department_id: form.department_id ? Number(form.department_id) : null,
        location_id: form.location_id ? Number(form.location_id) : null,
        warranty_expiry: form.warranty_expiry || null,
      });
      setMessage('Asset updated.');
      setEditing(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to update asset.');
    } finally {
      setSaving(false);
    }
  };

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/assets', title: 'Assets' },
    { title: asset?.asset_tag || 'Asset' },
  ];

  return (
    <>
      <BreadcrumbComp title={asset?.asset_tag || 'Asset Detail'} items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}
      {asset && (
        <div className="grid gap-6 xl:grid-cols-3">
          <CardBox className="xl:col-span-2 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{asset.asset_tag}</h2>
                <p className="text-sm text-muted-foreground">
                  {asset.manufacturer} {asset.model}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="capitalize">{asset.status}</Badge>
                {can('manage assets') && (
                  <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)}>
                    {editing ? 'Cancel' : 'Edit'}
                  </Button>
                )}
              </div>
            </div>

            {editing ? (
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSave}>
                <div>
                  <Label>Asset Tag</Label>
                  <Input className="mt-1.5" value={form.asset_tag} onChange={(e) => setForm({ ...form, asset_tag: e.target.value })} required />
                </div>
                <div>
                  <Label>Serial Number</Label>
                  <Input className="mt-1.5" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} required />
                </div>
                <div>
                  <Label>Manufacturer</Label>
                  <Input className="mt-1.5" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
                </div>
                <div>
                  <Label>Model</Label>
                  <Input className="mt-1.5" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
                </div>
                <div>
                  <Label>Category</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.asset_category_id} onChange={(e) => setForm({ ...form, asset_category_id: e.target.value })}>
                    <option value="">—</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Department</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                    <option value="">—</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Location</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.location_id} onChange={(e) => setForm({ ...form, location_id: e.target.value })}>
                    <option value="">—</option>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Warranty Expiry</Label>
                  <Input type="date" className="mt-1.5" value={form.warranty_expiry} onChange={(e) => setForm({ ...form, warranty_expiry: e.target.value })} />
                </div>
                <div>
                  <Label>Status</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="transferred">Transferred</option>
                    <option value="retired">Retired</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Notes</Label>
                  <textarea className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
                </div>
              </form>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Serial Number</p>
                  <p className="font-medium">{asset.serial_number}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">QR Token</p>
                  <p className="font-mono text-xs">{asset.qr_token}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Category</p>
                  <p className="font-medium">{asset.category?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Department</p>
                  <p className="font-medium">{asset.department?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Location</p>
                  <p className="font-medium">{asset.location?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Warranty Expiry</p>
                  <p className="font-medium">{formatDate(asset.warranty_expiry)}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to="/verify">Open QR Verify</Link>
              </Button>
              <Button variant="outline" disabled={downloading} onClick={downloadQr}>
                {downloading ? 'Downloading...' : 'Download QR Label'}
              </Button>
            </div>

            {(asset.histories || []).length > 0 && (
              <div className="border-t pt-4">
                <h3 className="mb-2 font-semibold">History</h3>
                <ul className="space-y-2 text-sm">
                  {asset.histories.map((h: any) => (
                    <li key={h.id} className="flex justify-between gap-3 border-b pb-2 last:border-0">
                      <span className="capitalize">{h.event}{h.notes ? ` — ${h.notes}` : ''}</span>
                      <span className="text-xs text-muted-foreground">{h.user?.name || 'System'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardBox>

          <CardBox className="space-y-3">
            <h3 className="font-semibold">Verification Status</h3>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                colorMap[verification?.color] || 'bg-slate-100 text-slate-700'
              }`}
            >
              {verification?.status?.replace(/_/g, ' ') || 'unknown'}
            </span>
            <ul className="space-y-2 text-sm">
              {Object.entries(verification?.checks || {}).map(([key, value]) => (
                <li key={key} className="flex items-center justify-between gap-3">
                  <span className="capitalize text-muted-foreground">{key.replace(/_/g, ' ')}</span>
                  <span className="font-medium">{String(value)}</span>
                </li>
              ))}
            </ul>
            {verification?.contract && (
              <div className="rounded-lg border p-3 text-sm">
                <p className="text-muted-foreground">Active Contract</p>
                <p className="font-medium">{verification.contract.contract_number}</p>
              </div>
            )}
          </CardBox>
        </div>
      )}
    </>
  );
}
