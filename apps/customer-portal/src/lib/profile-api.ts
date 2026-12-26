// apps/customer-portal/src/lib/profile-api.ts
import { authenticatedRequest } from '@/lib/api';
import type {
  ChangePasswordPayload,
  ChangePasswordResponse,
  CustomerActivityResponse,
  CustomerNotificationPreferences,
  CustomerProfileResponse,
  UpdateBillingPayload,
  UpdateNotificationPreferencesPayload,
  UpdateProfilePayload,
} from '@/types/account';

export async function fetchCustomerProfile(): Promise<CustomerProfileResponse> {
  return authenticatedRequest<CustomerProfileResponse>('/customer/profile', {
    method: 'GET',
  });
}

export async function updateCustomerProfile(
  payload: UpdateProfilePayload,
): Promise<CustomerProfileResponse> {
  return authenticatedRequest<CustomerProfileResponse>('/customer/profile', {
    method: 'PATCH',
    body: payload,
  });
}

export async function updateCustomerBilling(
  payload: UpdateBillingPayload,
): Promise<CustomerProfileResponse> {
  return authenticatedRequest<CustomerProfileResponse>(
    '/customer/profile/billing',
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function updateCustomerNotificationPreferences(
  payload: UpdateNotificationPreferencesPayload,
): Promise<CustomerNotificationPreferences> {
  return authenticatedRequest<CustomerNotificationPreferences>(
    '/customer/profile/notifications',
    {
      method: 'PATCH',
      body: payload,
    },
  );
}

export async function changeCustomerPassword(
  payload: ChangePasswordPayload,
): Promise<ChangePasswordResponse> {
  return authenticatedRequest<ChangePasswordResponse>(
    '/customer/profile/change-password',
    {
      method: 'POST',
      body: payload,
      skipAuthRedirectOn401: true,
    },
  );
}

export async function fetchCustomerActivity(
  page = 1,
  limit = 15,
): Promise<CustomerActivityResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return authenticatedRequest<CustomerActivityResponse>(
    `/customer/profile/activity?${params.toString()}`,
    {
      method: 'GET',
    },
  );
}

export async function revokeCustomerSession(
  sessionId: string,
): Promise<{ success: boolean; revokedSessionId: string; message: string }> {
  return authenticatedRequest<{
    success: boolean;
    revokedSessionId: string;
    message: string;
  }>(`/customer/profile/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}