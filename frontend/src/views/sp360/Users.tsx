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
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';

type UserRow = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  is_active: boolean;
  roles?: Array<{ id: number; name: string }>;
};

type Role = { id: number; name: string };

type InviteRow = {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  expires_at?: string;
  accept_url?: string | null;
  is_expired?: boolean;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Users' }];
const PER_PAGE = 10;

export default function Users() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [roles, setRoles] = useState<Role[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'Technician',
  });

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/users', {
        params: { search: search || undefined, per_page: PER_PAGE, page: pageNum },
      })
      .then((res) => {
        setUsers(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load users.'))
      .finally(() => setLoading(false));
  };

  const loadInvites = () => {
    api
      .get('/api/invitations', { params: { per_page: 10 } })
      .then((res) => setInvites(res.data.data || []))
      .catch(() => {
        /* optional section */
      });
  };

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => load(page), 200);
    return () => clearTimeout(timer);
  }, [search, page]);

  useEffect(() => {
    api.get('/api/users/meta/roles').then((res) => setRoles(res.data.data || []));
    loadInvites();
  }, []);

  const onInvite = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setCopied(false);
    try {
      const { data } = await api.post('/api/invitations', form);
      setLastInviteUrl(data?.invitation?.accept_url || '');
      setShowForm(false);
      setForm({ name: '', email: '', role: 'Technician' });
      loadInvites();
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? Object.values(errors).flat()[0] : null;
      setError((first as string) || err?.response?.data?.message || 'Unable to create invitation.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setLastInviteUrl(url);
    } catch {
      setError('Unable to copy link.');
    }
  };

  const revokeInvite = async (id: number) => {
    try {
      await api.post(`/api/invitations/${id}/revoke`);
      loadInvites();
    } catch {
      setError('Unable to revoke invitation.');
    }
  };

  const toggleActive = async (user: UserRow) => {
    try {
      await api.put(`/api/users/${user.id}`, { is_active: !user.is_active });
      load();
    } catch {
      setError('Unable to update user status.');
    }
  };

  return (
    <>
      <BreadcrumbComp title="Users" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">User Management</h2>
            <p className="text-sm text-muted-foreground">Invite teammates and manage access.</p>
          </div>
          <div className="flex gap-2">
            <Input
              className="sm:max-w-xs"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : 'Invite User'}</Button>
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        {lastInviteUrl && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">
            <p className="font-medium text-emerald-900 mb-1">
              {copied ? 'Invite link copied.' : 'Share this invite link:'}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 break-all text-xs text-emerald-950">{lastInviteUrl}</code>
              <Button type="button" size="sm" variant="outline" onClick={() => copyLink(lastInviteUrl)}>
                Copy
              </Button>
            </div>
          </div>
        )}

        {showForm && (
          <form className="mb-6 grid gap-3 rounded-lg border p-4 md:grid-cols-2" onSubmit={onInvite}>
            <div>
              <Label>Name</Label>
              <Input
                className="mt-1.5"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                className="mt-1.5"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label>Role</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Sending...' : 'Create invitation'}
              </Button>
            </div>
          </form>
        )}

        {invites.length > 0 && (
          <div className="mb-8">
            <h3 className="text-sm font-semibold mb-2">Pending & recent invites</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell className="font-medium">{invite.name}</TableCell>
                    <TableCell>{invite.email}</TableCell>
                    <TableCell>{invite.role}</TableCell>
                    <TableCell>
                      {invite.is_expired ? 'Expired' : invite.status}
                    </TableCell>
                    <TableCell className="space-x-2">
                      {invite.status === 'pending' && invite.accept_url && !invite.is_expired && (
                        <Button size="sm" variant="outline" onClick={() => copyLink(invite.accept_url!)}>
                          Copy link
                        </Button>
                      )}
                      {invite.status === 'pending' && (
                        <Button size="sm" variant="ghost" onClick={() => revokeInvite(invite.id)}>
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.roles?.map((r) => r.name).join(', ') || '—'}</TableCell>
                <TableCell>{user.is_active ? 'Active' : 'Inactive'}</TableCell>
                <TableCell>
                  <Button size="sm" variant="outline" onClick={() => toggleActive(user)}>
                    {user.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination meta={pageMeta} disabled={loading} onPageChange={setPage} />
      </CardBox>
    </>
  );
}
