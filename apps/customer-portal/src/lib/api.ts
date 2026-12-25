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

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function clearClientAuthState() {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem('ss_user_name');
    localStorage.removeItem('ss_user_email');
  }
}

/**
 * Redirects unauthenticated users to the public website home page
 */
export function redirectToPublicWeb() {
  clearClientAuthState();
  if (typeof window !== 'undefined') {
    window.location.href = PUBLIC_WEB_URL;
  }
}

/**
 * Clears local portal auth state and redirects directly to the Member 01 login page
 */
export function clearClientAuthAndRedirectToLogin() {
  clearClientAuthState();
  if (typeof window !== 'undefined') {
    window.location.href = `${PUBLIC_WEB_URL}/login`;
  }
}

/**
 * Calls Member 01's POST /auth/logout to revoke the current UserSession in PostgreSQL
 * and clear the HttpOnly refresh cookie, then redirects to login.
 */
export async function logoutCustomer(): Promise<void> {
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Proceed with client cleanup even if the network request fails
  } finally {
    clearClientAuthAndRedirectToLogin();
  }
}

export async function apiFetch(path: string, options?: RequestInit) {
  return fetch(`${API_URL}${path}`, options);
}

/**
 * Obtains a fresh customer JWT Bearer token using the HttpOnly refresh cookie.
 * Deduplicates simultaneous calls and caches the short-lived access token in memory.
 */
export async function refreshAccessToken(
  forceRefresh = false,
): Promise<string | null> {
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
        clearClientAuthState();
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

async function extractErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = await res.json();
    if (Array.isArray(body?.message) && body.message.length > 0) {
      return String(body.message[0]);
    }
    if (typeof body?.message === 'string' && body.message.trim().length > 0) {
      return body.message;
    }
  } catch {
    // Response body is not JSON
  }
  return fallback;
}

export interface AuthenticatedRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /**
   * When true (e.g. change-password verifying currentPassword), a 401 error
   * from the endpoint is surfaced as an ApiError instead of redirecting to login.
   */
  skipAuthRedirectOn401?: boolean;
}

/**
 * Executes an authenticated JSON request against the NestJS API with automatic
 * single-retry access-token refresh and typed ApiError handling.
 */
export async function authenticatedRequest<T>(
  path: string,
  options: AuthenticatedRequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, skipAuthRedirectOn401 = false } = options;

  let token = await refreshAccessToken();

  if (!token) {
    redirectToPublicWeb();
    throw new ApiError(401, 'Not authenticated. Redirecting to sign in...');
  }

  const execute = (bearerToken: string) =>
    fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bearerToken}`,
      },
      credentials: 'include',
      cache: 'no-store',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  let res = await execute(token);

  // Retry once with a fresh token on 401 ONLY for standard session-expiry endpoints
  if (res.status === 401 && !skipAuthRedirectOn401) {
    token = await refreshAccessToken(true);
    if (!token) {
      redirectToPublicWeb();
      throw new ApiError(401, 'Session expired. Redirecting to sign in...');
    }
    res = await execute(token);
  }

  if (res.status === 401 && !skipAuthRedirectOn401) {
    redirectToPublicWeb();
    throw new ApiError(401, 'Session expired. Redirecting to sign in...');
  }

  if (res.status === 403 && !skipAuthRedirectOn401) {
    const message = await extractErrorMessage(
      res,
      'Access denied for this account.',
    );
    redirectToPublicWeb();
    throw new ApiError(403, message);
  }

  if (!res.ok) {
    const message = await extractErrorMessage(
      res,
      res.statusText || 'Request failed',
    );
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

/**
 * Fetches live hosting overview and linked websites from NestJS backend
 */
export async function fetchHostingOverview() {
  return authenticatedRequest('/customer/hosting/overview', { method: 'GET' });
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