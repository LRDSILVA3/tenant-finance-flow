import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { useFinance } from '@/contexts/FinanceContext';

vi.mock('@/contexts/FinanceContext', () => ({
  useFinance: vi.fn(),
}));

const futureDate = new Date(Date.now() + 86400000 * 30);

const makeFinanceState = (plan: any, isAdmin = false) => ({
  userProfile: { id: 'u-1', isAdmin },
  currentSubscription: {
    id: 'sub-1',
    status: 'active',
    currentPeriodEnd: futureDate,
    trialEnd: futureDate,
  },
  currentPlan: plan,
});

describe('Travas de Módulos por Plano (useFeatureAccess)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Financeiro Essencial (R$ 49,90) libera financeiro/relatórios e bloqueia PDV, OS, Loja e IA', () => {
    vi.mocked(useFinance).mockReturnValue(
      makeFinanceState({
        name: 'Financeiro Essencial',
        price: 49.9,
        features: {
          payment_methods: true,
          commissions: false,
          advanced_reports: true,
          whatsapp_ia: false,
          inventory_pos: false,
          service_orders_schedule: false,
          online_store: false,
          nfse_integration: false,
          white_label_app: false,
        },
      }) as any,
    );

    const { result } = renderHook(() => useFeatureAccess());
    expect(result.current.canAccessView('dashboard')).toBe(true);
    expect(result.current.canAccessView('transactions')).toBe(true);
    expect(result.current.canAccessView('reports')).toBe(true);
    expect(result.current.canAccessView('inventory')).toBe(false);
    expect(result.current.canAccessView('store_pos')).toBe(false);
    expect(result.current.canAccessView('service_orders')).toBe(false);
    expect(result.current.canAccessView('online_store')).toBe(false);
    expect(result.current.hasFeature('whatsapp_ia')).toBe(false);
    expect(result.current.hasFeature('white_label_app')).toBe(false);
  });

  it('Gestão & PDV (R$ 99,90) libera Estoque/PDV/OS e bloqueia Loja Online, IA e App Próprio', () => {
    vi.mocked(useFinance).mockReturnValue(
      makeFinanceState({
        name: 'Gestão & PDV',
        price: 99.9,
        features: {
          payment_methods: true,
          commissions: true,
          advanced_reports: true,
          whatsapp_ia: false,
          inventory_pos: true,
          service_orders_schedule: true,
          online_store: false,
          nfse_integration: false,
          white_label_app: false,
        },
      }) as any,
    );

    const { result } = renderHook(() => useFeatureAccess());
    expect(result.current.canAccessView('inventory')).toBe(true);
    expect(result.current.canAccessView('store_pos')).toBe(true);
    expect(result.current.canAccessView('service_orders')).toBe(true);
    expect(result.current.canAccessView('online_store')).toBe(false);
    expect(result.current.hasFeature('whatsapp_ia')).toBe(false);
    expect(result.current.hasFeature('white_label_app')).toBe(false);
  });

  it('Loja Online & Delivery (R$ 179,90) libera Loja/NFS-e e bloqueia WhatsApp IA e App Próprio', () => {
    vi.mocked(useFinance).mockReturnValue(
      makeFinanceState({
        name: 'Loja Online & Delivery',
        price: 179.9,
        features: {
          payment_methods: true,
          commissions: true,
          advanced_reports: true,
          whatsapp_ia: false,
          inventory_pos: true,
          service_orders_schedule: true,
          online_store: true,
          nfse_integration: true,
          white_label_app: false,
        },
      }) as any,
    );

    const { result } = renderHook(() => useFeatureAccess());
    expect(result.current.canAccessView('online_store')).toBe(true);
    expect(result.current.hasFeature('nfse_integration')).toBe(true);
    expect(result.current.hasFeature('whatsapp_ia')).toBe(false);
    expect(result.current.hasFeature('white_label_app')).toBe(false);
  });

  it('Enterprise App Próprio (R$ 497,00) libera tudo incluindo white_label_app', () => {
    vi.mocked(useFinance).mockReturnValue(
      makeFinanceState({
        name: 'Enterprise App Próprio',
        price: 497.0,
        features: {
          payment_methods: true,
          commissions: true,
          advanced_reports: true,
          whatsapp_ia: true,
          inventory_pos: true,
          service_orders_schedule: true,
          online_store: true,
          nfse_integration: true,
          white_label_app: true,
        },
      }) as any,
    );

    const { result } = renderHook(() => useFeatureAccess());
    expect(result.current.hasFeature('whatsapp_ia')).toBe(true);
    expect(result.current.hasFeature('white_label_app')).toBe(true);
  });
});
