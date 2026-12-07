import { StoreProduct, StoreSection } from '@/services/storeApi';

export interface GroupedStoreProduct {
  groupKey: string;
  name: string;
  description?: string | null;
  category?: string | null;
  store_category_id?: string | null;
  image_url?: string | null;
  minPrice: number;
  originalPrice?: number | null;
  hasPromo: boolean;
  totalStock: number;
  featured: boolean;
  variants: StoreProduct[];
}

export function getEffectivePrice(p: StoreProduct): number {
  if (
    p.promotional_price !== null &&
    p.promotional_price !== undefined &&
    Number(p.promotional_price) > 0 &&
    Number(p.promotional_price) < Number(p.sale_price)
  ) {
    return Number(p.promotional_price);
  }
  return Number(p.sale_price || 0);
}

/**
 * Groups SKUs that share `variant_group_key` (or identical normalized name when they have size/color variants)
 * into a single storefront product card with variant selectors (P/M/G, 50ml/100ml, colors).
 */
export function groupStoreProducts(products: StoreProduct[]): GroupedStoreProduct[] {
  const map = new Map<string, StoreProduct[]>();

  for (const prod of products) {
    const key = prod.variant_group_key?.trim()
      ? `vg:${prod.variant_group_key.trim().toLowerCase()}`
      : prod.size_or_variant || prod.color
        ? `nm:${prod.name.trim().toLowerCase()}`
        : `id:${prod.id}`;

    const list = map.get(key) || [];
    list.push(prod);
    map.set(key, list);
  }

  const grouped: GroupedStoreProduct[] = [];
  for (const [groupKey, variants] of map.entries()) {
    const primary = variants.find(v => v.image_url) || variants[0];
    const effectivePrices = variants.map(getEffectivePrice);
    const minPrice = Math.min(...effectivePrices);
    const promoVariant = variants.find(
      v =>
        v.promotional_price !== null &&
        v.promotional_price !== undefined &&
        Number(v.promotional_price) > 0 &&
        Number(v.promotional_price) < Number(v.sale_price),
    );
    const totalStock = variants.reduce((sum, v) => sum + Math.max(0, Number(v.current_stock || 0)), 0);

    grouped.push({
      groupKey,
      name: primary.name,
      description: primary.description,
      category: primary.category,
      store_category_id: primary.store_category_id,
      image_url: primary.image_url,
      minPrice,
      originalPrice: promoVariant ? Number(promoVariant.sale_price) : null,
      hasPromo: Boolean(promoVariant),
      totalStock,
      featured: variants.some(v => Boolean(v.store_featured)),
      variants,
    });
  }

  return grouped;
}

export function resolveSectionProducts(
  section: StoreSection,
  allGrouped: GroupedStoreProduct[],
): GroupedStoreProduct[] {
  switch (section.source_type) {
    case 'manual': {
      const ids = new Set(section.product_ids || []);
      return allGrouped.filter(g => g.variants.some(v => ids.has(v.id)));
    }
    case 'featured':
      return allGrouped.filter(g => g.featured);
    case 'on_sale':
      return allGrouped.filter(g => g.hasPromo);
    case 'category':
      return section.category_id
        ? allGrouped.filter(g => g.store_category_id === section.category_id)
        : allGrouped;
    case 'newest':
    default:
      return allGrouped.slice(0, 12);
  }
}
