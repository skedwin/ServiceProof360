import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import api, { ensureCsrf } from 'src/lib/api';
import FullLogo from 'src/layouts/full/shared/logo/FullLogo';

export default function ForgotPassword() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await ensureCsrf(true);
      await api.post('/api/forgot-password', { email });
      setDone(true);
    } catch (err: any) {
      setError(
        err?.response?.data?.errors?.email?.[0] ||
          err?.response?.data?.message ||
          'Unable to send reset link.',
      );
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
        <h1 className="text-xl font-semibold text-center mb-1">Forgot password</h1>
        <p className="text-sm text-muted-foreground text-center mb-6">
          Enter your email and we will send a reset link if the account is active.
        </p>
        {done ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-emerald-700">
              If that email is registered and active, a reset link has been sent. Check your inbox.
            </p>
            <Link to="/auth/login" className="text-primary text-sm font-medium">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={onSubmit}>
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                className="mt-1.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending…' : 'Send reset link'}
            </Button>
            <p className="text-sm text-center text-muted-foreground">
              <Link to="/auth/login" className="text-primary font-medium">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
