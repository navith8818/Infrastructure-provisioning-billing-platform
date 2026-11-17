const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function apiFetch(path: string, options?: RequestInit) {
  return fetch(`${API_URL}${path}`, options);
}

let cachedAccessToken: string | null = null;

/**
 * Obtains a customer JWT Bearer token for Alex Jayawardena (seeded customer)
 */
export async function getCustomerAccessToken(): Promise<string | null> {
  if (cachedAccessToken) return cachedAccessToken;

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex.j@gmail.com',
        password: 'Customer@2026!',
      }),
    });

    if (!res.ok) {
      console.warn('Could not authenticate customer with API:', res.statusText);
      return null;
    }

    const data = await res.json();
    cachedAccessToken = data.accessToken || null;
    return cachedAccessToken;
  } catch (err) {
    console.warn('Customer auth endpoint unreachable, operating in safe mode:', err);
    return null;
  }
}

/**
 * Fetches live hosting overview and linked websites from NestJS backend
 */
export async function fetchHostingOverview() {
  const token = await getCustomerAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}/customer/hosting/overview`, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch hosting overview: ${res.statusText}`);
  }

  return res.json();
}