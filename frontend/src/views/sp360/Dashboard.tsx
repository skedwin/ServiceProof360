import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';
import api from 'src/lib/api';
import { formatDate } from 'src/lib/dates';
import { useAuth } from 'src/context/AuthContext';

type DashboardData = {
  stats: {
    assets_total: number;
    assets_active: number;
    contracts_active: number;
    contracts_expiring: number;
    pending_maintenance: number;
    assets_serviced_mtd: number;
    open_tickets: number;
    pending_approvals: number;
    sla_compliance: number;
    invoices_pending: number;
    pm_due?: number;
    sla_breached?: number;
  };
  recent_tickets?: Array<{
    id: number;
    ticket_number: string;
    title: string;
    priority: string;
    status: string;
    asset?: string;
    assignee?: string;
  }>;
  sla_alerts?: Array<{
    id: number;
    ticket_number: string;
    title: string;
    asset?: string;
    assignee?: string;
    due_at?: string;
    sla_status: string;
    sla_label: string;
  }>;
  my_open_jobs?: Array<{
    id: number;
    job_number: string;
    status: string;
    asset?: string;
    ticket?: string;
    title?: string;
  }>;
  recent_assets: Array<{
    id: number;
    asset_tag: string;
    serial_number: string;
    model?: string;
    category?: string;
    location?: string;
    status: string;
  }>;
  recent_contracts: Array<{
    id: number;
    contract_number: string;
    vendor?: string;
    status: string;
    end_date?: string;
  }>;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Dashboard' }];

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get('/api/dashboard')
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load dashboard data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = [
    { label: 'Assets Covered', value: data?.stats.assets_total ?? 0 },
    { label: 'Active Contracts', value: data?.stats.contracts_active ?? 0 },
    { label: 'Open Tickets', value: data?.stats.open_tickets ?? 0 },
    { label: 'Pending Approvals', value: data?.stats.pending_approvals ?? 0 },
    { label: 'Pending Maintenance', value: data?.stats.pending_maintenance ?? 0 },
    { label: 'Serviced (MTD)', value: data?.stats.assets_serviced_mtd ?? 0 },
    { label: 'SLA Compliance %', value: data?.stats.sla_compliance ?? 0 },
    { label: 'Invoices Pending', value: data?.stats.invoices_pending ?? 0 },
    { label: 'PM Due', value: data?.stats.pm_due ?? 0 },
    { label: 'SLA Breached', value: data?.stats.sla_breached ?? 0 },
  ];

  return (
    <>
      <BreadcrumbComp title="ServiceProof360 Dashboard" items={BCrumb} />
      <div className="space-y-6">
        <CardBox>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Welcome, {user?.name}</h2>
              <p className="text-sm text-muted-foreground">
                {user?.organization?.name || 'ServiceProof360'} — proof of service for ICT maintenance.
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link to="/my-jobs">My Jobs</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/tickets?sla=breached">SLA Breaches</Link>
              </Button>
              <Button asChild>
                <Link to="/job-cards">Job Cards</Link>
              </Button>
            </div>
          </div>
        </CardBox>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {(data?.sla_alerts || []).length > 0 && (
          <CardBox>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-rose-700">SLA Alerts</h3>
              <Button asChild variant="ghost" size="sm">
                <Link to="/tickets?sla=breached">View breached</Link>
              </Button>
            </div>
            <ul className="space-y-2 text-sm">
              {(data?.sla_alerts || []).map((alert) => (
                <li key={alert.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                  <div>
                    <Link className="font-medium text-primary hover:underline" to={`/tickets/${alert.id}`}>
                      {alert.ticket_number}
                    </Link>
                    <span className="text-muted-foreground"> — {alert.title}</span>
                    <div className="text-xs text-muted-foreground">
                      {alert.asset || 'No asset'} · {alert.assignee || 'Unassigned'} · Due {alert.due_at}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      alert.sla_status === 'breached'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {alert.sla_label}
                  </span>
                </li>
              ))}
            </ul>
          </CardBox>
        )}

        {(data?.my_open_jobs || []).length > 0 && (
          <CardBox>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">My Open Jobs</h3>
              <Button asChild variant="ghost" size="sm">
                <Link to="/my-jobs">Workspace</Link>
              </Button>
            </div>
            <ul className="space-y-2 text-sm">
              {(data?.my_open_jobs || []).map((job) => (
                <li key={job.id} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                  <div>
                    <Link className="font-medium text-primary hover:underline" to={`/job-cards/${job.id}`}>
                      {job.job_number}
                    </Link>
                    <span className="text-muted-foreground">
                      {' '}
                      — {job.asset} · {job.ticket}
                    </span>
                  </div>
                  <span className="capitalize text-xs text-muted-foreground">{job.status.replace(/_/g, ' ')}</span>
                </li>
              ))}
            </ul>
          </CardBox>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((item) => (
            <CardBox key={item.label}>
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold">{loading ? '—' : item.value}</p>
            </CardBox>
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <CardBox>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Recent Assets</h3>
              <Button asChild variant="ghost" size="sm">
                <Link to="/assets">View all</Link>
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tag</TableHead>
                  <TableHead>Serial</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.recent_assets || []).map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell>
                      <Link className="text-primary hover:underline" to={`/assets/${asset.id}`}>
                        {asset.asset_tag}
                      </Link>
                    </TableCell>
                    <TableCell>{asset.serial_number}</TableCell>
                    <TableCell>{asset.category || '—'}</TableCell>
                    <TableCell className="capitalize">{asset.status}</TableCell>
                  </TableRow>
                ))}
                {!loading && !(data?.recent_assets || []).length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No assets registered yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardBox>

          <CardBox>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Recent Contracts</h3>
              <Button asChild variant="ghost" size="sm">
                <Link to="/contracts">View all</Link>
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.recent_contracts || []).map((contract) => (
                  <TableRow key={contract.id}>
                    <TableCell>
                      <Link className="text-primary hover:underline" to={`/contracts/${contract.id}`}>
                        {contract.contract_number}
                      </Link>
                    </TableCell>
                    <TableCell>{contract.vendor || '—'}</TableCell>
                    <TableCell>{formatDate(contract.end_date)}</TableCell>
                    <TableCell className="capitalize">{contract.status}</TableCell>
                  </TableRow>
                ))}
                {!loading && !(data?.recent_contracts || []).length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No contracts registered yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardBox>
        </div>
      </div>
    </>
  );
}
