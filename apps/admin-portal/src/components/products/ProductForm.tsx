// apps/admin-portal/src/components/products/ProductForm.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Lock, Save } from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminButton } from '@/components/ui/AdminButton';
import {
  createProduct,
  fetchProductCategories,
  fetchProductDetail,
  updateProduct,
  type ProductCategory,
  type ProductDetail,
  type ProductVisibility,
} from '@/lib/products-api';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

const VISIBILITY_HELP: Record<ProductVisibility, string> = {
  PUBLIC: 'Shown in the public catalog listing and accessible via direct link.',
  UNLISTED: 'Hidden from catalog listings, accessible only via direct link.',
  INTERNAL: 'Admin-only. Never returned to public or customer callers.',
};

interface ProductFormProps {
  mode: 'create' | 'edit';
  productId?: string;
}

export const ProductForm: React.FC<ProductFormProps> = ({ mode, productId }) => {
  const router = useRouter();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('packages.manage');

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [existingProduct, setExistingProduct] = useState<ProductDetail | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(canManage);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [visibility, setVisibility] = useState<ProductVisibility>('PUBLIC');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isAvailable, setIsAvailable] = useState(false);

  useEffect(() => {
      if (!canManage) return;
    let active = true;

    async function load() {
      try {
        const cats = await fetchProductCategories();
        if (!active) return;
        setCategories(cats);

        if (mode === 'edit' && productId) {
          const prod = await fetchProductDetail(productId);
          if (!active) return;
          setExistingProduct(prod);
          setName(prod.name);
          setSlug(prod.slug);
          setTagline(prod.tagline || '');
          setDescription(prod.description || '');
          setCategoryId(prod.category?.id || cats[0]?.id || '');
          setVisibility(prod.visibility);
          setDisplayOrder(prod.displayOrder);
          setIsAvailable(prod.isAvailable);
        } else {
          const firstActive = cats.find((c) => c.isActive) || cats[0];
          if (firstActive) setCategoryId(firstActive.id);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load form data.',
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [canManage, mode, productId]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (mode === 'create' && !slugTouched) {
      setSlug(toSlug(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const cleanSlug = slug.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (cleanSlug && !SLUG_REGEX.test(cleanSlug)) {
      setError(
        'Slug must contain only lowercase letters, numbers, and single hyphens.',
      );
      return;
    }
    if (!categoryId) {
      setError('Please select a hosting category.');
      return;
    }
    if (description.length > 4000) {
      setError('Description cannot exceed 4,000 characters.');
      return;
    }
    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      setError('Display order must be 0 or greater.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: trimmedName,
        slug: cleanSlug || undefined,
        tagline: tagline.trim(),
        description: description.trim(),
        categoryId,
        visibility,
        displayOrder,
        isAvailable,
      };

      if (mode === 'create') {
        const created = await createProduct(payload);
        router.push(`/products/${encodeURIComponent(created.id)}`);
      } else if (productId) {
        await updateProduct(productId, payload);
        router.push(`/products/${encodeURIComponent(productId)}`);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to save product.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!canManage) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
        <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-gray-900">Access Restricted</h2>
        <p className="text-xs text-gray-500 mt-1">
          You need the <code>packages.manage</code> permission to create or edit products.
        </p>
        <div className="mt-4">
          <Link href="/products">
            <AdminButton variant="secondary" size="sm">
              Back to Products
            </AdminButton>
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-xs text-gray-500">
        Loading product form...
      </div>
    );
  }

  const isArchived = existingProduct?.status === 'ARCHIVED';
  const backHref =
    mode === 'edit' && productId
      ? `/products/${encodeURIComponent(productId)}`
      : '/products';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {mode === 'edit' ? 'Back to Product Details' : 'Back to Products'}
          </Link>
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">
            {mode === 'create' ? 'Create Product' : `Edit ${existingProduct?.name ?? 'Product'}`}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {mode === 'create'
              ? 'New products are created in Draft status so you can review them before publishing.'
              : 'Changes to product details do not alter historical orders or issued invoices.'}
          </p>
        </div>
      </div>

      {isArchived && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            This product is <strong>Archived</strong> and cannot be edited directly.
            Go back to the product details page and restore it to Draft first.
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-gray-200 shadow-2xs p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              Product Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={isArchived || isSaving}
              maxLength={120}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Starter Web Hosting"
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              URL Slug <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={isArchived || isSaving}
              maxLength={80}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              placeholder="starter-web-hosting"
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
            />
            <p className="text-[11px] text-gray-400">
              Lowercase letters, numbers, and hyphens only.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              required
              disabled={isArchived || isSaving}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
            >
              <option value="">Select a category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id} disabled={!cat.isActive}>
                  {cat.name}
                  {!cat.isActive ? ' (Inactive)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              Display Order
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              disabled={isArchived || isSaving}
              value={displayOrder}
              onChange={(e) => {
                const parsed = parseInt(e.target.value || '0', 10);
                setDisplayOrder(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
              }}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
            />
            <p className="text-[11px] text-gray-400">
              Lower numbers appear first in the catalog.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700">
            Short Tagline
          </label>
          <input
            type="text"
            disabled={isArchived || isSaving}
            maxLength={160}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g. Fast cPanel hosting for growing websites"
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-gray-700">
              Description
            </label>
            <span className="text-[11px] text-gray-400 font-mono">
              {description.length}/4000
            </span>
          </div>
          <textarea
            rows={5}
            disabled={isArchived || isSaving}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe who this hosting plan is for and what it includes..."
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              Catalog Visibility
            </label>
            <select
              disabled={isArchived || isSaving}
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as ProductVisibility)
              }
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] disabled:bg-gray-50"
            >
              <option value="PUBLIC">Public</option>
              <option value="UNLISTED">Unlisted</option>
              <option value="INTERNAL">Internal</option>
            </select>
            <p className="text-[11px] text-gray-500">
              {VISIBILITY_HELP[visibility]}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              Availability for New Orders
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 cursor-pointer bg-gray-50/50">
              <input
                type="checkbox"
                disabled={isArchived || isSaving}
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#e8702a]"
              />
              <span className="text-xs text-gray-800 font-medium">
                {isAvailable ? 'Available for purchase' : 'Disabled for new orders'}
              </span>
            </label>
            <p className="text-[11px] text-gray-500">
              Customers can only order when the product is both{' '}
              <strong>Published</strong> and <strong>Available</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100">
          <Link href={backHref}>
            <AdminButton type="button" variant="secondary" disabled={isSaving}>
              Cancel
            </AdminButton>
          </Link>
          <AdminButton
            type="submit"
            variant="primary"
            icon={<Save className="w-3.5 h-3.5" />}
            isLoading={isSaving}
            disabled={isArchived}
          >
            {mode === 'create' ? 'Create Draft Product' : 'Save Changes'}
          </AdminButton>
        </div>
      </form>
    </div>
  );
};