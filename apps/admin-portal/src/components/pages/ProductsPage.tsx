// apps/admin-portal/src/components/pages/ProductsPage.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  Inbox,
  Lock,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { AdminBadge, type BadgeVariant } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminConfirmDialog } from '@/components/ui/AdminConfirmDialog';
import {
  archiveProduct,
  deleteProduct,
  duplicateProduct,
  fetchProductCategories,
  fetchProducts,
  publishProduct,
  reorderProducts,
  restoreProduct,
  toggleProductAvailability,
  unpublishProduct,
  type ProductCategory,
  type ProductListItem,
  type ProductSortField,
  type ProductStatus,
  type ProductVisibility,
} from '@/lib/products-api';

const PAGE_LIMIT = 15;

function getStatusVariant(status: ProductStatus): BadgeVariant {
  switch (status) {
    case 'PUBLISHED':
      return 'positive';
    case 'DRAFT':
      return 'warning';
    case 'ARCHIVED':
    default:
      return 'neutral';
  }
}

function getCategoryVariant(type?: string): BadgeVariant {
  return type === 'VPS_HOSTING' ? 'primary' : 'neutral';
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

type ConfirmActionState =
  | { type: 'publish'; product: ProductListItem }
  | { type: 'unpublish'; product: ProductListItem }
  | { type: 'archive'; product: ProductListItem }
  | { type: 'restore'; product: ProductListItem }
  | { type: 'delete'; product: ProductListItem }
  | null;

export const ProductsPage: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { hasPermission } = useAdminAuth();

  const canRead = hasPermission('packages.read');
  const canManage = hasPermission('packages.manage');

  // Read filters/sorting/pagination from URL so refresh & Back preserve state
  const urlSearch = searchParams.get('search') || '';
  const categoryFilter = searchParams.get('categoryId') || '';
  const statusFilter = (searchParams.get('status') || '') as ProductStatus | '';
  const visibilityFilter = (searchParams.get('visibility') || '') as
    | ProductVisibility
    | '';
  const availabilityFilter = (searchParams.get('isAvailable') || '') as
    | 'true'
    | 'false'
    | '';
  const sortBy = (searchParams.get('sortBy') ||
    'displayOrder') as ProductSortField;
  const sortOrder = (
    searchParams.get('sortOrder') === 'desc' ? 'desc' : 'asc'
  ) as 'asc' | 'desc';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchDraft, setSearchDraft] = useState<{
    base: string;
    value: string;
  }>(() => ({ base: urlSearch, value: urlSearch }));
  const searchInput =
    searchDraft.base === urlSearch ? searchDraft.value : urlSearch;

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [items, setItems] = useState<ProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(canRead);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Track inline loading per product row
  const [busyId, setBusyId] = useState<string | null>(null);

  // Track inline display order edits
  const [orderDrafts, setOrderDrafts] = useState<Record<string, number>>({});
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<ConfirmActionState>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState<string | undefined>(
    undefined,
  );

  const updateUrlParams = useCallback(
    (updates: Record<string, string | number | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '' || value === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }
      const qs = next.toString();
      setIsLoading(true);
      setError(null);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Debounce search -> URL sync
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      updateUrlParams({ search: trimmed || null, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateUrlParams]);

  // Load categories once
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    fetchProductCategories()
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => {
        // Categories dropdown falls back cleanly; main error shows on product load
      });
    return () => {
      active = false;
    };
  }, [canRead]);

  // Load products whenever filters/page/sort change
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    fetchProducts({
      page,
      limit: PAGE_LIMIT,
      search: urlSearch || undefined,
      categoryId: categoryFilter || undefined,
      status: statusFilter || undefined,
      visibility: visibilityFilter || undefined,
      isAvailable: availabilityFilter || undefined,
      sortBy,
      sortOrder,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setOrderDrafts({});
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load products.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    canRead,
    page,
    urlSearch,
    categoryFilter,
    statusFilter,
    visibilityFilter,
    availabilityFilter,
    sortBy,
    sortOrder,
    reloadTick,
  ]);

  const reloadList = () => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  };

  const handleSort = (field: ProductSortField) => {
    if (sortBy === field) {
      updateUrlParams({
        sortOrder: sortOrder === 'asc' ? 'desc' : 'asc',
        page: 1,
      });
    } else {
      updateUrlParams({ sortBy: field, sortOrder: 'asc', page: 1 });
    }
  };

  const renderSortIcon = (field: ProductSortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 text-gray-300" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#e8702a]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#e8702a]" />
    );
  };

  const hasActiveFilters = Boolean(
    urlSearch ||
      categoryFilter ||
      statusFilter ||
      visibilityFilter ||
      availabilityFilter,
  );

  const clearFilters = () => {
    setSearchDraft({ base: '', value: '' });
    updateUrlParams({
      search: null,
      categoryId: null,
      status: null,
      visibility: null,
      isAvailable: null,
      page: 1,
    });
  };

  const handleAvailabilityToggle = async (product: ProductListItem) => {
    if (!canManage || product.status === 'ARCHIVED') return;
    setBusyId(product.id);
    setError(null);
    setSuccessBanner(null);
    try {
      await toggleProductAvailability(product.id, !product.isAvailable);
      setSuccessBanner(
        `"${product.name}" is now ${!product.isAvailable ? 'available for new orders' : 'disabled for new orders'}.`,
      );
      reloadList();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update availability.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (product: ProductListItem) => {
    if (!canManage) return;
    setBusyId(product.id);
    setError(null);
    setSuccessBanner(null);
    try {
      const clone = await duplicateProduct(product.id);
      setSuccessBanner(
        `Created draft copy "${clone.name}" (unavailable until reviewed).`,
      );
      reloadList();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to duplicate product.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const pendingOrderUpdates = Object.entries(orderDrafts)
    .map(([id, displayOrder]) => {
      const current = items.find((item) => item.id === id);
      if (!current || current.displayOrder === displayOrder) return null;
      return { id, displayOrder };
    })
    .filter((x): x is { id: string; displayOrder: number } => Boolean(x));

  const handleSaveOrder = async () => {
    if (pendingOrderUpdates.length === 0) return;
    setIsSavingOrder(true);
    setError(null);
    setSuccessBanner(null);
    try {
      await reorderProducts(pendingOrderUpdates);
      setSuccessBanner(
        `Updated display order for ${pendingOrderUpdates.length} product(s).`,
      );
      reloadList();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to save display order.',
      );
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    setConfirmError(undefined);
    setError(null);
    setSuccessBanner(null);

    const { type, product } = confirmState;
    try {
      if (type === 'publish') {
        await publishProduct(product.id);
        setSuccessBanner(`"${product.name}" has been published.`);
      } else if (type === 'unpublish') {
        await unpublishProduct(product.id);
        setSuccessBanner(`"${product.name}" was moved back to Draft.`);
      } else if (type === 'archive') {
        await archiveProduct(product.id);
        setSuccessBanner(`"${product.name}" has been archived.`);
      } else if (type === 'restore') {
        await restoreProduct(product.id);
        setSuccessBanner(`"${product.name}" was restored to Draft.`);
      } else if (type === 'delete') {
        await deleteProduct(product.id);
        setSuccessBanner(`"${product.name}" was permanently deleted.`);
      }
      setConfirmState(null);
      reloadList();
    } catch (err: unknown) {
      setConfirmError(
        err instanceof Error ? err.message : 'Action failed. Please try again.',
      );
    } finally {
      setConfirmLoading(false);
    }
  };

  const getConfirmMeta = () => {
    if (!confirmState) return null;
    const { type, product } = confirmState;
    switch (type) {
      case 'publish':
        return {
          title: 'Publish Product',
          description: `Publish "${product.name}"? ${
            product.visibility === 'PUBLIC'
              ? 'It will appear in the public catalog listing.'
              : product.visibility === 'UNLISTED'
                ? 'It will be accessible via direct link only.'
                : 'Visibility is Internal, so it stays hidden from the public site.'
          }`,
          confirmLabel: 'Publish',
          isDestructive: false,
        };
      case 'unpublish':
        return {
          title: 'Unpublish Product',
          description: `Move "${product.name}" back to Draft? It will be removed from the public catalog immediately. Existing customer hosting services are not affected.`,
          confirmLabel: 'Unpublish',
          isDestructive: false,
        };
      case 'archive':
        return {
          title: 'Archive Product',
          description: `Archive "${product.name}"? It will be removed from the public catalog and disabled for new orders. Historical records and active services remain preserved.`,
          confirmLabel: 'Archive',
          isDestructive: false,
        };
      case 'restore':
        return {
          title: 'Restore Product to Draft',
          description: `Restore "${product.name}" to Draft? Availability will stay disabled until you enable it and publish again.`,
          confirmLabel: 'Restore to Draft',
          isDestructive: false,
        };
      case 'delete':
        return {
          title: 'Delete Product',
          description: `Are you sure you want to permanently delete "${product.name}" (${product.slug})?`,
          confirmLabel: 'Delete Product',
          isDestructive: true,
          destructiveNote:
            'This permanently removes the product record. Historical orders, invoices, and active services are never affected.',
        };
    }
  };

  if (!canRead) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
        <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-gray-900">Access Restricted</h2>
        <p className="text-xs text-gray-500 mt-1">
          You do not have permission (<code>packages.read</code>) to view hosting products.
        </p>
      </div>
    );
  }

  const confirmMeta = getConfirmMeta();
  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIdx = Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a] shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 tracking-tight">
              Products
            </h1>
            <p className="text-xs text-gray-500">
              {total} hosting {total === 1 ? 'product' : 'products'} in catalog
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <PermissionGate permissions={['packages.manage']}>
            {pendingOrderUpdates.length > 0 && (
              <AdminButton
                variant="secondary"
                icon={<Save className="w-3.5 h-3.5" />}
                isLoading={isSavingOrder}
                onClick={handleSaveOrder}
              >
                Save Order ({pendingOrderUpdates.length})
              </AdminButton>
            )}
            <Link href="/products/new">
              <AdminButton variant="primary" icon={<Plus className="w-3.5 h-3.5" />}>
                Create Product
              </AdminButton>
            </Link>
          </PermissionGate>
          <AdminButton
            variant="secondary"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={reloadList}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>
        </div>
      </div>

      {/* Feedback Banners */}
      {successBanner && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-900 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        {/* Search & Filter Bar */}
        <div className="p-4 sm:p-5 border-b border-gray-100 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) =>
                  setSearchDraft({ base: urlSearch, value: e.target.value })
                }
                placeholder="Search by name, slug, or description..."
                className="w-full bg-gray-50/80 hover:bg-gray-50 focus:bg-white border border-gray-200 rounded-lg py-2 pl-9 pr-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  updateUrlParams({
                    categoryId: e.target.value || null,
                    page: 1,
                  })
                }
                aria-label="Filter by category"
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#e8702a]"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  updateUrlParams({ status: e.target.value || null, page: 1 })
                }
                aria-label="Filter by status"
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#e8702a]"
              >
                <option value="">All Statuses</option>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>

              <select
                value={visibilityFilter}
                onChange={(e) =>
                  updateUrlParams({
                    visibility: e.target.value || null,
                    page: 1,
                  })
                }
                aria-label="Filter by visibility"
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#e8702a]"
              >
                <option value="">All Visibility</option>
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="INTERNAL">Internal</option>
              </select>

              <select
                value={availabilityFilter}
                onChange={(e) =>
                  updateUrlParams({
                    isAvailable: e.target.value || null,
                    page: 1,
                  })
                }
                aria-label="Filter by availability"
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#e8702a]"
              >
                <option value="">All Availability</option>
                <option value="true">Available</option>
                <option value="false">Disabled</option>
              </select>

              {hasActiveFilters && (
                <AdminButton variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </AdminButton>
              )}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-600 font-bold tracking-wider uppercase text-[10px] select-none">
                <th className="py-3 px-4 w-24">
                  <button
                    type="button"
                    onClick={() => handleSort('displayOrder')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
                  >
                    Order {renderSortIcon('displayOrder')}
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
                  >
                    Product {renderSortIcon('name')}
                  </button>
                </th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
                  >
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('updatedAt')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
                  >
                    Updated {renderSortIcon('updatedAt')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    <div className="inline-block w-5 h-5 border-2 border-gray-300 border-t-[#e8702a] rounded-full animate-spin mb-2" />
                    <div>Loading products...</div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-500">
                    <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto mb-2 text-gray-400">
                      <Inbox className="w-5 h-5" />
                    </div>
                    <p className="font-semibold text-gray-800 text-xs">
                      No products found
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5 mb-3">
                      {hasActiveFilters
                        ? 'Try adjusting or clearing your filters.'
                        : 'Create your first hosting product to get started.'}
                    </p>
                    {!hasActiveFilters && canManage && (
                      <Link href="/products/new">
                        <AdminButton
                          variant="primary"
                          size="sm"
                          icon={<Plus className="w-3.5 h-3.5" />}
                        >
                          Create Product
                        </AdminButton>
                      </Link>
                    )}
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isBusy = busyId === row.id;
                  const orderValue =
                    orderDrafts[row.id] !== undefined
                      ? orderDrafts[row.id]
                      : row.displayOrder;

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-gray-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          disabled={!canManage || isSavingOrder}
                          value={orderValue}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              parseInt(e.target.value || '0', 10),
                            );
                            setOrderDrafts((prev) => ({
                              ...prev,
                              [row.id]: Number.isNaN(val) ? 0 : val,
                            }));
                          }}
                          aria-label={`Display order for ${row.name}`}
                          className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-xs font-mono text-gray-800 disabled:bg-gray-50 disabled:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/products/${encodeURIComponent(row.id)}`}
                          className="font-semibold text-gray-900 hover:text-[#e8702a] transition-colors block"
                        >
                          {row.name}
                        </Link>
                        <span className="font-mono text-[11px] text-gray-400">
                          {row.slug}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {row.category ? (
                          <AdminBadge variant={getCategoryVariant(row.category.type)}>
                            {row.category.name}
                          </AdminBadge>
                        ) : (
                          <AdminBadge variant="neutral">{row.type}</AdminBadge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <AdminBadge variant={getStatusVariant(row.status)}>
                          {row.status}
                        </AdminBadge>
                      </td>
                      <td className="py-3 px-4 text-gray-600 font-medium">
                        {row.visibility}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={
                            !canManage || row.status === 'ARCHIVED' || isBusy
                          }
                          onClick={() => handleAvailabilityToggle(row)}
                          title={
                            row.status === 'ARCHIVED'
                              ? 'Restore product before enabling availability'
                              : canManage
                                ? 'Toggle availability for new orders'
                                : 'Read-only'
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                            row.isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                          } disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              row.isAvailable ? 'bg-emerald-500' : 'bg-gray-400'
                            }`}
                          />
                          {row.isAvailable ? 'Available' : 'Disabled'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                        {formatDate(row.updatedAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/products/${encodeURIComponent(row.id)}`}
                            title="View details"
                            className="p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>

                          <PermissionGate permissions={['packages.manage']}>
                            {row.status !== 'ARCHIVED' && (
                              <Link
                                href={`/products/${encodeURIComponent(row.id)}/edit`}
                                title="Edit product"
                                className="p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Link>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDuplicate(row)}
                              title="Duplicate as draft"
                              className="p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            {row.status === 'DRAFT' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmError(undefined);
                                  setConfirmState({ type: 'publish', product: row });
                                }}
                                title="Publish product"
                                className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {row.status === 'PUBLISHED' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmError(undefined);
                                  setConfirmState({ type: 'unpublish', product: row });
                                }}
                                title="Unpublish (move to Draft)"
                                className="p-1.5 rounded-md text-amber-600 hover:bg-amber-50 disabled:opacity-40 cursor-pointer"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {row.status !== 'ARCHIVED' ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmError(undefined);
                                  setConfirmState({ type: 'archive', product: row });
                                }}
                                title="Archive product"
                                className="p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmError(undefined);
                                  setConfirmState({ type: 'restore', product: row });
                                }}
                                title="Restore to Draft"
                                className="p-1.5 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={!row.canDelete || isBusy}
                              onClick={() => {
                                setConfirmError(undefined);
                                setConfirmState({ type: 'delete', product: row });
                              }}
                              title={
                                row.canDelete
                                  ? 'Delete product'
                                  : row.deleteBlockReason ?? 'Cannot delete'
                              }
                              className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && total > 0 && (
          <div className="p-4 px-5 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between text-xs text-gray-600 font-medium">
            <div>
              Showing{' '}
              <span className="font-bold text-gray-900 font-mono">{startIdx}</span>{' '}
              to{' '}
              <span className="font-bold text-gray-900 font-mono">{endIdx}</span>{' '}
              of <span className="font-bold text-gray-900 font-mono">{total}</span>{' '}
              products
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateUrlParams({ page: Math.max(1, page - 1) })}
                disabled={page <= 1}
                className="p-1 rounded border border-gray-200 hover:bg-white disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-gray-600" />
              </button>
              <span className="px-2 text-[11px]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateUrlParams({ page: Math.min(totalPages, page + 1) })
                }
                disabled={page >= totalPages}
                className="p-1 rounded border border-gray-200 hover:bg-white disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5 text-gray-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmMeta && (
        <AdminConfirmDialog
          isOpen={Boolean(confirmState)}
          onClose={() => {
            if (!confirmLoading) {
              setConfirmState(null);
              setConfirmError(undefined);
            }
          }}
          onConfirm={handleConfirmAction}
          title={confirmMeta.title}
          description={confirmMeta.description}
          confirmLabel={confirmMeta.confirmLabel}
          isDestructive={confirmMeta.isDestructive}
          destructiveNote={confirmMeta.destructiveNote}
          isLoading={confirmLoading}
          errorMessage={confirmError}
        />
      )}
    </div>
  );
};