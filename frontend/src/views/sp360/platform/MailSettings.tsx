import { FormEvent, useEffect, useState } from 'react';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import CardBox from 'src/components/shared/CardBox';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api from 'src/lib/api';
import { useAuth } from 'src/context/AuthContext';

const BCrumb = [
  { to: '/platform/institutions', title: 'Platform' },
  { title: 'SMTP / Email' },
];

type MailConfig = {
  mailer: string;
  host?: string | null;
  port?: number;
  username?: string | null;
  password_set?: boolean;
  encryption?: string | null;
  from_address?: string | null;
  from_name?: string | null;
  source?: string;
};

export default function PlatformMailSettings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [errorHint, setErrorHint] = useState('');
  const [errorTechnical, setErrorTechnical] = useState('');
  const [message, setMessage] = useState('');
  const [testTo, setTestTo] = useState(user?.email || '');
  const [form, setForm] = useState({
    mailer: 'smtp',
    host: '',
    port: '587',
    username: '',
    password: '',
    encryption: 'tls',
    from_address: '',
    from_name: 'ServiceProof360',
  });

  const load = () => {
    setLoading(true);
    api
      .get('/api/platform/mail')
      .then((res) => {
        const mail = (res.data.mail || {}) as MailConfig;
        setForm({
          mailer: mail.mailer || 'smtp',
          host: mail.host || '',
          port: String(mail.port || 587),
          username: mail.username || '',
          password: '',
          encryption: mail.encryption || 'tls',
          from_address: mail.from_address || '',
          from_name: mail.from_name || 'ServiceProof360',
        });
        setMessage(
          mail.source === 'database'
            ? 'Using SMTP settings saved in the platform portal.'
            : 'Using defaults from .env until you save SMTP settings here.',
        );
      })
      .catch(() => setError('Unable to load mail settings.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const clearFeedback = () => {
    setError('');
    setErrorHint('');
    setErrorTechnical('');
    setMessage('');
  };

  const applyApiError = (err: any, fallback: string) => {
    const mailError = err?.response?.data?.mail_error;
    const errors = err?.response?.data?.errors;
    const first = errors ? Object.values(errors).flat()[0] : null;
    setError((mailError?.message as string) || (first as string) || err?.response?.data?.message || fallback);
    setErrorHint((mailError?.hint as string) || '');
    setErrorTechnical((mailError?.technical as string) || '');
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    clearFeedback();
    try {
      const { data } = await api.put('/api/platform/mail', {
        ...form,
        port: Number(form.port) || 587,
        password: form.password || undefined,
        encryption: form.encryption === 'none' ? null : form.encryption,
      });
      setForm((f) => ({ ...f, password: '' }));
      setMessage(data.message || 'SMTP settings saved.');
      if (data.mail) {
        setMessage(
          `${data.message} Source: ${data.mail.source === 'database' ? 'platform portal' : '.env'}.`,
        );
      }
    } catch (err: any) {
      applyApiError(err, 'Unable to save SMTP settings.');
    } finally {
      setSaving(false);
    }
  };

  const onTest = async () => {
    setTesting(true);
    clearFeedback();
    try {
      const { data } = await api.post('/api/platform/mail/test', { to: testTo });
      setMessage(data.message || 'Test email sent.');
    } catch (err: any) {
      applyApiError(err, 'Test email failed.');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <p className="p-6 text-sm text-muted-foreground">Loading mail settings…</p>;
  }

  return (
    <>
      <BreadcrumbComp title="SMTP / Email" items={BCrumb} />
      <div className="grid gap-4 lg:grid-cols-3">
        <CardBox className="lg:col-span-2">
          <h2 className="text-lg font-semibold mb-1">Outbound email (SMTP)</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Used for onboarding approvals, invitations, and system notices. Password is stored encrypted.
          </p>
          {error && (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950 space-y-1.5">
              <p className="font-medium">{error}</p>
              {errorHint && <p className="text-rose-800/90">{errorHint}</p>}
              {errorTechnical && (
                <details className="pt-1">
                  <summary className="cursor-pointer text-xs text-rose-700/80">Technical details</summary>
                  <p className="mt-1 text-xs break-all text-rose-700/80 font-mono">{errorTechnical}</p>
                </details>
              )}
            </div>
          )}
          {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}

          <form className="grid gap-3 md:grid-cols-2" onSubmit={onSave}>
            <div>
              <Label>Mailer</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.mailer}
                onChange={(e) => setForm({ ...form, mailer: e.target.value })}
              >
                <option value="smtp">SMTP</option>
                <option value="log">Log only (dev)</option>
              </select>
            </div>
            <div>
              <Label>Encryption</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.encryption || 'tls'}
                onChange={(e) => setForm({ ...form, encryption: e.target.value })}
              >
                <option value="tls">TLS (port 587)</option>
                <option value="ssl">SSL / SMTPS (port 465)</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <Label>Host</Label>
              <Input
                className="mt-1.5"
                placeholder="smtp.gmail.com / smtp.office365.com"
                value={form.host}
                onChange={(e) => setForm({ ...form, host: e.target.value })}
                disabled={form.mailer !== 'smtp'}
              />
            </div>
            <div>
              <Label>Port</Label>
              <Input
                className="mt-1.5"
                value={form.port}
                onChange={(e) => setForm({ ...form, port: e.target.value })}
                disabled={form.mailer !== 'smtp'}
              />
            </div>
            <div>
              <Label>Username</Label>
              <Input
                className="mt-1.5"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                disabled={form.mailer !== 'smtp'}
                autoComplete="off"
              />
            </div>
            <div>
              <Label>Password {form.mailer === 'smtp' ? '(leave blank to keep current)' : ''}</Label>
              <Input
                type="password"
                className="mt-1.5"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                disabled={form.mailer !== 'smtp'}
                autoComplete="new-password"
              />
            </div>
            <div>
              <Label>From address</Label>
              <Input
                type="email"
                className="mt-1.5"
                value={form.from_address}
                onChange={(e) => setForm({ ...form, from_address: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>From name</Label>
              <Input
                className="mt-1.5"
                value={form.from_name}
                onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                required
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save SMTP settings'}
              </Button>
            </div>
          </form>
        </CardBox>

        <CardBox>
          <h3 className="font-semibold mb-2">Send test email</h3>
          <p className="text-sm text-muted-foreground mb-3">
            Saves must be done first. Uses the active mailer (portal or .env).
          </p>
          <Label>Recipient</Label>
          <Input
            type="email"
            className="mt-1.5 mb-3"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
          />
          <Button className="w-full" variant="outline" disabled={testing || !testTo} onClick={onTest}>
            {testing ? 'Sending…' : 'Send test'}
          </Button>
          <div className="mt-6 text-xs text-muted-foreground space-y-2">
            <p className="font-medium text-foreground">Common providers</p>
            <p>Gmail: smtp.gmail.com · 587 · TLS · app password</p>
            <p>Microsoft 365: smtp.office365.com · 587 · TLS</p>
            <p>Mailtrap (dev): sandbox.smtp.mailtrap.io · 587</p>
          </div>
        </CardBox>
      </div>
    </>
  );
}
