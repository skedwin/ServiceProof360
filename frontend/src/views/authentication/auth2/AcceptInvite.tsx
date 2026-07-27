import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/context/AuthContext';
import api, { ensureCsrf } from 'src/lib/api';
import { rememberOrgCode } from 'src/lib/branding';
import FullLogo from 'src/layouts/full/shared/logo/FullLogo';
import Spinner from 'src/views/spinner/Spinner';

type InviteInfo = {
  name: string;
  email: string;
  role: string;
  organization?: {
    id: number;
    name: string;
    code: string;
    logo_url?: string | null;
  } | null;
};

export default function AcceptInvite() {
  const { token } = useParams<{ token: string }>();
  const { user, loading, adoptSession } = useAuth();
  const navigate = useNavigate();
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [invalidMessage, setInvalidMessage] = useState('');
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    password: '',
    password_confirmation: '',
    phone: '',
  });

  useEffect(() => {
    if (!token) return;
    setLoadingInvite(true);
    api
      .get(`/api/invitations/${token}`, {
        validateStatus: (s) => s === 200 || s === 410 || s === 404,
      })
      .then((res) => {
        if (res.status === 200 && res.data?.valid) {
          setInvite(res.data.invitation);
          setForm((f) => ({ ...f, name: res.data.invitation.name || '' }));
          if (res.data.invitation?.organization?.code) {
            rememberOrgCode(res.data.invitation.organization.code);
          }
        } else {
          setInvalidMessage(res.data?.message || 'This invitation is no longer valid.');
        }
      })
      .catch(() => setInvalidMessage('Unable to load invitation.'))
      .finally(() => setLoadingInvite(false));
  }, [token]);

  if (loading || loadingInvite) {
    return <Spinner />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError('');
    try {
      await ensureCsrf(true);
      const { data } = await api.post(`/api/invitations/${token}/accept`, form);
      await ensureCsrf(true);
      adoptSession(data.user);
      navigate('/', { replace: true });
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? Object.values(errors).flat()[0] : null;
      setError((first as string) || err?.response?.data?.message || 'Unable to accept invitation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
      <div className="w-full max-w-[440px]">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur px-6 py-8 sm:px-8 sm:py-10">
          <div className="mb-6">
            <FullLogo
              to="/auth/login"
              layout="stacked"
              showName
              showSubtitle
              orgCode={invite?.organization?.code}
              overrideName={invite?.organization?.name}
              overrideLogoUrl={invite?.organization?.logo_url}
            />
          </div>

          {invalidMessage ? (
            <div className="text-center space-y-4">
              <p className="text-sm text-destructive">{invalidMessage}</p>
              <Link to="/auth/login" className="text-primary text-sm font-medium">
                Go to sign in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-semibold text-center mb-1">Accept invitation</h1>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Join as <span className="font-medium text-foreground">{invite?.role}</span> · {invite?.email}
              </p>
              <form className="space-y-4" onSubmit={onSubmit}>
                {error && <p className="text-sm text-destructive text-center">{error}</p>}
                <div>
                  <Label>Your name</Label>
                  <Input
                    className="mt-1.5"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label>Phone (optional)</Label>
                  <Input
                    className="mt-1.5"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Create password</Label>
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
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? 'Creating account...' : 'Join workspace'}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
