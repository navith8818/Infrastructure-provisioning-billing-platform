// apps/customer-portal/src/lib/api.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export const PUBLIC_WEB_URL =
  process.env.NEXT_PUBLIC_PUBLIC_WEB_URL ||
  process.env.NEXT_PUBLIC_WEBSITE_URL ||
  'http://localhost:3002';

// Keep access token strictly in memory (never localStorage) to prevent XSS theft
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

// Single-flight promise to prevent concurrent /auth/refresh rotation race conditions
let refreshPromise: Promise<string | null> | null = null;

/**
 * Redirects unauthenticated users to the public website home page
 */
export function redirectToPublicWeb() {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
  }
  if (typeof window !== 'undefined') {
    window.location.href = PUBLIC_WEB_URL;
  }
}

export async function apiFetch(path: string, options?: RequestInit) {
  return fetch(`${API_URL}${path}`, options);
}

/**
 * Obtains a fresh customer JWT Bearer token using the HttpOnly refresh cookie.
 * Deduplicates simultaneous calls and caches the short-lived access token in memory.
 */
export async function refreshAccessToken(forceRefresh = false): Promise<string | null> {
  // 1. Return valid in-memory token if not forcing a refresh
  if (!forceRefresh && cachedAccessToken && Date.now() < tokenExpiresAt) {
    return cachedAccessToken;
  }

  // 2. If a refresh is already in progress, await the same request
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 403) {
        cachedAccessToken = null;
        tokenExpiresAt = 0;
        if (typeof document !== 'undefined') {
          document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
        }
        return null;
      }

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      if (data.accessToken) {
        cachedAccessToken = data.accessToken;
        // Backend access token lasts 15m; cache safely for 10m in memory
        tokenExpiresAt = Date.now() + 10 * 60 * 1000;

        if (typeof document !== 'undefined') {
          document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
        }
        return cachedAccessToken;
      }

      return null;
    } catch (err) {
      console.warn('Token refresh network/timeout notice:', err);
      return null;
    } finally {
      clearTimeout(timeout);
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Helper to make an authenticated GET request with automatic 1-time refresh retry on 401
 */
async function authenticatedGet(path: string): Promise<Response> {
  let token = await refreshAccessToken();

  if (!token) {
    redirectToPublicWeb();
    throw new Error('AUTH_REDIRECT: Not authenticated. Redirecting to home page...');
  }

  let res = await fetch(`${API_URL}${path}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
    cache: 'no-store',
  });

  // If access token expired mid-session, force one refresh and retry
  if (res.status === 401) {
    token = await refreshAccessToken(true);
    if (!token) {
      redirectToPublicWeb();
      throw new Error('AUTH_REDIRECT: Session expired. Redirecting to home page...');
    }

    res = await fetch(`${API_URL}${path}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
      cache: 'no-store',
    });
  }

  if (res.status === 401 || res.status === 403) {
    redirectToPublicWeb();
    throw new Error('AUTH_REDIRECT: Session expired. Redirecting to home page...');
  }

  return res;
}

/**
 * Fetches live hosting overview and linked websites from NestJS backend
 */
export async function fetchHostingOverview() {
  const res = await authenticatedGet('/customer/hosting/overview');

  if (!res.ok) {
    throw new Error(`Failed to fetch hosting overview: ${res.statusText}`);
  }

  return res.json();
}

/**
 * Fetches the authenticated customer profile from /auth/me
 */
export async function fetchCurrentUser() {
  const token = await refreshAccessToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
      cache: 'no-store',
    });

    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}