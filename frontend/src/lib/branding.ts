import api from 'src/lib/api';

export type AppBranding = {
  name: string;
  product_name?: string;
  code?: string | null;
  logo_url: string | null;
  found?: boolean;
};

const fallback: AppBranding = {
  name: 'ServiceProof360',
  product_name: 'ServiceProof360',
  code: null,
  logo_url: null,
};

const cacheByKey = new Map<string, AppBranding>();
const inflightByKey = new Map<string, Promise<AppBranding>>();

function cacheKey(orgCode?: string | null) {
  return (orgCode || '').trim().toUpperCase() || '_default';
}

export function clearBrandingCache() {
  cacheByKey.clear();
  inflightByKey.clear();
}

export function rememberOrgCode(orgCode: string | null | undefined) {
  try {
    if (orgCode) {
      sessionStorage.setItem('serviceproof360.org', orgCode.toUpperCase());
    }
  } catch {
    // ignore
  }
}

export function readRememberedOrgCode(): string | null {
  try {
    return sessionStorage.getItem('serviceproof360.org');
  } catch {
    return null;
  }
}

export async function fetchBranding(orgCode?: string | null, force = false): Promise<AppBranding> {
  const key = cacheKey(orgCode);

  if (!force && cacheByKey.has(key)) {
    return cacheByKey.get(key)!;
  }

  if (!force && inflightByKey.has(key)) {
    return inflightByKey.get(key)!;
  }

  const promise = api
    .get('/api/branding', {
      params: orgCode ? { org: orgCode } : undefined,
    })
    .then(({ data }) => {
      const branding: AppBranding = {
        name: data?.name || fallback.name,
        product_name: data?.product_name || fallback.product_name,
        code: data?.code || null,
        logo_url: data?.logo_url || null,
        found: data?.found,
      };
      cacheByKey.set(key, branding);
      return branding;
    })
    .catch(() => fallback)
    .finally(() => {
      inflightByKey.delete(key);
    });

  inflightByKey.set(key, promise);
  return promise;
}
