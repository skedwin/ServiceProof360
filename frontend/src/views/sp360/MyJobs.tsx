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

type JobCard = {
  id: number;
  job_number: string;
  status: string;
  verification_color?: string | null;
  asset?: { id: number; asset_tag: string } | null;
  ticket?: { id: number; ticket_number: string; title: string; priority?: string } | null;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'My Jobs' }];

const openStatuses = [
  { value: '', label: 'All open' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'on_site', label: 'On site' },
  { value: 'verified', label: 'Verified' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'evidence_complete', label: 'Evidence complete' },
  { value: 'awaiting_user', label: 'Awaiting user' },
  { value: 'awaiting_ict', label: 'Awaiting ICT' },
  { value: 'blocked', label: 'Blocked' },
];

export default function MyJobs() {
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/api/job-cards', {
        params: {
          mine: 1,
          status: status || undefined,
          per_page: 50,
        },
      })
      .then((res) => {
        const rows = res.data.data || [];
        setJobs(
          status
            ? rows
            : rows.filter((j: JobCard) => !['closed', 'cancelled'].includes(j.status)),
        );
      })
      .catch(() => setError('Unable to load your jobs.'))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <>
      <BreadcrumbComp title="My Assigned Jobs" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Technician workspace</h2>
            <p className="text-sm text-muted-foreground">
              Jobs assigned to you — verify on site, capture evidence, and advance the workflow.
            </p>
          </div>
          <select
            className="rounded-md border bg-background px-3 py-2 text-sm sm:max-w-xs"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {openStatuses.map((s) => (
              <option key={s.value || 'all'} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job #</TableHead>
              <TableHead>Ticket</TableHead>
              <TableHead>Asset</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell className="font-medium">{job.job_number}</TableCell>
                <TableCell>
                  <div>{job.ticket?.ticket_number || '—'}</div>
                  <div className="text-xs text-muted-foreground">{job.ticket?.title}</div>
                </TableCell>
                <TableCell>{job.asset?.asset_tag || '—'}</TableCell>
                <TableCell className="capitalize">{job.ticket?.priority || '—'}</TableCell>
                <TableCell className="capitalize">{job.status.replace(/_/g, ' ')}</TableCell>
                <TableCell>
                  <Button asChild size="sm">
                    <Link to={`/job-cards/${job.id}`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !jobs.length && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No jobs assigned to you right now.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardBox>
    </>
  );
}
