import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';
import { Input } from 'src/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';
import api from 'src/lib/api';
import { formatDateTime } from 'src/lib/dates';

type AuditRow = {
  id: number;
  action: string;
  action_label?: string;
  details?: string;
  ip_address?: string;
  created_at: string;
  user?: { id: number; name: string; email: string } | null;
  organization?: { id: number; name: string; code: string } | null;
};

type InstitutionOption = { id: number; name: string; code: string };

const BCrumb = [{ to: '/platform', title: 'Platform' }, { title: 'Audit logs' }];
const PER_PAGE = 15;

export default function PlatformAudit() {
  const [searchParams] = useSearchParams();
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [organizationId, setOrganizationId] = useState(() => searchParams.get('organization_id') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setOrganizationId(searchParams.get('organization_id') || '');
  }, [searchParams]);

  useEffect(() => {
    api
      .get('/api/platform/institutions', { params: { per_page: 200 } })
      .then((res) => setInstitutions(res.data.data || []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [action, organizationId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get('/api/platform/audit-logs', {
          params: {
            action: action || undefined,
            organization_id: organizationId || undefined,
            per_page: PER_PAGE,
            page,
          },
        })
        .then((res) => {
          setLogs(res.data.data || []);
          setPageMeta(pageMetaFromResponse(res.data, page, PER_PAGE));
        })
        .catch(() => setError('Unable to load audit logs.'))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [action, organizationId, page]);

  return (
    <>
      <BreadcrumbComp title="Platform audit logs" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold">All-institution audit trail</h2>
            <p className="text-sm text-muted-foreground">
              Logins, platform actions, and tenant mutations across accounts.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              className="rounded-md border bg-background px-3 py-2 text-sm sm:min-w-[200px]"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
            >
              <option value="">All institutions</option>
              {institutions.map((inst) => (
                <option key={inst.id} value={String(inst.id)}>
                  {inst.name} ({inst.code})
                </option>
              ))}
            </select>
            <Input
              className="sm:max-w-xs"
              placeholder="Filter (login, invoice, platform…)"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Institution</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>IP</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="whitespace-nowrap text-sm">
                  {formatDateTime(log.created_at)}
                </TableCell>
                <TableCell className="text-sm">
                  {log.organization ? (
                    <Link
                      to={`/platform/institutions/${log.organization.id}`}
                      className="text-primary hover:underline"
                    >
                      {log.organization.name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Platform</span>
                  )}
                </TableCell>
                <TableCell>{log.user?.name || 'System'}</TableCell>
                <TableCell className="text-sm font-medium">
                  {log.action_label || log.action}
                </TableCell>
                <TableCell>{log.ip_address || '—'}</TableCell>
                <TableCell className="max-w-md text-sm text-muted-foreground">
                  {log.details || '—'}
                </TableCell>
              </TableRow>
            ))}
            {!loading && !logs.length && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No audit events found.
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
