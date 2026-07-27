import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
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
import { addDaysInput, formatDate, todayInput } from 'src/lib/dates';
import { useAuth } from 'src/context/AuthContext';
import TablePagination, { PageMeta, pageMetaFromResponse } from 'src/components/shared/TablePagination';

type Invoice = {
  id: number;
  invoice_number: string;
  invoice_date: string;
  amount: string | number;
  currency: string;
  status: string;
  lines_count?: number;
  vendor?: { id: number; name: string } | null;
};

type Vendor = { id: number; name: string };
type BillableJob = {
  id: number;
  job_number: string;
  asset?: { asset_tag: string } | null;
  vendor_id?: number;
  contract_id?: number | null;
  contract_number?: string | null;
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'Invoices' }];
const DUE_DAYS = 60;
const PER_PAGE = 10;

export default function Invoices() {
  const { can } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [jobs, setJobs] = useState<BillableJob[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedJobs, setSelectedJobs] = useState<Record<number, string>>({});
  const [form, setForm] = useState({
    vendor_id: '',
    invoice_date: todayInput(),
    submit: true,
  });

  const dueDate = addDaysInput(form.invoice_date, DUE_DAYS);

  const load = (pageNum = page) => {
    setLoading(true);
    api
      .get('/api/invoices', {
        params: { search: search || undefined, per_page: PER_PAGE, page: pageNum },
      })
      .then((res) => {
        setInvoices(res.data.data || []);
        setPageMeta(pageMetaFromResponse(res.data, pageNum, PER_PAGE));
      })
      .catch(() => setError('Unable to load invoices.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => load(page), 200);
    return () => clearTimeout(timer);
  }, [search, page]);

  useEffect(() => {
    if (!can('manage invoices')) return;
    api.get('/api/vendors', { params: { active_only: 1, per_page: 100 } }).then((res) => setVendors(res.data.data || []));
  }, [can]);

  useEffect(() => {
    if (!can('manage invoices') || !showForm) return;
    api
      .get('/api/invoices/meta/billable-jobs', {
        params: form.vendor_id ? { vendor_id: Number(form.vendor_id) } : undefined,
      })
      .then((res) => setJobs(res.data.data || []))
      .catch(() => setJobs([]));
    setSelectedJobs({});
  }, [can, showForm, form.vendor_id]);

  const inferredContract =
    Object.keys(selectedJobs).length > 0
      ? (() => {
          const ids = Object.keys(selectedJobs)
            .map((id) => jobs.find((j) => j.id === Number(id))?.contract_number)
            .filter(Boolean);
          const unique = [...new Set(ids)];
          return unique.length === 1 ? unique[0] : unique.length > 1 ? unique.join(', ') : null;
        })()
      : null;

  const toggleJob = (jobId: number) => {
    setSelectedJobs((prev) => {
      const next = { ...prev };
      if (next[jobId] !== undefined) {
        delete next[jobId];
      } else {
        next[jobId] = '15000';
      }
      return next;
    });
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const lines = Object.entries(selectedJobs).map(([jobId, amount]) => ({
        job_card_id: Number(jobId),
        amount: Number(amount),
      }));
      if (!lines.length) {
        setError('Select at least one billable job card.');
        setSaving(false);
        return;
      }
      await api.post('/api/invoices', {
        vendor_id: Number(form.vendor_id),
        invoice_date: form.invoice_date,
        submit: form.submit,
        lines,
      });
      setShowForm(false);
      setSelectedJobs({});
      setForm({
        vendor_id: '',
        invoice_date: todayInput(),
        submit: true,
      });
      setPage(1);
      load(1);
      api.get('/api/invoices/meta/billable-jobs').then((res) => setJobs(res.data.data || []));
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to create invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="Invoice Validation" items={BCrumb} />
      <CardBox>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Invoices</h2>
            <p className="text-sm text-muted-foreground">
              Only dual-approved, verified job cards can proceed to payment.
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              className="sm:max-w-xs"
              placeholder="Search invoice #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {can('manage invoices') && (
              <Button onClick={() => setShowForm((v) => !v)}>
                {showForm ? 'Close' : 'New Invoice'}
              </Button>
            )}
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        {showForm && (
          <form className="mb-6 space-y-4 rounded-lg border p-4" onSubmit={onCreate}>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Vendor</Label>
                <select
                  className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.vendor_id}
                  onChange={(e) => setForm({ ...form, vendor_id: e.target.value })}
                  required
                >
                  <option value="">Select vendor</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                {inferredContract && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Contract from selected jobs: {inferredContract}
                  </p>
                )}
              </div>
              <div>
                <Label>Invoice Number</Label>
                <Input className="mt-1.5" value="Auto-generated on save" disabled readOnly />
                <p className="mt-1 text-xs text-muted-foreground">Assigned as INV-YYYY-####</p>
              </div>
              <div>
                <Label>Invoice Date</Label>
                <Input
                  type="date"
                  className="mt-1.5"
                  value={form.invoice_date}
                  onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Due Date</Label>
                <Input type="date" className="mt-1.5" value={dueDate} disabled readOnly />
                <p className="mt-1 text-xs text-muted-foreground">
                  Automatically {DUE_DAYS} days after invoice date ({formatDate(dueDate)})
                </p>
              </div>
            </div>

            <div>
              <Label>Billable Closed Jobs</Label>
              <div className="mt-2 space-y-2">
                {jobs.map((job) => (
                  <label key={job.id} className="flex items-center gap-3 rounded border p-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedJobs[job.id] !== undefined}
                      onChange={() => toggleJob(job.id)}
                    />
                    <span className="flex-1">
                      {job.job_number} — {job.asset?.asset_tag}
                      {job.contract_number ? ` · ${job.contract_number}` : ''}
                    </span>
                    {selectedJobs[job.id] !== undefined && (
                      <Input
                        className="w-32"
                        type="number"
                        min="0"
                        step="0.01"
                        value={selectedJobs[job.id]}
                        onChange={(e) =>
                          setSelectedJobs((prev) => ({ ...prev, [job.id]: e.target.value }))
                        }
                      />
                    )}
                  </label>
                ))}
                {!jobs.length && (
                  <p className="text-sm text-muted-foreground">
                    No billable closed jobs available. Complete and dual-approve a job card first.
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.submit}
                onChange={(e) => setForm({ ...form, submit: e.target.checked })}
              />
              Submit for validation immediately
            </label>

            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Create Invoice'}
            </Button>
          </form>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice #</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Lines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                <TableCell>{invoice.vendor?.name || '—'}</TableCell>
                <TableCell>{formatDate(invoice.invoice_date)}</TableCell>
                <TableCell>
                  {invoice.currency} {Number(invoice.amount).toLocaleString()}
                </TableCell>
                <TableCell>{invoice.lines_count ?? 0}</TableCell>
                <TableCell className="capitalize">{invoice.status.replace(/_/g, ' ')}</TableCell>
                <TableCell>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/invoices/${invoice.id}`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !invoices.length && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No invoices found.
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
