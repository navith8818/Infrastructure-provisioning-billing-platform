// apps/admin-portal/src/lib/customers-api.ts
import { apiFetch, getApiAccessToken, setApiAccessToken } from './api';
import { refreshAdminToken } from './auth-api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export type CustomerAccountStatus =
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DEACTIVATED'
  | 'PENDING_VERIFICATION';

export type CustomerSortField = 'createdAt' | 'name' | 'email' | 'status';

export interface CustomerListItem {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  status: CustomerAccountStatus;
  isSuspended: boolean;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  phone: string | null;
  companyName: string | null;
  billingCity: string | null;
  billingCountry: string | null;
  counts: {
    orders: number;
    activeServices: number;
    openTickets: number;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  moduleAvailable?: boolean;
  message?: string;
}

export interface CustomerDetail {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  registration: {
    customerId: string;
    createdAt: string;
    updatedAt: string;
    status: CustomerAccountStatus;
    isSuspended: boolean;
    lastLoginAt: string | null;
    suspendedAt: string | null;
    suspendedReason: string | null;
    suspendedBy: {
      id: string;
      name: string;
      email: string;
    } | null;
  };
  emailVerification: {
    verified: boolean;
    verifiedAt: string | null;
  };
  contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
  };
  billing: {
    companyName: string | null;
    billingName: string | null;
    billingAddressLine1: string | null;
    billingAddressLine2: string | null;
    billingCity: string | null;
    billingState: string | null;
    billingPostalCode: string | null;
    billingCountry: string | null;
    taxId: string | null;
    currency: string;
  };
  metrics: {
    totalOrders: number;
    totalInvoices: number;
    totalServices: number;
    activeServices: number;
    totalTickets: number;
    openTickets: number;
    notesCount: number;
  };
}

export interface CreateCustomerPayload {
  firstName: string;
  lastName: string;
  email: string;
  companyName?: string;
  phone?: string;
  billingAddressLine1?: string;
  billingCity?: string;
  billingCountry?: string;
  billingPostalCode?: string;
}

export interface UpdateCustomerPayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  companyName?: string;
  billingName?: string;
  billingAddressLine1?: string;
  billingAddressLine2?: string;
  billingCity?: string;
  billingState?: string;
  billingPostalCode?: string;
  billingCountry?: string;
  taxId?: string;
  currency?: string;
}

export interface CustomerOrderItem {
  id: string;
  orderNumber: string;
  date: string;
  total: number;
  currency: string;
  orderStatus: string;
  paymentStatus: string | null;
  updatedAt: string;
}

export interface CustomerInvoiceItem {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  paidAt: string | null;
  total: number;
  paidAmount: number;
  outstandingBalance: number;
  currency: string;
  paymentStatus: string;
}

export interface CustomerPaymentItem {
  id: string;
  transactionRef: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  verified: boolean;
  gatewayPaymentId: string | null;
  refundedAmount: number | null;
  refundedAt: string | null;
  date: string;
}

export interface CustomerServiceItem {
  id: string;
  domain: string;
  accountUsername: string;
  packageName: string;
  monthlyPrice: number;
  status: string;
  serverName: string | null;
  serverHostname: string | null;
  providerType: string | null;
  activatedAt: string;
  renewalDate: string | null;
  updatedAt: string;
}

export interface CustomerSubscriptionItem {
  id: string;
  planName: string;
  billingCycle: string;
  status: string;
  nextRenewalDate: string | null;
  recurringAmount: number;
  currency: string;
}

export interface CustomerTicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  department: string | null;
  priority: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorEmail: string | null;
  actorRole: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface CustomerNoteItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export interface ListCustomersParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: CustomerAccountStatus | '';
  registeredFrom?: string;
  registeredTo?: string;
  sortBy?: CustomerSortField;
  sortOrder?: 'asc' | 'desc';
}

function buildQueryString(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function fetchCustomers(params: ListCustomersParams) {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    status: params.status,
    registeredFrom: params.registeredFrom,
    registeredTo: params.registeredTo,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiFetch<PaginatedResponse<CustomerListItem>>(`/admin/customers${qs}`);
}

export function createCustomer(payload: CreateCustomerPayload) {
  return apiFetch<CustomerDetail>('/admin/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchCustomerDetail(id: string) {
  return apiFetch<CustomerDetail>(`/admin/customers/${encodeURIComponent(id)}`);
}

export function updateCustomer(id: string, payload: UpdateCustomerPayload) {
  return apiFetch<CustomerDetail>(
    `/admin/customers/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export function fetchCustomerOrders(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerOrderItem>>(
    `/admin/customers/${encodeURIComponent(id)}/orders?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerInvoices(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerInvoiceItem>>(
    `/admin/customers/${encodeURIComponent(id)}/invoices?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerPayments(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerPaymentItem>>(
    `/admin/customers/${encodeURIComponent(id)}/payments?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerServices(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerServiceItem>>(
    `/admin/customers/${encodeURIComponent(id)}/services?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerSubscriptions(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerSubscriptionItem>>(
    `/admin/customers/${encodeURIComponent(id)}/subscriptions?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerTickets(id: string, page = 1, limit = 10) {
  return apiFetch<PaginatedResponse<CustomerTicketItem>>(
    `/admin/customers/${encodeURIComponent(id)}/tickets?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerActivity(id: string, page = 1, limit = 15) {
  return apiFetch<PaginatedResponse<CustomerActivityItem>>(
    `/admin/customers/${encodeURIComponent(id)}/activity?page=${page}&limit=${limit}`,
  );
}

export function fetchCustomerNotes(id: string, page = 1, limit = 20) {
  return apiFetch<PaginatedResponse<CustomerNoteItem>>(
    `/admin/customers/${encodeURIComponent(id)}/notes?page=${page}&limit=${limit}`,
  );
}

export function addCustomerNote(id: string, content: string) {
  return apiFetch<CustomerNoteItem>(
    `/admin/customers/${encodeURIComponent(id)}/notes`,
    {
      method: 'POST',
      body: JSON.stringify({ content }),
    },
  );
}

export function suspendCustomerLogin(id: string, reason: string) {
  return apiFetch<{
    success: boolean;
    customerId: string;
    status: CustomerAccountStatus;
    revokedSessionsCount: number;
    hostingServicesAffected: number;
    message: string;
  }>(`/admin/customers/${encodeURIComponent(id)}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function reactivateCustomerAccount(id: string, note?: string) {
  return apiFetch<{
    success: boolean;
    customerId: string;
    status: CustomerAccountStatus;
    message: string;
  }>(`/admin/customers/${encodeURIComponent(id)}/reactivate`, {
    method: 'POST',
    body: JSON.stringify(note ? { note } : {}),
  });
}

export function triggerCustomerPasswordReset(id: string) {
  return apiFetch<{
    sent: boolean;
    sentAt: string;
    cooldownSeconds: number;
  }>(`/admin/customers/${encodeURIComponent(id)}/password-reset`, {
    method: 'POST',
  });
}

export async function downloadCustomersCsv(
  params: Omit<ListCustomersParams, 'page' | 'limit'>,
): Promise<void> {
  const qs = buildQueryString({
    search: params.search,
    status: params.status,
    registeredFrom: params.registeredFrom,
    registeredTo: params.registeredTo,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });

  const makeHeaders = (token: string | null) => {
    const headers = new Headers();
    headers.set('Accept', 'text/csv');
    headers.set('X-Client-Version', '2.0.0');
    headers.set('X-Portal-Scope', 'ADMIN_PORTAL');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  };

  let res = await fetch(`${API_BASE_URL}/admin/customers/export${qs}`, {
    method: 'GET',
    headers: makeHeaders(getApiAccessToken()),
    credentials: 'include',
  });

  if (res.status === 401) {
    const freshToken = await refreshAdminToken();
    if (freshToken) {
      setApiAccessToken(freshToken);
      res = await fetch(`${API_BASE_URL}/admin/customers/export${qs}`, {
        method: 'GET',
        headers: makeHeaders(freshToken),
        credentials: 'include',
      });
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Export failed with status ${res.status}`);
  }

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename =
    match?.[1] || `customers-export-${new Date().toISOString().slice(0, 10)}.csv`;

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}