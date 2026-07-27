import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import TablePagination, { PageMeta } from 'src/components/shared/TablePagination';
import { Button } from 'src/components/ui/button';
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

type JobCard = {
  id: number;
  job_number: string;
  status: string;
  verification_color?: string | null;
  asset?: { id: number; asset_tag: string } | null;
  technician?: { id: number; name: string } | null;
  ticket?: { id: number; ticket_number: string; title: string } | null;
};

const colorBadge: Record<string, string> = {
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-rose-100 text-rose-800',
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Job Cards' }];
const PER_PAGE = 10;

export default function JobCards() {
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get('/api/job-cards', {
          params: { search: search || undefined, per_page: PER_PAGE, page },
        })
        .then((res) => {
          setJobs(res.data.data || []);
          setPageMeta({
            current_page: res.data.current_page ?? page,
            last_page: res.data.last_page ?? 1,
            per_page: res.data.per_page ?? PER_PAGE,
            total: res.data.total ?? 0,
            from: res.data.from,
            to: res.data.to,
          });
        })
        .catch(() => setError('Unable to load job cards.'))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [search, page]);

  return (
    <>
      <BreadcrumbComp title="Digital Job Cards" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Job Cards</h2>
            <p className="text-sm text-muted-foreground">
              Field execution with verification, evidence, and approvals.
            </p>
          </div>
          <Input
            className="sm:max-w-xs"
            placeholder="Search job / asset..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job #</TableHead>
              <TableHead>Ticket</TableHead>
              <TableHead>Asset</TableHead>
              <TableHead>Technician</TableHead>
              <TableHead>Verification</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell className="font-medium">{job.job_number}</TableCell>
                <TableCell>{job.ticket?.ticket_number || '—'}</TableCell>
                <TableCell>{job.asset?.asset_tag || '—'}</TableCell>
                <TableCell>{job.technician?.name || '—'}</TableCell>
                <TableCell>
                  {job.verification_color ? (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${
                        colorBadge[job.verification_color] || 'bg-slate-100'
                      }`}
                    >
                      {job.verification_color}
                    </span>
                  ) : (
                    '—'
                  )}
                </TableCell>
                <TableCell className="capitalize">{job.status.replace(/_/g, ' ')}</TableCell>
                <TableCell>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/job-cards/${job.id}`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !jobs.length && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No job cards found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          meta={pageMeta}
          disabled={loading}
          onPageChange={(next) => setPage(next)}
        />
      </CardBox>
    </>
  );
}
