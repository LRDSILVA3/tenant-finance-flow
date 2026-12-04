import { describe, it, expect, vi } from 'vitest';
import { processReferralReward } from '../../supabase/functions/pagarme-webhook/referralReward';

function createInMemorySupabase(initial: {
  referrals: any[];
  subscriptions: any[];
}) {
  const db = {
    referrals: initial.referrals.map((r) => ({ ...r })),
    subscriptions: initial.subscriptions.map((s) => ({ ...s })),
  };

  const makeTableApi = (table: 'referrals' | 'subscriptions') => {
    const api: any = {
      _filters: [] as Array<(row: any) => boolean>,
      select() {
        return api;
      },
      eq(col: string, val: any) {
        api._filters.push((row: any) => row[col] === val);
        return api;
      },
      order() {
        return api;
      },
      limit() {
        return api;
      },
      async maybeSingle() {
        const match = db[table].find((row) => api._filters.every((fn: any) => fn(row))) || null;
        return { data: match ? { ...match } : null, error: null };
      },
      update(patch: Record<string, any>) {
        return {
          async eq(col: string, val: any) {
            db[table] = db[table].map((row) =>
              row[col] === val ? { ...row, ...patch } : row
            );
            return { error: null };
          },
        };
      },
    };
    return api;
  };

  return {
    db,
    from: (table: 'referrals' | 'subscriptions') => makeTableApi(table),
  };
}

describe('Simulação Ponta a Ponta: Disparo para Pagar.me + Resposta + 1 Mês Grátis', () => {
  it('deve disparar PATCH billing-date no Pagar.me (+30 dias), estender current_period_end e marcar referral como rewarded', async () => {
    const now = new Date('2026-12-04T00:00:00.000Z');
    const currentEnd = '2026-12-10T00:00:00.000Z';
    const expectedNewEnd = '2027-01-09T00:00:00.000Z'; // +30 dias exatos

    const supabase = createInMemorySupabase({
      referrals: [
        {
          id: 'ref-100',
          referrer_client_id: 'client-indicador',
          referred_client_id: 'client-indicado',
          referral_code: 'TA8Y78',
          referred_company_name: 'Oficina Amiga LTDA',
          status: 'trialing',
          reward_months_awarded: 0,
        },
      ],
      subscriptions: [
        {
          id: 'sub-row-1',
          client_id: 'client-indicador',
          provider_subscription_id: 'sub_pagarme_999',
          status: 'active',
          current_period_end: currentEnd,
        },
      ],
    });

    // Simula disparo HTTP para API do Pagar.me e resposta 200 OK do Pagar.me
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: 'sub_pagarme_999', next_billing_at: expectedNewEnd }),
    } as unknown as Response);

    const result = await processReferralReward('client-indicado', {
      supabase,
      pagarmeSecretKey: 'sk_test_simulated_key',
      fetchFn: mockFetch as any,
      now,
    });

    // 1. Verifica chamada HTTP exata ao endpoint Pagar.me
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, reqInit] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.pagar.me/core/v5/subscriptions/sub_pagarme_999/billing-date');
    expect(reqInit.method).toBe('PATCH');
    expect(reqInit.headers.Authorization).toBe(`Basic ${btoa('sk_test_simulated_key:')}`);
    expect(JSON.parse(reqInit.body)).toEqual({ next_billing_at: expectedNewEnd });

    // 2. Verifica retorno da função e atualização no Supabase
    expect(result).toEqual({
      rewarded: true,
      newPeriodEnd: expectedNewEnd,
      pagarmeCalled: true,
      pagarmeOk: true,
    });

    expect(supabase.db.subscriptions[0].current_period_end).toBe(expectedNewEnd);
    expect(supabase.db.referrals[0].status).toBe('rewarded');
    expect(supabase.db.referrals[0].reward_months_awarded).toBe(1);

    // 3. Idempotência: um segundo webhook invoice.paid não pode dar outro mês grátis
    const secondRun = await processReferralReward('client-indicado', {
      supabase,
      pagarmeSecretKey: 'sk_test_simulated_key',
      fetchFn: mockFetch as any,
      now,
    });
    expect(secondRun).toEqual({ rewarded: false, reason: 'no_pending_referral' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('deve conceder +30 dias mesmo quando o indicador assinou via PIX (sem provider_subscription_id sub_*)', async () => {
    const now = new Date('2026-12-04T00:00:00.000Z');
    const supabase = createInMemorySupabase({
      referrals: [
        {
          id: 'ref-101',
          referrer_client_id: 'client-pix',
          referred_client_id: 'client-indicado-2',
          referral_code: 'L2PXAA',
          referred_company_name: 'Loja PIX LTDA',
          status: 'trialing',
          reward_months_awarded: 0,
        },
      ],
      subscriptions: [
        {
          id: 'sub-pix-1',
          client_id: 'client-pix',
          provider_subscription_id: null,
          status: 'active',
          current_period_end: '2026-12-20T00:00:00.000Z',
        },
      ],
    });

    const mockFetch = vi.fn();
    const result = await processReferralReward('client-indicado-2', {
      supabase,
      pagarmeSecretKey: 'sk_test_simulated_key',
      fetchFn: mockFetch as any,
      now,
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.rewarded).toBe(true);
    expect(result.newPeriodEnd).toBe('2027-01-19T00:00:00.000Z');
    expect(supabase.db.subscriptions[0].current_period_end).toBe('2027-01-19T00:00:00.000Z');
    expect(supabase.db.referrals[0].status).toBe('rewarded');
  });
});
