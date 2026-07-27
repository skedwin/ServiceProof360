import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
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
import { formatDate, toDateInput } from 'src/lib/dates';
import { useAuth } from 'src/context/AuthContext';

type Vendor = { id: number; name: string };
type AssetOption = { id: number; asset_tag: string; serial_number: string };

export default function ContractShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const [contract, setContract] = useState<any>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vendor_id: '',
    contract_number: '',
    title: '',
    contract_value: '',
    start_date: '',
    end_date: '',
    sla_response_hours: '',
    sla_resolution_hours: '',
    status: 'active',
    notes: '',
  });

  const load = () => {
    api
      .get(`/api/contracts/${id}`)
      .then((res) => {
        const c = res.data.contract;
        setContract(c);
        setSelectedAssets((c.assets || []).map((a: any) => a.id));
        setForm({
          vendor_id: c.vendor_id ? String(c.vendor_id) : '',
          contract_number: c.contract_number || '',
          title: c.title || '',
          contract_value: c.contract_value != null ? String(c.contract_value) : '',
          start_date: toDateInput(c.start_date),
          end_date: toDateInput(c.end_date),
          sla_response_hours: c.sla_response_hours != null ? String(c.sla_response_hours) : '',
          sla_resolution_hours: c.sla_resolution_hours != null ? String(c.sla_resolution_hours) : '',
          status: c.status || 'active',
          notes: c.notes || '',
        });
      })
      .catch(() => setError('Unable to load contract.'));
  };

  useEffect(load, [id]);

  useEffect(() => {
    if (!can('manage contracts')) return;
    api.get('/api/vendors', { params: { active_only: 1, per_page: 100 } }).then((res) => setVendors(res.data.data || []));
    api.get('/api/contracts/meta/form-options').then((res) => setAssets(res.data.assets || []));
  }, [can]);

  const toggleAsset = (assetId: number) => {
    setSelectedAssets((prev) => (prev.includes(assetId) ? prev.filter((x) => x !== assetId) : [...prev, assetId]));
  };

  const allAssetIds = assets.map((a) => a.id);
  const allSelected = allAssetIds.length > 0 && allAssetIds.every((id) => selectedAssets.includes(id));

  const toggleSelectAllAssets = () => {
    setSelectedAssets(allSelected ? [] : allAssetIds);
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.put(`/api/contracts/${id}`, {
        ...form,
        vendor_id: Number(form.vendor_id),
        contract_value: form.contract_value ? Number(form.contract_value) : null,
        sla_response_hours: form.sla_response_hours ? Number(form.sla_response_hours) : null,
        sla_resolution_hours: form.sla_resolution_hours ? Number(form.sla_resolution_hours) : null,
        asset_ids: selectedAssets,
      });
      setMessage('Contract updated.');
      setEditing(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to update contract.');
    } finally {
      setSaving(false);
    }
  };

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/contracts', title: 'Contracts' },
    { title: contract?.contract_number || 'Contract' },
  ];

  return (
    <>
      <BreadcrumbComp title={contract?.contract_number || 'Contract Detail'} items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}
      {contract && (
        <div className="space-y-6">
          <CardBox className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{contract.contract_number}</h2>
                <p className="text-sm text-muted-foreground">{contract.title}</p>
              </div>
              {can('manage contracts') && (
                <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)}>
                  {editing ? 'Cancel' : 'Edit'}
                </Button>
              )}
            </div>

            {editing ? (
              <form className="grid gap-3 md:grid-cols-2" onSubmit={onSave}>
                <div>
                  <Label>Vendor</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} required>
                    <option value="">Select vendor</option>
                    {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Status</Label>
                  <select className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="expiring">Expiring</option>
                    <option value="expired">Expired</option>
                    <option value="amended">Amended</option>
                  </select>
                </div>
                <div>
                  <Label>Contract Number</Label>
                  <Input className="mt-1.5" value={form.contract_number} onChange={(e) => setForm({ ...form, contract_number: e.target.value })} required />
                </div>
                <div>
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
                  <Label>Value</Label>
                  <Input type="number" className="mt-1.5" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} />
                </div>
                <div>
                  <Label>SLA Resolution (hours)</Label>
                  <Input type="number" className="mt-1.5" value={form.sla_resolution_hours} onChange={(e) => setForm({ ...form, sla_resolution_hours: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Covered Assets</Label>
                    <span className="text-xs text-muted-foreground">
                      {selectedAssets.length} of {assets.length} selected
                    </span>
                  </div>
                  <div className="mt-1.5 max-h-40 space-y-1 overflow-y-auto rounded-md border p-2 text-sm">
                    {assets.length > 0 && (
                      <label className="flex items-center gap-2 border-b pb-2 font-medium">
                        <input type="checkbox" checked={allSelected} onChange={toggleSelectAllAssets} />
                        Select all assets
                      </label>
                    )}
                    {assets.map((a) => (
                      <label key={a.id} className="flex items-center gap-2">
                        <input type="checkbox" checked={selectedAssets.includes(a.id)} onChange={() => toggleAsset(a.id)} />
                        {a.asset_tag} — {a.serial_number}
                      </label>
                    ))}
                    {!assets.length && (
                      <p className="text-muted-foreground">No assets available.</p>
                    )}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
                </div>
              </form>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Vendor</p>
                  <p className="font-medium">{contract.vendor?.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <p className="font-medium capitalize">{contract.status}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Period</p>
                  <p className="font-medium">
                    {formatDate(contract.start_date)} → {formatDate(contract.end_date)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Value</p>
                  <p className="font-medium">
                    {contract.currency} {Number(contract.contract_value || 0).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">SLA Response</p>
                  <p className="font-medium">{contract.sla_response_hours ? `${contract.sla_response_hours}h` : '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">SLA Resolution</p>
                  <p className="font-medium">{contract.sla_resolution_hours ? `${contract.sla_resolution_hours}h` : '—'}</p>
                </div>
              </div>
            )}
          </CardBox>

          <CardBox>
            <h3 className="mb-4 font-semibold">Covered Assets</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tag</TableHead>
                  <TableHead>Serial</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Location</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(contract.assets || []).map((asset: any) => (
                  <TableRow key={asset.id}>
                    <TableCell>
                      <Link className="text-primary hover:underline" to={`/assets/${asset.id}`}>
                        {asset.asset_tag}
                      </Link>
                    </TableCell>
                    <TableCell>{asset.serial_number}</TableCell>
                    <TableCell>{asset.category?.name || '—'}</TableCell>
                    <TableCell>{asset.location?.name || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardBox>
        </div>
      )}
    </>
  );
}
