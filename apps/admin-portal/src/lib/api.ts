// apps/admin-portal/src/lib/api.ts
import { refreshAdminToken } from './auth-api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

let inMemoryAccessToken: string | null = null;

export function setApiAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getApiAccessToken(): string | null {
  return inMemoryAccessToken;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  headers.set('Accept', 'application/json');
  headers.set('X-Client-Version', '2.0.0');
  headers.set('X-Portal-Scope', 'ADMIN_PORTAL');

  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (
    response.status === 401 &&
    !path.includes('/auth/staff/login') &&
    !path.includes('/auth/refresh')
  ) {
    const freshToken = await refreshAdminToken();
    if (freshToken) {
      setApiAccessToken(freshToken);
      headers.set('Authorization', `Bearer ${freshToken}`);
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });
    } else {
      setApiAccessToken(null);
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login?reason=revoked';
      }
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const msg = Array.isArray(errorData.message)
      ? errorData.message.join('. ')
      : errorData.message || `Request failed with status ${response.status}`;
    throw new Error(msg);
  }

  return response.json();
}