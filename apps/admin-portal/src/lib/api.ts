import { FishOff } from 'lucide-react';
import { refreshAdminToken } from './auth-api';
import { attemptToFulfillDynamicSegmentFromBFCache } from 'next/dist/client/components/segment-cache/cache';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

let inMemoryAccessToken: string | null = null;

export function setApiAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getApiAccessToken(): string | null {
  return inMemoryAccessToken;
}

export async function apiFetch<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {

  const headers = new Headers(options.headers || {});

  headers.set('Content-Type', 'application/json');
  headers.set('Accept', 'application/json');
  headers.set('X-Client-Version', '2.0.0');

  // Attach access token to every outgoing request
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }
  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include', // Sends HttpOnly adminRefreshToken cookie
  });
  // Handle token expiry: attempt one silent refresh and retry
  if (response.status === 401 && !path.includes('/admin/auth/login') && !path.includes('/admin/auth/refresh')) {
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
        window.location.href = '/login';
      }
    }
  }
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Request failed with status ${response.status}`);
  }
  return response.json();
}