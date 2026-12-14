import { describe, it, expect } from 'vitest';
import {
  groupStoreProducts,
  resolveSectionProducts,
  getEffectivePrice,
} from '@/utils/storefrontGrouping';
import { isCustomStoreDomain } from '@/utils/customDomain';
import { StoreProduct, StoreSection } from '@/services/storeApi';

const sampleProducts: StoreProduct[] = [
  {
    id: 'p1',
    name: 'Vestido Linho Midi',
    size_or_variant: 'P',
    color: 'Off-White',
    sale_price: 240,
    promotional_price: 189.9,
    current_stock: 3,
    store_featured: true,
    store_category_id: 'cat-vestidos',
  },
  {
    id: 'p2',
    name: 'Vestido Linho Midi',
    size_or_variant: 'M',
    color: 'Off-White',
    sale_price: 240,
    promotional_price: 189.9,
    current_stock: 5,
    store_featured: false,
    store_category_id: 'cat-vestidos',
  },
  {
    id: 'p3',
    name: 'Perfume Intense EDP',
    variant_group_key: 'perfume-intense',
    size_or_variant: '50ml',
    sale_price: 290,
    promotional_price: null,
    current_stock: 4,
    store_featured: false,
    store_category_id: 'cat-perfumes',
  },
  {
    id: 'p4',
    name: 'Perfume Intense EDP 100ml',
    variant_group_key: 'perfume-intense',
    size_or_variant: '100ml',
    sale_price: 420,
    promotional_price: null,
    current_stock: 2,
    store_featured: true,
    store_category_id: 'cat-perfumes',
  },
];

describe('Storefront Variant Grouping & Dynamic Sections', () => {
  it('computes effective price using promotional_price when lower than sale_price', () => {
    expect(getEffectivePrice(sampleProducts[0])).toBe(189.9);
    expect(getEffectivePrice(sampleProducts[2])).toBe(290);
  });

  it('groups fashion items by identical name + variants and perfumes by variant_group_key', () => {
    const grouped = groupStoreProducts(sampleProducts);
    expect(grouped).toHaveLength(2);

    const vestido = grouped.find(g => g.name === 'Vestido Linho Midi')!;
    expect(vestido.variants).toHaveLength(2);
    expect(vestido.totalStock).toBe(8);
    expect(vestido.hasPromo).toBe(true);
    expect(vestido.minPrice).toBe(189.9);

    const perfume = grouped.find(g => g.groupKey === 'vg:perfume-intense')!;
    expect(perfume.variants).toHaveLength(2);
    expect(perfume.minPrice).toBe(290);
    expect(perfume.featured).toBe(true);
  });

  it('resolves dynamic sections by on_sale, category, and manual product_ids', () => {
    const grouped = groupStoreProducts(sampleProducts);

    const promoSection: StoreSection = {
      id: 's1',
      title: 'Ofertas',
      layout_type: 'horizontal_carousel',
      source_type: 'on_sale',
      sort_order: 0,
      is_active: true,
    };
    expect(resolveSectionProducts(promoSection, grouped)).toHaveLength(1);

    const catSection: StoreSection = {
      id: 's2',
      title: 'Perfumaria',
      layout_type: 'grid_2col',
      source_type: 'category',
      category_id: 'cat-perfumes',
      sort_order: 1,
      is_active: true,
    };
    expect(resolveSectionProducts(catSection, grouped)).toHaveLength(1);

    const manualSection: StoreSection = {
      id: 's3',
      title: 'Seleção',
      layout_type: 'grid_2col',
      source_type: 'manual',
      product_ids: ['p2'],
      sort_order: 2,
      is_active: true,
    };
    expect(resolveSectionProducts(manualSection, grouped)).toHaveLength(1);
  });

  it('detects merchant custom domains while excluding SaaS platform hosts and local IPs', () => {
    expect(isCustomStoreDomain('localhost')).toBe(false);
    expect(isCustomStoreDomain('192.168.1.13')).toBe(false);
    expect(isCustomStoreDomain('previna.newfeel.com.br')).toBe(false);
    expect(isCustomStoreDomain('loja.atelieraura.com.br')).toBe(true);
    expect(isCustomStoreDomain('www.minhaloja.com.br')).toBe(true);
  });
});
