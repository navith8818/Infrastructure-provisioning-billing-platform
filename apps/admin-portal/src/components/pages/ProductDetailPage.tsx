// apps/admin-portal/src/components/pages/ProductDetailPage.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit2,
  EyeOff,
  Lock,
  RotateCcw,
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
  fetchProductDetail,
  publishProduct,
  restoreProduct,
  toggleProductAvailability,
  unpublishProduct,
  type ProductDetail,
  type ProductStatus,
} from '@/lib/products-api';

function getStatusVariant(status: ProductStatus): BadgeVariant {
  if (status === 'PUBLISHED') return 'positive';
  if (status === 'DRAFT') return 'warning';
  return 'neutral';
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type ConfirmType = 'publish' | 'unpublish' | 'archive' | 'restore' | 'delete' | null;

export const ProductDetailPage: React.FC<{ productId: string }> = ({
  productId,
}) => {
  const router = useRouter();
  const { hasPermission } = useAdminAuth();
  const canRead = hasPermission('packages.read');

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [isLoading, setIsLoading] = useState(canRead);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

  const [confirmType, setConfirmType] = useState<ConfirmType>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState<string | undefined>(
    undefined,
  );

  const loadProduct = useCallback(async () => {
    if (!canRead) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchProductDetail(productId);
      setProduct(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load product.');
    } finally {
      setIsLoading(false);
    }
  }, [canRead, productId]);

    useEffect(() => {
    if (!canRead) return;
    let active = true;
    fetchProductDetail(productId)
      .then((data) => {
        if (active) {
          setProduct(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load product.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canRead, productId]);

  const handleCopySlug = async () => {
    if (!product) return;
    try {
      await navigator.clipboard.writeText(product.slug);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleToggleAvailability = async () => {
    if (!product || product.status === 'ARCHIVED') return;
    setIsBusy(true);
    setError(null);
    setSuccessBanner(null);
    try {
      await toggleProductAvailability(product.id, !product.isAvailable);
      setSuccessBanner(
        `Availability ${!product.isAvailable ? 'enabled' : 'disabled'} for new orders.`,
      );
      await loadProduct();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update availability.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDuplicate = async () => {
    if (!product) return;
    setIsBusy(true);
    setError(null);
    try {
      const clone = await duplicateProduct(product.id);
      router.push(`/products/${encodeURIComponent(clone.id)}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to duplicate product.',
      );
      setIsBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!product || !confirmType) return;
    setConfirmLoading(true);
    setConfirmError(undefined);
    setError(null);
    setSuccessBanner(null);
    try {
      if (confirmType === 'publish') {
        await publishProduct(product.id);
        setSuccessBanner('Product published.');
      } else if (confirmType === 'unpublish') {
        await unpublishProduct(product.id);
        setSuccessBanner('Product moved back to Draft.');
      } else if (confirmType === 'archive') {
        await archiveProduct(product.id);
        setSuccessBanner('Product archived.');
      } else if (confirmType === 'restore') {
        await restoreProduct(product.id);
        setSuccessBanner('Product restored to Draft.');
      } else if (confirmType === 'delete') {
        await deleteProduct(product.id);
        router.push('/products');
        return;
      }
      setConfirmType(null);
      await loadProduct();
    } catch (err: unknown) {
      setConfirmError(
        err instanceof Error ? err.message : 'Action failed. Please try again.',
      );
    } finally {
      setConfirmLoading(false);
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
          You need the <code>packages.read</code> permission to view product details.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-xs text-gray-500">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
        <p className="text-xs text-gray-700">{error || 'Product not found.'}</p>
        <Link href="/products">
          <AdminButton variant="secondary" size="sm">
            Back to Products
          </AdminButton>
        </Link>
      </div>
    );
  }

  const isListedPublicly =
    product.status === 'PUBLISHED' && product.visibility === 'PUBLIC';
  const isDirectLinkAccessible =
    product.status === 'PUBLISHED' && product.visibility !== 'INTERNAL';
  const isPurchasableNow =
    product.status === 'PUBLISHED' && product.isAvailable;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Products
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopySlug}
                className="inline-flex items-center gap-1.5 rounded bg-gray-100 hover:bg-gray-200 px-2 py-0.5 text-[11px] font-mono text-gray-700 cursor-pointer"
                title="Copy slug"
              >
                {product.slug}
                {copiedSlug ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-gray-400" />
                )}
              </button>
              <AdminBadge
                variant={
                  product.category?.type === 'VPS_HOSTING' ? 'primary' : 'neutral'
                }
              >
                {product.category?.name || product.type}
              </AdminBadge>
              <AdminBadge variant={getStatusVariant(product.status)}>
                {product.status}
              </AdminBadge>
              <AdminBadge variant="neutral">{product.visibility}</AdminBadge>
              <AdminBadge variant={product.isAvailable ? 'positive' : 'neutral'}>
                {product.isAvailable ? 'Available' : 'Disabled'}
              </AdminBadge>
            </div>
          </div>

          {/* Action Bar */}
          <PermissionGate permissions={['packages.manage']}>
            <div className="flex flex-wrap items-center gap-2">
              {product.status !== 'ARCHIVED' && (
                <Link href={`/products/${encodeURIComponent(product.id)}/edit`}>
                  <AdminButton
                    variant="primary"
                    icon={<Edit2 className="w-3.5 h-3.5" />}
                  >
                    Edit Product
                  </AdminButton>
                </Link>
              )}

              <AdminButton
                variant="secondary"
                icon={<Copy className="w-3.5 h-3.5" />}
                onClick={handleDuplicate}
                disabled={isBusy}
              >
                Duplicate
              </AdminButton>

              {product.status !== 'ARCHIVED' && (
                <AdminButton
                  variant="secondary"
                  onClick={handleToggleAvailability}
                  disabled={isBusy}
                >
                  {product.isAvailable ? 'Disable Orders' : 'Enable Orders'}
                </AdminButton>
              )}

              {product.status === 'DRAFT' && (
                <AdminButton
                  variant="secondary"
                  icon={<Upload className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setConfirmError(undefined);
                    setConfirmType('publish');
                  }}
                >
                  Publish
                </AdminButton>
              )}

              {product.status === 'PUBLISHED' && (
                <AdminButton
                  variant="secondary"
                  icon={<EyeOff className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setConfirmError(undefined);
                    setConfirmType('unpublish');
                  }}
                >
                  Unpublish
                </AdminButton>
              )}

              {product.status !== 'ARCHIVED' ? (
                <AdminButton
                  variant="secondary"
                  icon={<Archive className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setConfirmError(undefined);
                    setConfirmType('archive');
                  }}
                >
                  Archive
                </AdminButton>
              ) : (
                <AdminButton
                  variant="secondary"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setConfirmError(undefined);
                    setConfirmType('restore');
                  }}
                >
                  Restore to Draft
                </AdminButton>
              )}

              <AdminButton
                variant="danger"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                disabled={!product.deletionEligibility.eligible}
                title={product.deletionEligibility.reason}
                onClick={() => {
                  setConfirmError(undefined);
                  setConfirmType('delete');
                }}
              >
                Delete
              </AdminButton>
            </div>
          </PermissionGate>
        </div>
      </div>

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
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!product.deletionEligibility.eligible && product.deletionEligibility.reason && (
        <div className="text-[11px] text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2">
          <strong>Deletion locked:</strong> {product.deletionEligibility.reason}
        </div>
      )}

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product Info */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-5">
          <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
            Product Information
          </h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-gray-400 font-medium">Name</dt>
              <dd className="text-gray-900 font-semibold mt-0.5">{product.name}</dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Slug</dt>
              <dd className="text-gray-900 font-mono mt-0.5">{product.slug}</dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Category</dt>
              <dd className="text-gray-900 mt-0.5">
                {product.category?.name ?? product.type}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Display Order</dt>
              <dd className="text-gray-900 font-mono mt-0.5">
                {product.displayOrder}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-gray-400 font-medium">Tagline</dt>
              <dd className="text-gray-800 mt-0.5">
                {product.tagline || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-gray-400 font-medium">Description</dt>
              <dd className="text-gray-800 mt-0.5 whitespace-pre-wrap leading-relaxed">
                {product.description || 'No description provided yet.'}
              </dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-gray-400 font-medium">Created</dt>
              <dd className="text-gray-700 mt-0.5">
                {formatDateTime(product.createdAt)}
                {product.createdBy ? ` by ${product.createdBy.firstName} ${product.createdBy.lastName}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Last Updated</dt>
              <dd className="text-gray-700 mt-0.5">
                {formatDateTime(product.updatedAt)}
                {product.updatedBy ? ` by ${product.updatedBy.firstName} ${product.updatedBy.lastName}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Published At</dt>
              <dd className="text-gray-700 mt-0.5">
                {formatDateTime(product.publishedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-gray-400 font-medium">Archived At</dt>
              <dd className="text-gray-700 mt-0.5">
                {formatDateTime(product.archivedAt)}
              </dd>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Catalog Preview Status */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Catalog Preview Status
            </h2>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center justify-between">
                <span className="text-gray-600">Shown in public catalog</span>
                <AdminBadge variant={isListedPublicly ? 'positive' : 'neutral'}>
                  {isListedPublicly ? 'Yes' : 'No'}
                </AdminBadge>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-gray-600">Direct link accessible</span>
                <AdminBadge
                  variant={isDirectLinkAccessible ? 'positive' : 'neutral'}
                >
                  {isDirectLinkAccessible ? 'Yes' : 'No'}
                </AdminBadge>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-gray-600">Open for new orders</span>
                <AdminBadge variant={isPurchasableNow ? 'positive' : 'neutral'}>
                  {isPurchasableNow ? 'Yes' : 'No'}
                </AdminBadge>
              </li>
            </ul>
          </div>

          {/* Linked Configuration & Usage */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Linked Configuration &amp; Usage
            </h2>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Server Groups ({product.serverGroups.length})
              </div>
              {product.serverGroups.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No server groups assigned yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {product.serverGroups.map((sg) => (
                    <li
                      key={sg.id}
                      className="flex items-center justify-between text-xs bg-gray-50 border border-gray-100 rounded-lg px-3 py-2"
                    >
                      <Link
                        href={`/server-groups/${encodeURIComponent(sg.id)}`}
                        className="font-medium text-gray-900 hover:text-[#e8702a]"
                      >
                        {sg.name}
                      </Link>
                      <span className="text-[10px] font-mono text-gray-500">
                        {sg.serverType}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 text-[11px] text-gray-500 leading-relaxed">
              Package limits, multi-cycle pricing, orders, and active service
              counts will appear here once those modules are linked to{' '}
              <code>HostingProduct</code>.
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {confirmType && (
        <AdminConfirmDialog
          isOpen={Boolean(confirmType)}
          onClose={() => {
            if (!confirmLoading) {
              setConfirmType(null);
              setConfirmError(undefined);
            }
          }}
          onConfirm={handleConfirm}
          title={
            confirmType === 'publish'
              ? 'Publish Product'
              : confirmType === 'unpublish'
                ? 'Unpublish Product'
                : confirmType === 'archive'
                  ? 'Archive Product'
                  : confirmType === 'restore'
                    ? 'Restore Product to Draft'
                    : 'Delete Product'
          }
          description={
            confirmType === 'publish'
              ? `Publish "${product.name}"? Visibility is set to ${product.visibility}.`
              : confirmType === 'unpublish'
                ? `Move "${product.name}" back to Draft? Existing customer services are not affected.`
                : confirmType === 'archive'
                  ? `Archive "${product.name}"? It will be hidden from the public catalog and disabled for new orders.`
                  : confirmType === 'restore'
                    ? `Restore "${product.name}" to Draft? Availability stays disabled until you enable it.`
                    : `Permanently delete "${product.name}" (${product.slug})?`
          }
          confirmLabel={
            confirmType === 'delete'
              ? 'Delete Product'
              : confirmType === 'restore'
                ? 'Restore to Draft'
                : confirmType.charAt(0).toUpperCase() + confirmType.slice(1)
          }
          isDestructive={confirmType === 'delete'}
          destructiveNote="This permanently removes the product record. Historical orders, invoices, and active services are never affected."
          isLoading={confirmLoading}
          errorMessage={confirmError}
        />
      )}
    </div>
  );
};