import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/context/AuthContext';
import { rememberOrgCode } from 'src/lib/branding';

const AuthLogin = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const next = await login(email, password, remember);
      if (next.organization?.code) {
        rememberOrgCode(next.organization.code);
      } else if (searchParams.get('org')) {
        rememberOrgCode(searchParams.get('org'));
      }
      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname;
      if (next.is_platform_admin) {
        navigate(from || '/platform', { replace: true });
      } else {
        navigate(from || '/', { replace: true });
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.errors?.email?.[0] ||
          'Invalid login credentials.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="w-full space-y-4" onSubmit={onSubmit}>
      {(location.state as { resetOk?: boolean })?.resetOk && (
        <p className="text-sm text-emerald-700 text-center">Password updated. You can sign in now.</p>
      )}
      {error && <p className="text-sm text-destructive text-center">{error}</p>}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          className="mt-1.5"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="userpwd">Password</Label>
        <Input
          id="userpwd"
          name="password"
          type="password"
          className="mt-1.5"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <div className="flex items-center justify-center gap-2 py-1">
        <Checkbox
          id="accept"
          className="checkbox"
          checked={remember}
          onCheckedChange={(checked) => setRemember(Boolean(checked))}
        />
        <Label htmlFor="accept" className="opacity-90 font-normal cursor-pointer">
          Remember this device
        </Label>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Signing in...' : 'Sign in'}
      </Button>
      <p className="text-sm text-center">
        <Link to="/auth/forgot-password" className="text-primary font-medium">
          Forgot password?
        </Link>
      </p>
    </form>
  );
};

export default AuthLogin;
