import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
  TRIAL_DAYS_STANDARD,
  TRIAL_DAYS_REFERRAL_BONUS,
  TRIAL_DAYS_WITH_REFERRAL,
  generateReferralCode,
  normalizeReferralCode,
  saveReferralCodeToStorage,
  getReferralCodeFromStorage,
  clearReferralCodeFromStorage,
  buildReferralLink,
  buildWhatsAppReferralShareUrl,
} from '@/utils/referralUtils';
import { ReferralProgramDialog } from '@/components/referrals/ReferralProgramDialog';

const mockReferralsRows = [
  {
    id: 'ref-1',
    referrer_client_id: 'client-1',
    referred_client_id: 'client-2',
    referral_code: 'OFICIN1234',
    referred_email: 'joao@oficina.com',
    referred_company_name: 'Oficina do João',
    status: 'rewarded',
    reward_months_awarded: 1,
    created_at: '2026-12-01T10:00:00.000Z',
    converted_at: '2026-12-02T10:00:00.000Z',
    rewarded_at: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'ref-2',
    referrer_client_id: 'client-1',
    referred_client_id: 'client-3',
    referral_code: 'OFICIN1234',
    referred_email: 'maria@loja.com',
    referred_company_name: 'Boutique Maria',
    status: 'trialing',
    reward_months_awarded: 0,
    created_at: '2026-12-03T10:00:00.000Z',
    converted_at: null,
    rewarded_at: null,
  },
];

vi.mock('@/contexts/FinanceContext', () => ({
  useFinance: () => ({
    currentClient: {
      id: 'client-1',
      name: 'Oficina Central',
      userId: 'user-1',
      createdAt: new Date(),
      referralCode: 'OFICIN1234',
    },
    currentPlan: {
      id: 'plan-adv',
      name: 'Avançado',
      price: 69.9,
      trialDays: 7,
      features: {},
    },
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({ data: mockReferralsRows, error: null }),
          maybeSingle: vi.fn().mockResolvedValue({ data: { referral_code: 'OFICIN1234' }, error: null }),
        })),
      })),
    })),
  },
}));

describe('Programa Indique e Ganhe (Referral Utils & UI)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('deve calcular corretamente 22 dias de trial com bônus de indicação', () => {
    expect(TRIAL_DAYS_STANDARD).toBe(7);
    expect(TRIAL_DAYS_REFERRAL_BONUS).toBe(15);
    expect(TRIAL_DAYS_WITH_REFERRAL).toBe(22);
  });

  it('deve gerar código de indicação aleatório com 6 dígitos alfanuméricos', () => {
    const code = generateReferralCode('Açaí & Cia São Paulo');
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    expect(normalizeReferralCode('  oficin1234  ')).toBe('OFICIN1234');
  });

  it('deve persistir e limpar o código de indicação no localStorage', () => {
    saveReferralCodeToStorage('oficin1234');
    expect(getReferralCodeFromStorage()).toBe('OFICIN1234');
    clearReferralCodeFromStorage();
    expect(getReferralCodeFromStorage()).toBeNull();
  });

  it('deve montar link de indicação e URL de compartilhamento do WhatsApp corretamente', () => {
    const link = buildReferralLink('OFICIN1234', 'https://gestaoprevina.com.br');
    expect(link).toBe('https://gestaoprevina.com.br/onboarding?ref=OFICIN1234');

    const waUrl = buildWhatsAppReferralShareUrl('OFICIN1234', 'https://gestaoprevina.com.br');
    expect(waUrl).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(waUrl)).toContain('22 dias grátis');
    expect(decodeURIComponent(waUrl)).toContain('OFICIN1234');
  });

  it('deve renderizar o painel Indique e Ganhe com métricas e histórico de indicações', async () => {
    render(<ReferralProgramDialog open={true} onOpenChange={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Oficina do João')).toBeInTheDocument();
      expect(screen.getByText('Boutique Maria')).toBeInTheDocument();
    });

    expect(screen.getByText('Indique e Ganhe Meses Grátis')).toBeInTheDocument();
    expect(screen.getByText('Código: OFICIN1234')).toBeInTheDocument();
    expect(screen.getByText('Mês Grátis Aplicado 🎁')).toBeInTheDocument();
    expect(screen.getByText('Em Teste Grátis')).toBeInTheDocument();
    expect(screen.getByText('+1 mês grátis')).toBeInTheDocument();
    expect(screen.getByText('~R$ 69.90 economizados')).toBeInTheDocument();
  });
});
