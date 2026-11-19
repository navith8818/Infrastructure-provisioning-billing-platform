// apps/customer-portal/src/lib/api.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL;

export const PUBLIC_WEB_URL =
  process.env.NEXT_PUBLIC_PUBLIC_WEB_URL ||
  process.env.NEXT_PUBLIC_WEBSITE_URL ||
  'http://localhost:3002';

/**
 * Redirects unauthenticated users to the public website home page
 */
export function redirectToPublicWeb() {
  if (typeof window !== 'undefined') {
    window.location.href = PUBLIC_WEB_URL;
  }
}

export async function apiFetch(path: string, options?: RequestInit) {
  return fetch(`${API_URL}${path}`, options);
}

/**
 * Obtains a fresh customer JWT Bearer token using HttpOnly refresh cookie
 */
export async function refreshAccessToken(): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      if (typeof document !== 'undefined') {
        document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
      }
      return null;
    }

    const data = await response.json();
    if (data.accessToken && typeof document !== 'undefined') {
      document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
    }
    return data.accessToken || null;
  } catch {
    return null;
  }
}

/**
 * Fetches live hosting overview and linked websites from NestJS backend
 */
export async function fetchHostingOverview() {
  const token = await refreshAccessToken();

  // If user has no valid session, redirect to public website immediately
  if (!token) {
    redirectToPublicWeb();
    throw new Error('AUTH_REDIRECT: Not authenticated. Redirecting to home page...');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  const res = await fetch(`${API_URL}/customer/hosting/overview`, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  // If session is expired or token rejected
  if (res.status === 401 || res.status === 403) {
    if (typeof document !== 'undefined') {
      document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
    }
    redirectToPublicWeb();
    throw new Error('AUTH_REDIRECT: Session expired. Redirecting to home page...');
  }

  if (!res.ok) {
    throw new Error(`Failed to fetch hosting overview: ${res.statusText}`);
  }

  return res.json();
}

export async function fetchCurrentUser() {
  const token = await refreshAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}