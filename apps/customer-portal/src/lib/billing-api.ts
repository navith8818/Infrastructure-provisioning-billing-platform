import { authenticatedRequest } from './api';
import type {
  CustomerBillingSummary,
  CustomerInvoiceDetail,
  CustomerInvoiceListItem,
} from '@/types/billing';

export async function fetchBillingSummary(): Promise<CustomerBillingSummary> {
  const res = await authenticatedRequest<{
    success: boolean;
    data: CustomerBillingSummary;
  }>('/customer/billing/summary');
  return res.data;
}

export async function fetchCustomerInvoices(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  chargeType?: string;
}): Promise<{
  items: CustomerInvoiceListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  qs.set('limit', String(params.limit ?? 15));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.chargeType) qs.set('chargeType', params.chargeType);

  const res = await authenticatedRequest<{
    success: boolean;
    data: {
      items: CustomerInvoiceListItem[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    };
  }>(`/customer/billing/invoices?${qs.toString()}`);

  return res.data;
}

export async function fetchCustomerInvoiceDetail(
  id: string,
): Promise<CustomerInvoiceDetail> {
  const res = await authenticatedRequest<{
    success: boolean;
    data: CustomerInvoiceDetail;
  }>(`/customer/billing/invoices/${encodeURIComponent(id)}`);
  return res.data;
}