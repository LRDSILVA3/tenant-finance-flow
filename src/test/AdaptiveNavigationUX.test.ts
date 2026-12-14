import { describe, it, expect } from 'vitest';
import {
  getNavigationPillars,
  findNavBreadcrumb,
} from '@/config/navigationConfig';

describe('Adaptive Segment Navigation Architecture (UX Redesign)', () => {
  it('prioritizes Online Store, POS and Produtos & Grade for retail segment while hiding OS and Schedule', () => {
    const pillars = getNavigationPillars('retail');
    const allIds = pillars.flatMap(p => p.items.map(i => i.id));

    expect(allIds).toContain('online_store');
    expect(allIds).toContain('store_pos');
    expect(allIds).not.toContain('service_orders');
    expect(allIds).not.toContain('schedule');

    const sales = pillars.find(p => p.id === 'sales')!;
    expect(sales.items[0].id).toBe('online_store');

    const bc = findNavBreadcrumb('inventory', 'retail');
    expect(bc.itemLabel).toBe('Produtos & Grade');
  });

  it('adapts labels for food/delivery segment (Pedidos Delivery, PDV & Comandas, Cardápio & Estoque)', () => {
    const bcStore = findNavBreadcrumb('online_store', 'food');
    const bcInv = findNavBreadcrumb('inventory', 'food');
    expect(bcStore.itemLabel).toBe('Pedidos Delivery & App');
    expect(bcInv.itemLabel).toBe('Cardápio & Estoque');
  });

  it('adapts repair segment for automotive workshops (OS, Peças & Estoque, Clientes & Garagem)', () => {
    const pillars = getNavigationPillars('repair');
    const allIds = pillars.flatMap(p => p.items.map(i => i.id));

    expect(allIds).toContain('service_orders');
    expect(allIds).not.toContain('schedule');
    expect(findNavBreadcrumb('inventory', 'repair').itemLabel).toBe('Peças & Estoque');
    expect(findNavBreadcrumb('customers', 'repair').itemLabel).toBe('Clientes & Garagem');
  });

  it('shows Super Admin item only when isAdmin is true', () => {
    const normalIds = getNavigationPillars('full', { isAdmin: false }).flatMap(p =>
      p.items.map(i => i.id),
    );
    const adminIds = getNavigationPillars('full', { isAdmin: true }).flatMap(p =>
      p.items.map(i => i.id),
    );
    expect(normalIds).not.toContain('admin');
    expect(adminIds).toContain('admin');
  });
});
