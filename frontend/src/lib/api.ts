import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

// Empty = same origin (Vite proxy in dev, Laravel host in production)
const apiBase = import.meta.env.VITE_API_URL || '';

export const api = axios.create({
  baseURL: apiBase,
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export function readXsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function applyXsrfHeader(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const token = readXsrfToken();
  if (token) {
    config.headers.set('X-XSRF-TOKEN', token);
  }
  return config;
}

let csrfRequest: Promise<void> | null = null;
let csrfWarmed = false;

/**
 * Fetch a CSRF cookie that matches the current session.
 * Always refresh when `force` is true (e.g. after login or a 419).
 * Otherwise refresh once per page load so a stale leftover cookie is not reused.
 */
export async function ensureCsrf(force = false): Promise<void> {
  if (!force && csrfWarmed && readXsrfToken()) {
    return;
  }

  if (force) {
    csrfWarmed = false;
  }

  if (!csrfRequest) {
    csrfRequest = axios
      .get(`${apiBase}/sanctum/csrf-cookie`, {
        withCredentials: true,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      })
      .then(() => {
        csrfWarmed = true;
      })
      .finally(() => {
        csrfRequest = null;
      });
  }

  await csrfRequest;
}

/** Warm CSRF cookie in the background without blocking first paint. */
export function warmCsrf(): void {
  void ensureCsrf(false);
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  const isMutating = ['post', 'put', 'patch', 'delete'].includes(method);

  if (isMutating) {
    await ensureCsrf();
  }

  // Let the browser set multipart boundary — a fixed Content-Type breaks file uploads.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }

  return applyXsrfHeader(config);
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _csrfRetry?: boolean }) | undefined;

    if (error.response?.status === 419 && original && !original._csrfRetry) {
      original._csrfRetry = true;
      // Stale cookie must be replaced — never skip refresh on retry.
      await ensureCsrf(true);
      return api.request(applyXsrfHeader(original));
    }

    return Promise.reject(error);
  },
);

export default api;
