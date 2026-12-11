// apps/admin-portal/src/lib/auth-api.ts
export type StaffRole =
  | 'ADMIN'
  | 'OPERATIONAL_STAFF'
  | 'SUPPORT_AGENT'
  | 'BILLING_STAFF';

export interface StaffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  status?: string;
  department?: string | null;
  jobTitle?: string | null;
  permissions: string[];
  portalScope?: 'ADMIN_PORTAL' | 'CUSTOMER_PORTAL';
  createdAt?: string;
}

export interface AdminLoginResponse {
  accessToken: string;
  user: StaffUser;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export async function loginAdmin(
  email: string,
  password: string,
): Promise<AdminLoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/staff/login`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Portal-Scope': 'ADMIN_PORTAL',
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = Array.isArray(data.message)
      ? data.message.join('. ')
      : data.message || 'Invalid staff credentials.';
    throw new Error(msg);
  }
  return data;
}

let activeRefreshPromise: Promise<string | null> | null = null;

export async function refreshAdminToken(): Promise<string | null> {
  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh?portal=admin`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Portal-Scope': 'ADMIN_PORTAL' },
      });
      if (!response.ok) return null;
      const data = await response.json();
      return data.accessToken ?? null;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function getAdminProfile(accessToken: string): Promise<StaffUser> {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Portal-Scope': 'ADMIN_PORTAL',
    },
  });
  if (!response.ok) {
    throw new Error('Failed to retrieve staff identity');
  }
  return response.json();
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout?portal=admin`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Portal-Scope': 'ADMIN_PORTAL' },
    });
  } catch {
    // Proceed with local cleanup even if offline
  }
}