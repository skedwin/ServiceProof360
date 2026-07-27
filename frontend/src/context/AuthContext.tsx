import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import api, { ensureCsrf, warmCsrf } from 'src/lib/api';

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  organization_id?: number | null;
  vendor_id?: number | null;
  is_vendor_user?: boolean;
  is_platform_admin?: boolean;
  is_impersonating?: boolean;
  roles: string[];
  permissions: string[];
  organization?: {
    id: number;
    name: string;
    code?: string;
    logo_url?: string | null;
    plan?: string | null;
    subscription_status?: string | null;
    trial_ends_at?: string | null;
    is_locked?: boolean;
    locked_reason?: string | null;
    has_billing_access?: boolean;
  } | null;
  acting_organization?: {
    id: number;
    name: string;
    code?: string;
  } | null;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<AuthUser>;
  adoptSession: (rawUser: any) => AuthUser;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  enterInstitution: (organizationId: number) => Promise<AuthUser>;
  exitInstitution: () => Promise<AuthUser>;
  can: (permission?: string | string[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const USER_CACHE_KEY = 'serviceproof360.user';

function normalizeUser(raw: any): AuthUser {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    phone: raw.phone,
    organization_id: raw.organization_id,
    vendor_id: raw.vendor_id,
    is_vendor_user: Boolean(raw.is_vendor_user ?? raw.vendor_id),
    is_platform_admin: Boolean(raw.is_platform_admin),
    is_impersonating: Boolean(raw.is_impersonating),
    roles: Array.isArray(raw.roles) ? raw.roles : [],
    permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
    organization: raw.organization || null,
    acting_organization: raw.acting_organization || null,
  };
}

function readCachedUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? normalizeUser(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: AuthUser | null) {
  try {
    if (user) {
      sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // ignore quota / private mode
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readCachedUser());
  const [loading, setLoading] = useState(() => readCachedUser() === null);

  const refreshUser = useCallback(async () => {
    try {
      const { data, status } = await api.get('/api/user', {
        validateStatus: (s) => s === 200 || s === 401,
      });
      if (status === 200 && data?.user) {
        const next = normalizeUser(data.user);
        setUser(next);
        writeCachedUser(next);
      } else {
        setUser(null);
        writeCachedUser(null);
      }
    } catch {
      setUser(null);
      writeCachedUser(null);
    }
  }, []);

  useEffect(() => {
    warmCsrf();
    (async () => {
      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string, remember = false) => {
    await ensureCsrf(true);
    const { data } = await api.post('/api/login', { email, password, remember });
    await ensureCsrf(true);
    const next = normalizeUser(data.user);
    setUser(next);
    writeCachedUser(next);
    return next;
  }, []);

  const adoptSession = useCallback((rawUser: any) => {
    const next = normalizeUser(rawUser);
    setUser(next);
    writeCachedUser(next);
    return next;
  }, []);

  const enterInstitution = useCallback(
    async (organizationId: number) => {
      await ensureCsrf(true);
      const { data } = await api.post(`/api/platform/institutions/${organizationId}/enter`);
      return adoptSession(data.user);
    },
    [adoptSession],
  );

  const exitInstitution = useCallback(async () => {
    await ensureCsrf(true);
    const { data } = await api.post('/api/platform/exit-institution');
    return adoptSession(data.user);
  }, [adoptSession]);

  const logout = useCallback(async () => {
    try {
      await ensureCsrf(true);
      await api.post('/api/logout');
    } finally {
      setUser(null);
      writeCachedUser(null);
    }
  }, []);

  const can = useCallback(
    (permission?: string | string[]) => {
      if (!permission) return true;
      if (!user) return false;
      if (user.roles.includes('Super Administrator')) return true;
      const required = Array.isArray(permission) ? permission : [permission];
      return required.some((p) => user.permissions.includes(p));
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      adoptSession,
      logout,
      refreshUser,
      enterInstitution,
      exitInstitution,
      can,
    }),
    [user, loading, login, adoptSession, logout, refreshUser, enterInstitution, exitInstitution, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
