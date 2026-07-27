import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';
import api from 'src/lib/api';

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Reports' }];

export default function Reports() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/reports')
      .then((res) => setData(res.data))
      .catch(() => setError('Unable to load reports.'))
      .finally(() => setLoading(false));
  }, []);

  const summary = data?.summary || {};
  const cards = [
    { label: 'Assets Total', value: summary.assets_total },
    { label: 'Assets Covered', value: summary.assets_covered },
    { label: 'Active Contracts', value: summary.contracts_active },
    { label: 'Open Tickets', value: summary.tickets_open },
    { label: 'Closed Jobs', value: summary.jobs_closed },
    { label: 'Blocked Jobs', value: summary.jobs_blocked },
    { label: 'Verification Pass %', value: summary.verification_pass_rate },
    { label: 'Cost MTD (KES)', value: Number(summary.maintenance_cost_mtd || 0).toLocaleString() },
  ];

  return (
    <>
      <BreadcrumbComp title="Reports & Analytics" items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <CardBox key={card.label}>
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="mt-2 text-3xl font-semibold">{loading ? '—' : card.value ?? 0}</p>
            </CardBox>
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <CardBox>
            <h3 className="mb-4 font-semibold">Vendor / Contract Performance</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contract</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Assets</TableHead>
                  <TableHead>Closed</TableHead>
                  <TableHead>Blocked</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.vendor_performance || []).map((row: any) => (
                  <TableRow key={row.contract_number}>
                    <TableCell>{row.contract_number}</TableCell>
                    <TableCell>{row.vendor || '—'}</TableCell>
                    <TableCell>{row.assets_covered}</TableCell>
                    <TableCell>{row.jobs_closed}</TableCell>
                    <TableCell>{row.jobs_blocked}</TableCell>
                  </TableRow>
                ))}
                {!loading && !(data?.vendor_performance || []).length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      No contract data.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardBox>

          <CardBox>
            <h3 className="mb-4 font-semibold">Recent Closed Services</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Asset</TableHead>
                  <TableHead>Technician</TableHead>
                  <TableHead>Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.recent_services || []).map((row: any) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link className="text-primary hover:underline" to={`/job-cards/${row.id}`}>
                        {row.job_number}
                      </Link>
                    </TableCell>
                    <TableCell>{row.asset || '—'}</TableCell>
                    <TableCell>{row.technician || '—'}</TableCell>
                    <TableCell>{row.completed_at || '—'}</TableCell>
                  </TableRow>
                ))}
                {!loading && !(data?.recent_services || []).length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No closed services yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardBox>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <CardBox>
            <h3 className="mb-3 font-semibold">Tickets by Priority</h3>
            <ul className="space-y-2 text-sm">
              {Object.entries(data?.tickets_by_priority || {}).map(([key, value]) => (
                <li key={key} className="flex justify-between capitalize">
                  <span>{key}</span>
                  <span className="font-medium">{String(value)}</span>
                </li>
              ))}
            </ul>
          </CardBox>
          <CardBox>
            <h3 className="mb-3 font-semibold">Jobs by Status</h3>
            <ul className="space-y-2 text-sm">
              {Object.entries(data?.jobs_by_status || {}).map(([key, value]) => (
                <li key={key} className="flex justify-between capitalize">
                  <span>{key.replace(/_/g, ' ')}</span>
                  <span className="font-medium">{String(value)}</span>
                </li>
              ))}
            </ul>
          </CardBox>
        </div>
      </div>
    </>
  );
}
