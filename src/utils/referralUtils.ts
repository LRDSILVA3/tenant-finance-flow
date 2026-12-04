// Utilitários do Programa "Indique e Ganhe" (Previna SaaS)

export const REFERRAL_STORAGE_KEY = 'previna_referral_code';
export const TRIAL_DAYS_STANDARD = 7;
export const TRIAL_DAYS_REFERRAL_BONUS = 15;
export const TRIAL_DAYS_WITH_REFERRAL = TRIAL_DAYS_STANDARD + TRIAL_DAYS_REFERRAL_BONUS; // 22 dias

export interface ReferralRecord {
  id: string;
  referrerClientId: string;
  referredClientId?: string | null;
  referralCode: string;
  referredEmail?: string | null;
  referredCompanyName?: string | null;
  status: 'trialing' | 'active' | 'rewarded' | 'churned';
  rewardMonthsAwarded: number;
  createdAt: Date;
  convertedAt?: Date | null;
  rewardedAt?: Date | null;
}

/**
 * Gera um código de indicação aleatório de 6 dígitos alfanuméricos (letras e números).
 */
export function generateReferralCode(_companyName?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function normalizeReferralCode(code?: string | null): string {
  return (code || '').trim().toUpperCase();
}

export function saveReferralCodeToStorage(code: string): void {
  const clean = normalizeReferralCode(code);
  if (!clean) return;
  try {
    localStorage.setItem(REFERRAL_STORAGE_KEY, clean);
  } catch {
    // Ignora falha de storage em modo privado restrito
  }
}

export function getReferralCodeFromStorage(): string | null {
  try {
    const val = localStorage.getItem(REFERRAL_STORAGE_KEY);
    return val ? normalizeReferralCode(val) : null;
  } catch {
    return null;
  }
}

export function clearReferralCodeFromStorage(): void {
  try {
    localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // noop
  }
}

export function buildReferralLink(code: string, origin?: string): string {
  const baseOrigin =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://gestaoprevina.com.br');
  return `${baseOrigin}/onboarding?ref=${encodeURIComponent(normalizeReferralCode(code))}`;
}

export function buildWhatsAppReferralShareUrl(code: string, origin?: string): string {
  const link = buildReferralLink(code, origin);
  const message =
    `Olá! Estou usando o Previna para organizar as finanças e o caixa da minha empresa e tem sido excelente. ` +
    `Consegui um link exclusivo para você testar com ${TRIAL_DAYS_WITH_REFERRAL} dias grátis (15 dias extras): ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
