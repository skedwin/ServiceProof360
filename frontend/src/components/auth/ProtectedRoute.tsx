import { Navigate, Outlet, useLocation } from 'react-router';
import Spinner from 'src/views/spinner/Spinner';
import { useAuth } from 'src/context/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Spinner />;
  }

  if (!user) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  if (user.is_platform_admin && !user.is_impersonating && (location.pathname === '/' || location.pathname === '')) {
    return <Navigate to="/platform" replace />;
  }

  return <Outlet />;
}
