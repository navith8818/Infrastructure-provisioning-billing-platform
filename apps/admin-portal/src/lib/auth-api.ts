export type StaffRole = 'ADMIN' | 'OPERATIONAL_STAFF' | 'SUPPORT_AGENT' | 'BILLING_STAFF';

export interface StaffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  createdAt: string;
}

export interface AdminLoginResponse {
  accessToken: string;
  user: StaffUser;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function loginAdmin(email: string, password: string): Promise<AdminLoginResponse>{

    const response = await fetch(`${API_BASE_URL}/admin/auth/login`, {
        method: 'POST',
        credentials: 'include', // Sends & receives the isolated adminRefreshToken cookie
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Client-Version': '2.0.0',
        },
            body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        
        let errorMsg = 'Invalid staff credentials.';

        if (Array.isArray(data.message)) {
            errorMsg = data.message.join('. ');
        } else if (data.message) {
            errorMsg = data.message;
        }
        throw new Error(errorMsg);
    }
  return data;

}

export async function refreshAdminToken(): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.accessToken;
  } catch {
    return null;
  }
}

export async function getAdminProfile(accessToken: string): Promise<StaffUser> {
  const response = await fetch(`${API_BASE_URL}/admin/auth/me`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) {
    throw new Error('Failed to retrieve staff identity');
  }
  return response.json();
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/admin/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Continue local cleanup even if offline
  }
}