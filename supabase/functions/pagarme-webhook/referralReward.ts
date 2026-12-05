export interface ReferralSupabaseClient {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: unknown) => {
        eq: (col: string, val: unknown) => {
          maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
        };
        order: (col: string, opts: { ascending: boolean }) => {
          limit: (n: number) => {
            maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
          };
        };
      };
    };
    update: (patch: Record<string, unknown>) => {
      eq: (col: string, val: unknown) => Promise<{ error: unknown }>;
    };
  };
}

export interface ProcessReferralRewardDeps {
  supabase: ReferralSupabaseClient;
  pagarmeSecretKey?: string;
  fetchFn?: typeof fetch;
  now?: Date;
}

export interface ProcessReferralRewardResult {
  rewarded: boolean;
  reason?: string;
  newPeriodEnd?: string;
  pagarmeCalled?: boolean;
  pagarmeOk?: boolean;
}

/**
 * Concede +30 dias (1 mês grátis) na assinatura do indicador quando o indicado paga sua 1ª fatura.
 */
export async function processReferralReward(
  referredClientId: string,
  deps: ProcessReferralRewardDeps
): Promise<ProcessReferralRewardResult> {
  const { supabase, pagarmeSecretKey, fetchFn = fetch, now = new Date() } = deps;

  try {
    const { data: referral, error: refError } = await supabase
      .from('referrals')
      .select('id, referrer_client_id, referred_company_name')
      .eq('referred_client_id', referredClientId)
      .eq('status', 'trialing')
      .maybeSingle();

    if (refError || !referral) {
      return { rewarded: false, reason: 'no_pending_referral' };
    }

    const nowIso = now.toISOString();

    const { data: referrerSub } = await supabase
      .from('subscriptions')
      .select('id, provider_subscription_id, current_period_end, status')
      .eq('client_id', referral.referrer_client_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!referrerSub) {
      await supabase
        .from('referrals')
        .update({
          status: 'active',
          converted_at: nowIso,
        })
        .eq('id', referral.id);
      return { rewarded: false, reason: 'referrer_without_subscription' };
    }

    const currentEnd = referrerSub.current_period_end ? new Date(String(referrerSub.current_period_end)) : now;
    const baseDate = currentEnd > now ? currentEnd : now;
    const newPeriodEnd = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
    const newPeriodEndIso = newPeriodEnd.toISOString();

    let pagarmeCalled = false;
    let pagarmeOk = false;

    // Postpone next charge in Pagar.me if it's a recurring card subscription
    if (
      referrerSub.provider_subscription_id &&
      pagarmeSecretKey &&
      String(referrerSub.provider_subscription_id).startsWith('sub_')
    ) {
      pagarmeCalled = true;
      try {
        const auth = btoa(`${pagarmeSecretKey}:`);
        const res = await fetchFn(
          `https://api.pagar.me/core/v5/subscriptions/${referrerSub.provider_subscription_id}/billing-date`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              next_billing_at: newPeriodEndIso,
            }),
          }
        );
        pagarmeOk = res.ok;
        if (!res.ok) {
          console.error(
            `[REFERRAL] Failed to postpone Pagar.me subscription ${referrerSub.provider_subscription_id}:`,
            await res.text()
          );
        } else {
          console.log(
            `[REFERRAL] Postponed Pagar.me subscription ${referrerSub.provider_subscription_id} to ${newPeriodEndIso}`
          );
        }
      } catch (pgErr) {
        console.error(`[REFERRAL] Error calling Pagar.me billing-date:`, pgErr);
      }
    }

    // Extend referrer's subscription period locally (+30 days)
    await supabase
      .from('subscriptions')
      .update({
        current_period_end: newPeriodEndIso,
        updated_at: nowIso,
      })
      .eq('id', referrerSub.id);

    // Mark referral as rewarded
    await supabase
      .from('referrals')
      .update({
        status: 'rewarded',
        reward_months_awarded: 1,
        converted_at: nowIso,
        rewarded_at: nowIso,
      })
      .eq('id', referral.id);

    return {
      rewarded: true,
      newPeriodEnd: newPeriodEndIso,
      pagarmeCalled,
      pagarmeOk,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err || 'unexpected_error');
    console.error('[REFERRAL] Unexpected error processing referral reward:', message);
    return { rewarded: false, reason: message };
  }
}
