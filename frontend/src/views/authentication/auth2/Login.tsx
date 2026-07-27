import { useEffect } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import AuthLogin from '../authforms/AuthLogin';
import FullLogo from 'src/layouts/full/shared/logo/FullLogo';
import { useAuth } from 'src/context/AuthContext';
import { rememberOrgCode } from 'src/lib/branding';
import Spinner from 'src/views/spinner/Spinner';

const Login = () => {
  const { user, loading } = useAuth();
  const [searchParams] = useSearchParams();
  const orgCode = searchParams.get('org');

  useEffect(() => {
    if (orgCode) {
      rememberOrgCode(orgCode);
    }
  }, [orgCode]);

  if (loading) {
    return <Spinner />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen w-full grid place-items-center px-4 py-10 bg-gradient-to-b from-sky-50 via-white to-slate-100">
      <div className="w-full max-w-[420px]">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur px-6 py-8 sm:px-8 sm:py-10">
          <div className="mb-6">
            <FullLogo to="/auth/login" layout="stacked" showName showSubtitle orgCode={orgCode} />
          </div>
          <p className="text-sm text-muted-foreground text-center mb-6">
            Sign in to continue
          </p>
          <AuthLogin />
          <p className="text-sm text-center mt-6 text-muted-foreground">
            New institution?{' '}
            <Link to="/auth/register" className="text-primary font-medium">
              Register workspace
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
