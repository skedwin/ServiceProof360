import { FormEvent, useState } from 'react';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';

const colorMap: Record<string, string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
};

const BCrumb = [{ to: '/', title: 'Home' }, { title: 'QR Verification' }];

export default function Verify() {
  const [qrToken, setQrToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post('/api/assets/scan', { qr_token: qrToken.trim() });
      setResult(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <BreadcrumbComp title="QR Asset Verification" items={BCrumb} />
      <div className="grid gap-6 xl:grid-cols-2">
        <CardBox>
          <h2 className="mb-1 text-lg font-semibold">Scan / Enter QR Token</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Paste a QR token from an asset label to validate contract coverage.
          </p>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div>
              <Label htmlFor="qr_token">QR Token</Label>
              <Input
                id="qr_token"
                className="mt-1.5 font-mono"
                value={qrToken}
                onChange={(e) => setQrToken(e.target.value)}
                placeholder="e.g. 01H..."
                required
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify Asset'}
            </Button>
          </form>
        </CardBox>

        <CardBox>
          <h2 className="mb-4 text-lg font-semibold">Result</h2>
          {!result && (
            <p className="text-sm text-muted-foreground">
              Results appear here with green / amber / red status.
            </p>
          )}
          {result && (
            <div className="space-y-4">
              <div
                className={`rounded-lg border px-4 py-3 text-sm font-semibold uppercase tracking-wide ${
                  colorMap[result.color] || 'bg-slate-100'
                }`}
              >
                {result.status?.replace(/_/g, ' ')}
              </div>
              {result.asset ? (
                <div className="space-y-2 text-sm">
                  <p>
                    <span className="text-muted-foreground">Asset Tag:</span>{' '}
                    <span className="font-medium">{result.asset.asset_tag}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Serial:</span>{' '}
                    <span className="font-medium">{result.asset.serial_number}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Location:</span>{' '}
                    <span className="font-medium">{result.asset.location?.name || '—'}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Contract:</span>{' '}
                    <span className="font-medium">
                      {result.contract?.contract_number || 'Not covered'}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-sm text-destructive">No asset matched this QR token.</p>
              )}
            </div>
          )}
        </CardBox>
      </div>
    </>
  );
}
