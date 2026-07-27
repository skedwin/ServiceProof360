import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/context/AuthContext';
import api, { ensureCsrf } from 'src/lib/api';
import FullLogo from 'src/layouts/full/shared/logo/FullLogo';
import Spinner from 'src/views/spinner/Spinner';

export default function OrgRegister() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{ email: string; org: string } | null>(null);
  const [form, setForm] = useState({
    organization_name: '',
    organization_code: '',
    organization_type: 'corporate',
    city: '',
    country: 'Kenya',
    planning_year_type: 'fiscal',
    admin_name: '',
    admin_email: '',
    admin_phone: '',
    password: '',
    password_confirmation: '',
  });

  if (loading) {
    return <Spinner />;
  }

  if (user) {
    return (
      <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
        <div className="w-full max-w-[420px] rounded-2xl border bg-white/90 px-6 py-8 text-center shadow-sm">
          <FullLogo to="/" layout="stacked" showName showSubtitle />
          <p className="mt-6 text-sm text-muted-foreground">
            You&apos;re signed in as <span className="font-medium text-foreground">{user.email}</span>.
            Sign out to register a new institution.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button onClick={() => navigate('/', { replace: true })}>Go to dashboard</Button>
            <Button
              variant="outline"
              onClick={async () => {
                await logout();
              }}
            >
              Sign out and register
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await ensureCsrf(true);
      const { data } = await api.post('/api/organizations/register', {
        ...form,
        organization_code: form.organization_code || undefined,
      });
      setSubmitted({
        email: data.email || form.admin_email,
        org: data.organization?.name || form.organization_name,
      });
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? Object.values(errors).flat()[0] : null;
      setError((first as string) || err?.response?.data?.message || 'Unable to register institution.');
    } finally {
      setSaving(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
        <div className="w-full max-w-[480px] rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur px-6 py-8 sm:px-8 sm:py-10 text-center">
          <FullLogo to="/auth/login" layout="stacked" showName={false} showSubtitle />
          <h1 className="text-xl font-semibold mt-6 mb-2">Application submitted</h1>
          <p className="text-sm text-muted-foreground mb-4">
            We received the registration for <span className="font-medium text-foreground">{submitted.org}</span>.
            A confirmation was sent to <span className="font-medium text-foreground">{submitted.email}</span>.
          </p>
          <p className="text-sm text-muted-foreground mb-6">
            A platform administrator must approve your institution before you can sign in. You will get another email when that happens.
          </p>
          <Button asChild className="w-full">
            <Link to="/auth/login">Back to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
      <div className="w-full max-w-[560px]">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur px-6 py-8 sm:px-8 sm:py-10">
          <div className="mb-6">
            <FullLogo to="/auth/login" layout="stacked" showName={false} showSubtitle />
          </div>
          <h1 className="text-xl font-semibold text-center mb-1">Register your institution</h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            Submit an application. Access starts after platform approval (we email you).
          </p>

          <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
            {error && <p className="sm:col-span-2 text-sm text-destructive text-center">{error}</p>}

            <div className="sm:col-span-2">
              <Label>Institution name</Label>
              <Input
                className="mt-1.5"
                value={form.organization_name}
                onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Institution code (optional)</Label>
              <Input
                className="mt-1.5"
                placeholder="Auto from name"
                value={form.organization_code}
                onChange={(e) => setForm({ ...form, organization_code: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <Label>Type</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.organization_type}
                onChange={(e) => setForm({ ...form, organization_type: e.target.value })}
              >
                <option value="government">Government</option>
                <option value="education">Education</option>
                <option value="healthcare">Healthcare</option>
                <option value="corporate">Corporate</option>
                <option value="ngo">NGO</option>
              </select>
            </div>
            <div>
              <Label>City</Label>
              <Input
                className="mt-1.5"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <Label>Planning year</Label>
              <select
                className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={form.planning_year_type}
                onChange={(e) => setForm({ ...form, planning_year_type: e.target.value })}
              >
                <option value="fiscal">Fiscal (Jul–Jun)</option>
                <option value="calendar">Calendar (Jan–Dec)</option>
              </select>
            </div>

            <div className="sm:col-span-2 border-t pt-3 mt-1">
              <p className="text-sm font-medium mb-2">Administrator account</p>
            </div>
            <div>
              <Label>Your name</Label>
              <Input
                className="mt-1.5"
                value={form.admin_name}
                onChange={(e) => setForm({ ...form, admin_name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Work email</Label>
              <Input
                type="email"
                className="mt-1.5"
                value={form.admin_email}
                onChange={(e) => setForm({ ...form, admin_email: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Password</Label>
              <Input
                type="password"
                className="mt-1.5"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={8}
              />
            </div>
            <div>
              <Label>Confirm password</Label>
              <Input
                type="password"
                className="mt-1.5"
                value={form.password_confirmation}
                onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                required
                minLength={8}
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Submitting...' : 'Submit application'}
              </Button>
            </div>
          </form>

          <p className="text-sm text-center mt-6 text-muted-foreground">
            Already approved?{' '}
            <Link to="/auth/login" className="text-primary font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
