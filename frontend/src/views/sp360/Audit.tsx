import { useEffect, useState } from 'react';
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
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Audit Trail' }];
const PER_PAGE = 10;

export default function Audit() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(1);
  }, [action]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get('/api/audit-logs', {
          params: { action: action || undefined, per_page: PER_PAGE, page },
        })
        .then((res) => {
          setLogs(res.data.data || []);
          setPageMeta(pageMetaFromResponse(res.data, page, PER_PAGE));
        })
        .catch(() => setError('Unable to load audit logs.'))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [action, page]);

  return (
    <>
      <BreadcrumbComp title="Audit & Compliance" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Audit Trail</h2>
            <p className="text-sm text-muted-foreground">
              Logins, mutations, approvals, and operational changes.
            </p>
          </div>
          <Input
            className="sm:max-w-xs"
            placeholder="Filter (e.g. invoice, ticket, login)..."
            value={action}
            onChange={(e) => setAction(e.target.value)}
          />
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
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
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No audit events yet. Perform actions in the app to populate this trail.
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
