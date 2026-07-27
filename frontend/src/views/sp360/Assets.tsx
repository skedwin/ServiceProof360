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
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';

type AssetRow = {
  id: number;
  asset_tag: string;
  serial_number: string;
  model?: string;
  manufacturer?: string;
  status: string;
  qr_token: string;
  category?: { id: number; name: string } | null;
  location?: { id: number; name: string } | null;
};

type Option = { id: number; name: string };

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Assets' }];
const PER_PAGE = 10;

export default function Assets() {
  const { can } = useAuth();
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<Option[]>([]);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [locations, setLocations] = useState<Option[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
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
  });

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/assets', {
        params: { search: search || undefined, per_page: PER_PAGE, page: pageNum },
      })
      .then((res) => {
        setAssets(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load assets.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => load(page), 250);
    return () => clearTimeout(timer);
  }, [search, page]);

  useEffect(() => {
    if (!can('manage assets')) return;
    api.get('/api/assets/meta/form-options').then((res) => {
      setCategories(res.data.categories || []);
      setDepartments(res.data.departments || []);
      setLocations(res.data.locations || []);
    });
  }, [can]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/api/assets', {
        ...form,
        asset_category_id: form.asset_category_id ? Number(form.asset_category_id) : null,
        department_id: form.department_id ? Number(form.department_id) : null,
        location_id: form.location_id ? Number(form.location_id) : null,
        warranty_expiry: form.warranty_expiry || null,
      });
      setShowForm(false);
      setForm({
        asset_tag: '',
        serial_number: '',
        manufacturer: '',
        model: '',
        asset_category_id: '',
        department_id: '',
        location_id: '',
        warranty_expiry: '',
        status: 'active',
      });
      setPage(1);
      load(1);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to register asset.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Asset Register" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">ICT Assets</h2>
            <p className="text-sm text-muted-foreground">
              Central register with QR verification tokens.
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              className="sm:max-w-xs"
              placeholder="Search tag, serial, model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {can('manage assets') && (
              <Button onClick={() => setShowForm((v) => !v)}>
                {showForm ? 'Close' : 'Register Asset'}
              </Button>
            )}
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        {showForm && (
          <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onCreate}>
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
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Department</Label>
              <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Location</Label>
              <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.location_id} onChange={(e) => setForm({ ...form, location_id: e.target.value })}>
                <option value="">Select location</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Warranty Expiry</Label>
              <Input type="date" className="mt-1.5" value={form.warranty_expiry} onChange={(e) => setForm({ ...form, warranty_expiry: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Asset'}</Button>
            </div>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset Tag</TableHead>
              <TableHead>Serial</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>QR Token</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.map((asset) => (
              <TableRow key={asset.id}>
                <TableCell className="font-medium">{asset.asset_tag}</TableCell>
                <TableCell>{asset.serial_number}</TableCell>
                <TableCell>{[asset.manufacturer, asset.model].filter(Boolean).join(' ') || '—'}</TableCell>
                <TableCell>{asset.category?.name || '—'}</TableCell>
                <TableCell>{asset.location?.name || '—'}</TableCell>
                <TableCell className="font-mono text-xs">{asset.qr_token}</TableCell>
                <TableCell className="capitalize">{asset.status}</TableCell>
                <TableCell>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/assets/${asset.id}`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !assets.length && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">No assets found.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination meta={pageMeta} disabled={loading} onPageChange={setPage} />
      </CardBox>
    </>
  );
}
