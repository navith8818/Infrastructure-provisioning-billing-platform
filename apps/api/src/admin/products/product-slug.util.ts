export function toProductSlug(input: string): string {
  const normalized = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return normalized || 'product';
}

export function mapCategoryTypeToProductType(
  categoryType: 'SHARED_HOSTING' | 'VPS_HOSTING',
): 'SHARED' | 'VPS' {
  return categoryType === 'VPS_HOSTING' ? 'VPS' : 'SHARED';
}