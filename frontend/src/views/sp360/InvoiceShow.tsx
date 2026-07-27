import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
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
import { downloadAuthenticatedFile } from 'src/lib/download';
import { useAuth } from 'src/context/AuthContext';

export default function InvoiceShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const [invoice, setInvoice] = useState<any>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = () => {
    api
      .get(`/api/invoices/${id}`)
      .then((res) => setInvoice(res.data.invoice))
      .catch(() => setError('Unable to load invoice.'));
  };

  useEffect(load, [id]);

  const run = async (path: string, body?: object) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(`/api/invoices/${id}/${path}`, body || {});
      setMessage(data.message);
      setInvoice(data.invoice);
    } catch (err: any) {
      setError(err?.response?.data?.message || `Action failed: ${path}`);
      load();
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async () => {
    setDownloading(true);
    setError('');
    try {
      await downloadAuthenticatedFile(
        `/api/invoices/${id}/pdf`,
        `${invoice?.invoice_number || 'invoice'}-job-summary.pdf`
      );
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to download summary PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const BCrumb = [
    { to: '/', title: 'Home' },
    { to: '/invoices', title: 'Invoices' },
    { title: invoice?.invoice_number || 'Invoice' },
  ];

  const checks = invoice?.validation_checks || {};

  const contractLabel =
    invoice?.contract?.contract_number ||
    [
      ...new Set(
        (invoice?.lines || [])
          .map((line: any) => line.job_card?.contract?.contract_number)
          .filter(Boolean)
      ),
    ].join(', ') ||
    '—';

  return (
    <>
      <BreadcrumbComp title={invoice?.invoice_number || 'Invoice Detail'} items={BCrumb} />
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}

      {invoice && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-3">
            <CardBox className="xl:col-span-2 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{invoice.invoice_number}</h2>
                  <p className="text-sm text-muted-foreground">{invoice.vendor?.name}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase">
                  {invoice.status.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Amount</p>
                  <p className="font-medium">
                    {invoice.currency} {Number(invoice.amount).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Invoice Date</p>
                  <p className="font-medium">{formatDate(invoice.invoice_date)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Due Date</p>
                  <p className="font-medium">{formatDate(invoice.due_date)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Contract</p>
                  <p className="font-medium">
                    {invoice.contract?.id ? (
                      <Link className="text-primary hover:underline" to={`/contracts/${invoice.contract.id}`}>
                        {contractLabel}
                      </Link>
                    ) : (
                      contractLabel
                    )}
                  </p>
                </div>
              </div>
              {invoice.dispute_reason && (
                <p className="text-sm text-destructive">Dispute: {invoice.dispute_reason}</p>
              )}
            </CardBox>

            <CardBox className="space-y-2">
              <h3 className="font-semibold">Actions</h3>
              <Button
                className="w-full"
                variant="outline"
                disabled={downloading || busy}
                onClick={downloadPdf}
              >
                {downloading ? 'Preparing PDF...' : 'Download Job Summary PDF'}
              </Button>
              {can('manage invoices') && ['draft', 'disputed'].includes(invoice.status) && (
                <Button className="w-full" disabled={busy} onClick={() => run('submit')}>
                  Submit for Validation
                </Button>
              )}
              {can('validate invoices') &&
                ['submitted', 'under_validation', 'disputed'].includes(invoice.status) && (
                  <Button className="w-full" disabled={busy} onClick={() => run('validate')}>
                    Run Validation
                  </Button>
                )}
              {can('validate invoices') && invoice.status === 'validated' && (
                <Button className="w-full" disabled={busy} onClick={() => run('approve-payment')}>
                  Approve Payment
                </Button>
              )}
              {can('validate invoices') &&
                !['payment_approved', 'disputed'].includes(invoice.status) && (
                  <Button
                    className="w-full"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run('dispute', { reason: 'Manual dispute from finance review.' })
                    }
                  >
                    Mark Disputed
                  </Button>
                )}
            </CardBox>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <CardBox>
              <h3 className="mb-4 font-semibold">Linked Job Cards</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead>Contract</TableHead>
                    <TableHead>Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(invoice.lines || []).map((line: any) => (
                    <TableRow key={line.id}>
                      <TableCell>
                        <Link
                          className="text-primary hover:underline"
                          to={`/job-cards/${line.job_card_id}`}
                        >
                          {line.job_card?.job_number || line.job_card_id}
                        </Link>
                      </TableCell>
                      <TableCell>{line.job_card?.asset?.asset_tag || '—'}</TableCell>
                      <TableCell>
                        {line.job_card?.contract?.id ? (
                          <Link
                            className="text-primary hover:underline"
                            to={`/contracts/${line.job_card.contract.id}`}
                          >
                            {line.job_card.contract.contract_number}
                          </Link>
                        ) : (
                          line.job_card?.contract?.contract_number || '—'
                        )}
                      </TableCell>
                      <TableCell>
                        {invoice.currency} {Number(line.amount).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardBox>

            <CardBox className="space-y-3">
              <h3 className="font-semibold">Validation Checks</h3>
              {Object.keys(checks).length ? (
                Object.entries(checks).map(([key, value]: any) => (
                  <div
                    key={key}
                    className={`rounded-lg border p-3 text-sm ${
                      value.ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
                    }`}
                  >
                    <p className="font-medium capitalize">{key.replace(/_/g, ' ')}</p>
                    <p className="text-muted-foreground">{value.message}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  Run validation to evaluate asset coverage, dual approvals, and line integrity.
                </p>
              )}
            </CardBox>
          </div>
        </div>
      )}
    </>
  );
}
