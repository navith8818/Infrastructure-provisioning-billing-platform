// apps/admin-portal/src/lib/products-api.ts
import { apiFetch } from './api';
import type { PaginatedResponse } from './customers-api';

export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ProductVisibility = 'PUBLIC' | 'UNLISTED' | 'INTERNAL';
export type ProductCategoryType = 'SHARED_HOSTING' | 'VPS_HOSTING';
export type ProductSortField =
  | 'displayOrder'
  | 'name'
  | 'createdAt'
  | 'updatedAt'
  | 'status';

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  type: ProductCategoryType;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  productsCount: number;
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string | null;
  type: 'SHARED' | 'VPS';
  category: Omit<
    ProductCategory,
    'description' | 'displayOrder' | 'productsCount'
  > | null;
  status: ProductStatus;
  visibility: ProductVisibility;
  isAvailable: boolean;
  displayOrder: number;
  priceMonthlyLkr: number;
  priceRenewalUsd: number;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  canDelete: boolean;
  deleteBlockReason: string | null;
  counts: {
    serverGroups: number;
    orders: number | null;
    activeServices: number | null;
  };
}

export interface ProductDetail
  extends Omit<ProductListItem, 'canDelete' | 'deleteBlockReason'> {
  published: boolean;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  updatedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  legacySummary: {
    priceMonthlyLkr: number;
    priceRenewalUsd: number;
    cpu: string;
    storage: string;
    domainsAllowed: number;
    trial: boolean;
    features: string[];
    isPopular: boolean;
    whmPackageName: string | null;
  };
  serverGroups: Array<{
    id: string;
    name: string;
    slug: string;
    providerType: string;
    serverType: string;
    isActive: boolean;
    priority: number;
  }>;
  deletionEligibility: {
    eligible: boolean;
    reason?: string;
    serverGroupLinksCount?: number;
  };
}

export interface ProductPayload {
  name: string;
  slug?: string;
  tagline?: string;
  description?: string;
  categoryId: string;
  visibility: ProductVisibility;
  isAvailable: boolean;
  displayOrder: number;
}

export interface ListProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  categoryType?: ProductCategoryType | '';
  status?: ProductStatus | '';
  visibility?: ProductVisibility | '';
  isAvailable?: 'true' | 'false' | '';
  sortBy?: ProductSortField;
  sortOrder?: 'asc' | 'desc';
}

export function fetchProductCategories() {
  return apiFetch<ProductCategory[]>('/admin/product-categories');
}

export function fetchProducts(params: ListProductsParams) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  const qs = sp.toString();
  return apiFetch<PaginatedResponse<ProductListItem>>(
    `/admin/products${qs ? `?${qs}` : ''}`,
  );
}

export function fetchProductDetail(id: string) {
  return apiFetch<ProductDetail>(`/admin/products/${encodeURIComponent(id)}`);
}

export function createProduct(payload: ProductPayload) {
  return apiFetch<ProductDetail>('/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProduct(id: string, payload: Partial<ProductPayload>) {
  return apiFetch<ProductDetail>(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function publishProduct(id: string) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/publish`,
    { method: 'POST' },
  );
}

export function unpublishProduct(id: string) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/unpublish`,
    { method: 'POST' },
  );
}

export function archiveProduct(id: string) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/archive`,
    { method: 'POST' },
  );
}

export function restoreProduct(id: string) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/restore`,
    { method: 'POST' },
  );
}

export function toggleProductAvailability(id: string, isAvailable: boolean) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/availability`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    },
  );
}

export function reorderProducts(
  items: Array<{ id: string; displayOrder: number }>,
) {
  return apiFetch<{ updated: number }>('/admin/products/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ items }),
  });
}

export function duplicateProduct(id: string) {
  return apiFetch<ProductDetail>(
    `/admin/products/${encodeURIComponent(id)}/duplicate`,
    { method: 'POST' },
  );
}

export function deleteProduct(id: string) {
  return apiFetch<{ deleted: boolean; id: string }>(
    `/admin/products/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}