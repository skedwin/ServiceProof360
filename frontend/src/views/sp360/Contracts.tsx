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
import { formatDate, todayInput } from 'src/lib/dates';
import { useAuth } from 'src/context/AuthContext';
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';

type ContractRow = {
  id: number;
  contract_number: string;
  title?: string;
  status: string;
  start_date: string;
  end_date: string;
  assets_count?: number;
  vendor?: { id: number; name: string } | null;
};

type Vendor = { id: number; name: string };
type AssetOption = { id: number; asset_tag: string; serial_number: string };

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Contracts' }];
const PER_PAGE = 10;

export default function Contracts() {
  const { can } = useAuth();
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vendor_id: '',
    contract_number: '',
    title: '',
    contract_value: '',
    start_date: todayInput(),
    end_date: '',
    sla_response_hours: '4',
    sla_resolution_hours: '24',
    status: 'active',
  });

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/contracts', {
        params: { search: search || undefined, per_page: PER_PAGE, page: pageNum },
      })
      .then((res) => {
        setContracts(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load contracts.'))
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
    if (!can('manage contracts')) return;
    api.get('/api/vendors', { params: { active_only: 1, per_page: 100 } }).then((res) => setVendors(res.data.data || []));
    api.get('/api/contracts/meta/form-options').then((res) => setAssets(res.data.assets || []));
  }, [can]);

  const toggleAsset = (id: number) => {
    setSelectedAssets((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allAssetIds = assets.map((a) => a.id);
  const allSelected = allAssetIds.length > 0 && allAssetIds.every((id) => selectedAssets.includes(id));

  const toggleSelectAllAssets = () => {
    setSelectedAssets(allSelected ? [] : allAssetIds);
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/api/contracts', {
        ...form,
        vendor_id: Number(form.vendor_id),
        contract_value: form.contract_value ? Number(form.contract_value) : null,
        sla_response_hours: form.sla_response_hours ? Number(form.sla_response_hours) : null,
        sla_resolution_hours: form.sla_resolution_hours ? Number(form.sla_resolution_hours) : null,
        asset_ids: selectedAssets,
      });
      setShowForm(false);
      setSelectedAssets([]);
      setPage(1);
      load(1);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create contract.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Maintenance Contracts" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Contracts</h2>
            <p className="text-sm text-muted-foreground">
              Coverage agreements that drive asset verification and SLA due dates.
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              className="sm:max-w-xs"
              placeholder="Search contract number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {can('manage contracts') && (
              <Button onClick={() => setShowForm((v) => !v)}>
                {showForm ? 'Close' : 'New Contract'}
              </Button>
            )}
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        {showForm && (
          <form className="mb-6 space-y-4 rounded-lg border p-4" onSubmit={onCreate}>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Vendor</Label>
                <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} required>
                  <option value="">Select vendor</option>
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <Label>Contract Number</Label>
                <Input className="mt-1.5" value={form.contract_number} onChange={(e) => setForm({ ...form, contract_number: e.target.value })} required />
              </div>
              <div className="md:col-span-2">
                <Label>Title</Label>
                <Input className="mt-1.5" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input type="date" className="mt-1.5" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} required />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="date" className="mt-1.5" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} required />
              </div>
              <div>
                <Label>Contract Value</Label>
                <Input type="number" className="mt-1.5" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} />
              </div>
              <div>
                <Label>SLA Resolution (hours)</Label>
                <Input type="number" className="mt-1.5" value={form.sla_resolution_hours} onChange={(e) => setForm({ ...form, sla_resolution_hours: e.target.value })} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <Label>Covered Assets</Label>
                <span className="text-xs text-muted-foreground">
                  {selectedAssets.length} of {assets.length} selected
                </span>
              </div>
              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded border p-2">
                {assets.length > 0 && (
                  <label className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
                    <input type="checkbox" checked={allSelected} onChange={toggleSelectAllAssets} />
                    Select all assets
                  </label>
                )}
                {assets.map((asset) => (
                  <label key={asset.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={selectedAssets.includes(asset.id)} onChange={() => toggleAsset(asset.id)} />
                    {asset.asset_tag} — {asset.serial_number}
                  </label>
                ))}
                {!assets.length && (
                  <p className="text-sm text-muted-foreground">No assets available.</p>
                )}
              </div>
            </div>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Create Contract'}</Button>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract #</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Assets</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.map((contract) => (
              <TableRow key={contract.id}>
                <TableCell className="font-medium">{contract.contract_number}</TableCell>
                <TableCell>{contract.title || '—'}</TableCell>
                <TableCell>{contract.vendor?.name || '—'}</TableCell>
                <TableCell>{formatDate(contract.start_date)} → {formatDate(contract.end_date)}</TableCell>
                <TableCell>{contract.assets_count ?? 0}</TableCell>
                <TableCell className="capitalize">{contract.status}</TableCell>
                <TableCell>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/contracts/${contract.id}`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !contracts.length && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">No contracts found.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination meta={pageMeta} disabled={loading} onPageChange={setPage} />
      </CardBox>
    </>
  );
}
