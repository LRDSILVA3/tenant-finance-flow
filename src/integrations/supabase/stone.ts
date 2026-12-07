import { api } from '@/services/api';

interface CreateStoneSubscriptionPayload {
  name: string;
  planId: string;
  paymentMethodToken: string;
}

interface CreateStoneSubscriptionResponse {
  message: string;
  stoneSubscriptionId: string;
  status: string;
}

export async function createStoneSubscription(
  payload: CreateStoneSubscriptionPayload,
): Promise<CreateStoneSubscriptionResponse> {
  return api.post<CreateStoneSubscriptionResponse>(
    '/billing/stone/subscribe',
    payload,
    { skipTenantHeader: true },
  );
}
