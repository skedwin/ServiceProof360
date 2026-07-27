import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api, { ensureCsrf } from 'src/lib/api';
import FullLogo from 'src/layouts/full/shared/logo/FullLogo';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const emailFromQuery = searchParams.get('email') || '';
  const [email, setEmail] = useState(emailFromQuery);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tokenInvalid, setTokenInvalid] = useState(false);
  const missingToken = useMemo(() => !token, [token]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setTokenInvalid(false);
    try {
      await ensureCsrf(true);
      await api.post('/api/reset-password', {
        token,
        email,
        password,
        password_confirmation: passwordConfirmation,
      });
      navigate('/auth/login', { replace: true, state: { resetOk: true } });
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      const first = errors ? (Object.values(errors).flat()[0] as string) : null;
      const message =
        first || err?.response?.data?.message || 'Unable to reset password.';
      setError(message);
      const lower = message.toLowerCase();
      if (
        lower.includes('invalid') ||
        lower.includes('already been used') ||
        lower.includes('expired') ||
        errors?.token
      ) {
        setTokenInvalid(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur px-6 py-8 sm:px-8 sm:py-10">
        <div className="mb-6">
          <FullLogo to="/auth/login" layout="stacked" showName={false} showSubtitle />
        </div>
        <h1 className="text-xl font-semibold text-center mb-1">Set a new password</h1>
        {missingToken || tokenInvalid ? (
          <div className="text-center space-y-4 mt-4">
            <p className="text-sm text-destructive">
              {missingToken
                ? 'Reset link is invalid or incomplete.'
                : error || 'This reset link is invalid or has already been used.'}
            </p>
            <Link
              to={email ? `/auth/forgot-password?email=${encodeURIComponent(email)}` : '/auth/forgot-password'}
              className="text-primary text-sm font-medium"
            >
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form className="space-y-4 mt-6" onSubmit={onSubmit}>
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                className="mt-1.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>New password</Label>
              <Input
                type="password"
                className="mt-1.5"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <Label>Confirm password</Label>
              <Input
                type="password"
                className="mt-1.5"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
