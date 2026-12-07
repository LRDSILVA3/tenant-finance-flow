import { api } from '@/services/api';

export interface PagarmeSubscriptionPayload {
  clientId: string;
  planId: string;
  planName: string;
  amount: number; // in cents
  cardToken?: string;
  paymentMethod?: 'credit_card' | 'pix';
  customer: {
    name: string;
    email: string;
    document: string;
    phone: string;
    address: {
      zipCode: string;
      street: string;
      number: string;
      complement?: string;
      neighborhood?: string;
      city: string;
      state: string;
    };
  };
}

export interface PagarmeSubscriptionResponse {
  success: boolean;
  pagarmeSubscriptionId: string | null;
  status: string;
  qrCode?: string;
  qrCodeUrl?: string;
  error?: string;
}

export async function createPagarmeSubscription(
  payload: PagarmeSubscriptionPayload,
): Promise<PagarmeSubscriptionResponse> {
  return api.post<PagarmeSubscriptionResponse>(
    '/billing/pagarme/subscribe',
    payload,
    { clientId: payload.clientId },
  );
}

export async function cancelPagarmeSubscription(
  subscriptionId: string,
): Promise<{ success: boolean; message?: string; error?: string }> {
  return api.post<{ success: boolean; message?: string; error?: string }>(
    '/billing/pagarme/cancel',
    { subscriptionId },
    { skipTenantHeader: true },
  );
}

export function translatePagarmeError(message: string): string {
  if (!message) return 'Erro no faturamento. Verifique os dados do seu cartão.';

  const msgLower = message.toLowerCase();

  if (
    msgLower.includes('card verification failed') ||
    msgLower.includes('could not create credit card')
  ) {
    return 'A verificação do cartão falhou. Verifique os dados do seu cartão (número, validade, CVV) ou tente outro cartão.';
  }
  if (msgLower.includes('brand is not supported')) {
    return 'A bandeira deste cartão não é aceita. Tente com outro cartão.';
  }
  if (msgLower.includes('expired')) {
    return 'O cartão digitado está expirado. Verifique a data de validade.';
  }
  if (msgLower.includes('holder_name') || msgLower.includes('holder name')) {
    return 'O nome do titular do cartão está incorreto ou incompleto.';
  }
  if (msgLower.includes('invalid card number') || msgLower.includes('number is invalid')) {
    return 'O número do cartão de crédito digitado é inválido.';
  }
  if (msgLower.includes('cvv') || msgLower.includes('security code')) {
    return 'O código de segurança (CVV) digitado é inválido.';
  }
  if (msgLower.includes('transaction') && msgLower.includes('declined')) {
    return 'Transação recusada pelo banco. Verifique o limite disponível ou tente outro cartão.';
  }

  return message;
}
