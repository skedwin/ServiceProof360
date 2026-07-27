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
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';

type Vendor = {
  id: number;
  name: string;
  code?: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  is_active: boolean;
  contracts_count?: number;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Vendors' }];
const PER_PAGE = 10;

const emptyForm = {
  name: '',
  code: '',
  contact_person: '',
  email: '',
  phone: '',
  address: '',
  is_active: true,
};

export default function Vendors() {
  const { can } = useAuth();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/vendors', { params: { per_page: PER_PAGE, page: pageNum } })
      .then((res) => {
        setVendors(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load vendors.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(page);
  }, [page]);

  const startEdit = (v: Vendor) => {
    setEditingId(v.id);
    setShowForm(true);
    setForm({
      name: v.name || '',
      code: v.code || '',
      contact_person: v.contact_person || '',
      email: v.email || '',
      phone: v.phone || '',
      address: '',
      is_active: v.is_active,
    });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (editingId) {
        await api.put(`/api/vendors/${editingId}`, form);
        setMessage('Vendor updated.');
      } else {
        await api.post('/api/vendors', form);
        setMessage('Vendor created.');
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setPage(1);
      load(1);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to save vendor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Service Vendors" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Vendors</h2>
            <p className="text-sm text-muted-foreground">ICT maintenance service providers linked to contracts.</p>
          </div>
          {can('manage contracts') && (
            <Button
              onClick={() => {
                setShowForm((v) => !v);
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              {showForm && !editingId ? 'Close' : 'New Vendor'}
            </Button>
          )}
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
        {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}

        {showForm && can('manage contracts') && (
          <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onSubmit}>
            <div>
              <Label>Name</Label>
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <Label>Code</Label>
              <Input className="mt-1.5" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div>
              <Label>Contact Person</Label>
              <Input className="mt-1.5" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" className="mt-1.5" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input className="mt-1.5" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="flex items-end gap-2 pb-1">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                Active
              </label>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Vendor' : 'Create Vendor'}
              </Button>
            </div>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Contracts</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vendors.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">{v.name}</TableCell>
                <TableCell>{v.code || '—'}</TableCell>
                <TableCell>
                  <div className="text-sm">{v.contact_person || '—'}</div>
                  <div className="text-xs text-muted-foreground">{v.email || v.phone || ''}</div>
                </TableCell>
                <TableCell>{v.contracts_count ?? 0}</TableCell>
                <TableCell>{v.is_active ? 'Active' : 'Inactive'}</TableCell>
                <TableCell>
                  {can('manage contracts') && (
                    <Button size="sm" variant="outline" onClick={() => startEdit(v)}>
                      Edit
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!loading && !vendors.length && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No vendors yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination meta={pageMeta} disabled={loading} onPageChange={setPage} />
      </CardBox>
    </>
  );
}
