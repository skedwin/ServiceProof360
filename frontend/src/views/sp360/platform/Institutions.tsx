import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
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
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';
import { useAuth } from 'src/context/AuthContext';

type Institution = {
  id: number;
  name: string;
  code: string;
  plan?: string | null;
  subscription_status?: string;
  onboarding_status?: string;
  is_locked?: boolean;
  locked_reason?: string | null;
  users_count?: number;
  assets_count?: number;
  city?: string | null;
  is_active?: boolean;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Institutions' }];
const PER_PAGE = 15;

export default function PlatformInstitutions() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { enterInstitution } = useAuth();
  const [rows, setRows] = useState<Institution[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(() => searchParams.get('status') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enteringId, setEnteringId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');
  const [form, setForm] = useState({
    name: '',
    code: '',
    type: 'corporate',
    admin_name: '',
    admin_email: '',
    plan: 'starter',
    trial_days: '14',
  });

  useEffect(() => {
    setStatus(searchParams.get('status') || '');
  }, [searchParams]);

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/platform/institutions', {
        params: {
          search: search || undefined,
          status: status || undefined,
          per_page: PER_PAGE,
          page: pageNum,
        },
      })
      .then((res) => {
        setRows(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load institutions.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  useEffect(() => {
    const t = setTimeout(() => load(page), 200);
    return () => clearTimeout(t);
  }, [search, status, page]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setInviteUrl('');
    try {
      const { data } = await api.post('/api/platform/institutions', {
        ...form,
        code: form.code || undefined,
        trial_days: Number(form.trial_days) || 14,
        invite_admin: true,
      });
      setInviteUrl(data?.invitation?.accept_url || '');
      setShowForm(false);
      setForm({
        name: '',
        code: '',
        type: 'corporate',
        admin_name: '',
        admin_email: '',
        plan: 'starter',
        trial_days: '14',
      });
      load(1);
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? Object.values(errors).flat()[0] : null;
      setError((first as string) || err?.response?.data?.message || 'Unable to create institution.');
    } finally {
      setSaving(false);
    }
  };

  const onEnter = async (row: Institution) => {
    setEnteringId(row.id);
    setError('');
    try {
      await enterInstitution(row.id);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.errors?.institution?.[0] ||
          'Unable to enter institution.',
      );
    } finally {
      setEnteringId(null);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Institutions" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Institution management</h2>
            <p className="text-sm text-muted-foreground">Lock, unlock, and assign plans across tenants.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              className="sm:max-w-xs"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="rounded-md border bg-background px-3 py-2 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All</option>
              <option value="pending">Pending approval</option>
              <option value="active">Active billing</option>
              <option value="locked">Locked</option>
            </select>
            <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : 'New institution'}</Button>
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
        {inviteUrl && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm break-all">
            Admin invite: {inviteUrl}
          </div>
        )}

        {showForm && (
          <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onCreate}>
            <div className="md:col-span-2">
              <Label>Institution name</Label>
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <Label>Code (optional)</Label>
              <Input className="mt-1.5" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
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
              <Label>Admin name</Label>
              <Input className="mt-1.5" value={form.admin_name} onChange={(e) => setForm({ ...form, admin_name: e.target.value })} required />
            </div>
            <div>
              <Label>Admin email</Label>
              <Input type="email" className="mt-1.5" value={form.admin_email} onChange={(e) => setForm({ ...form, admin_email: e.target.value })} required />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create & invite admin'}</Button>
            </div>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Institution</TableHead>
              <TableHead>Onboarding</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Billing</TableHead>
              <TableHead>Users</TableHead>
              <TableHead>Access</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <div className="font-medium">{row.name}</div>
                  <div className="text-xs text-muted-foreground">{row.code}</div>
                </TableCell>
                <TableCell>{row.onboarding_status || '—'}</TableCell>
                <TableCell className="capitalize">{row.plan || '—'}</TableCell>
                <TableCell>{row.subscription_status || 'none'}</TableCell>
                <TableCell>{row.users_count ?? 0}</TableCell>
                <TableCell>{row.is_locked ? `Locked: ${row.locked_reason || '—'}` : 'Open'}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={enteringId === row.id || row.is_active === false}
                      onClick={() => onEnter(row)}
                    >
                      {enteringId === row.id ? 'Entering…' : 'Enter'}
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/platform/institutions/${row.id}`}>Manage</Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                  No institutions found.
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
