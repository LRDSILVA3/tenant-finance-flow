import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { api } from '@/services/api';
import {
  createPagarmeSubscription,
  cancelPagarmeSubscription,
  translatePagarmeError,
} from '@/integrations/supabase/pagarme';
import { useAuth } from '@/hooks/useAuth';
import { Subscription, Plan, BillingMethod, SubscriptionStatus, Address } from '@/types/finance';
import { toast } from '@/hooks/use-toast';

interface SubscriptionContextType {
  plans: Plan[];
  currentSubscription: Subscription | null;
  currentPlan: Plan | null;
  billingMethods: BillingMethod[];
  loadingPlans: boolean;
  loadingSubscription: boolean;
  loadSubscription: (clientId: string) => Promise<void>;
  changePlan: (clientId: string, planId: string) => Promise<void>;
  subscribeWithPagarme: (
    clientId: string,
    planId: string,
    cardToken?: string,
    document?: string,
    customerName?: string,
    phone?: string,
    address?: Omit<Address, 'id' | 'clientId' | 'isMain' | 'type'>,
    paymentMethod?: 'credit_card' | 'pix',
  ) => Promise<{ success: boolean; qrCode?: string; qrCodeUrl?: string; error?: string }>;
  cancelSubscription: (subscriptionId: string) => Promise<boolean>;
  saveBillingMethod: (
    clientId: string,
    method: Omit<BillingMethod, 'id' | 'clientId' | 'createdAt'>,
  ) => Promise<void>;
  updatePlan: (planId: string, updates: Partial<Plan>) => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null);
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  const [billingMethods, setBillingMethods] = useState<BillingMethod[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [loadingSubscription, setLoadingSubscription] = useState(false);

  useEffect(() => {
    setCurrentSubscription(null);
    setCurrentPlan(null);
    setBillingMethods([]);
  }, [user?.id]);

  const loadPlans = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const res = await api.get<{ plans: any[] }>('/billing/plans', {
        skipTenantHeader: true,
      });
      if (res?.plans) {
        setPlans(
          res.plans.map((p: any) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: Number(p.price),
            trialDays: Number(p.trial_months) === 1 ? 7 : Number(p.trial_months || 0),
            features: p.features,
            isActive: p.is_active,
            createdAt: new Date(p.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading plans:', err);
    } finally {
      setLoadingPlans(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const loadSubscription = useCallback(
    async (clientId: string) => {
      if (!user || !clientId) return;

      setLoadingSubscription(true);
      try {
        const res = await api.get<{ subscription: any | null }>('/billing/subscription', {
          clientId,
        });
        const data = res?.subscription;
        if (data && data.plans) {
          const planData = data.plans;
          setCurrentSubscription({
            id: data.id,
            clientId: data.client_id,
            planId: data.plan_id,
            status: data.status as SubscriptionStatus,
            trialStart: new Date(data.trial_start),
            trialEnd: new Date(data.trial_end),
            currentPeriodStart: new Date(data.current_period_start),
            currentPeriodEnd: new Date(data.current_period_end),
            createdAt: new Date(data.created_at),
          });
          setCurrentPlan({
            id: planData.id,
            name: planData.name,
            description: planData.description,
            price: Number(planData.price),
            trialDays: planData.trial_months,
            features: planData.features as any,
            isActive: planData.is_active,
            createdAt: new Date(planData.created_at),
          });
        } else {
          setCurrentSubscription(null);
          setCurrentPlan(null);
        }
      } catch {
        setCurrentSubscription(null);
        setCurrentPlan(null);
      } finally {
        setLoadingSubscription(false);
      }
    },
    [user],
  );

  const changePlan = useCallback(
    async (clientId: string, planId: string) => {
      setLoadingSubscription(true);
      try {
        await api.post('/billing/change-plan', { planId }, { clientId });
        await loadSubscription(clientId);
        toast({ title: 'Plano atualizado com sucesso' });
      } catch (err: unknown) {
        toast({
          title: 'Erro ao atualizar plano',
          description: err instanceof Error ? err.message : 'Erro desconhecido',
          variant: 'destructive',
        });
      } finally {
        setLoadingSubscription(false);
      }
    },
    [loadSubscription],
  );

  const subscribeWithPagarme = useCallback(
    async (
      clientId: string,
      planId: string,
      cardToken?: string,
      document?: string,
      customerName?: string,
      phone?: string,
      address?: Omit<Address, 'id' | 'clientId' | 'isMain' | 'type'>,
      paymentMethod: 'credit_card' | 'pix' = 'credit_card',
    ): Promise<{ success: boolean; qrCode?: string; qrCodeUrl?: string; error?: string }> => {
      setLoadingSubscription(true);
      const targetPlan = plans.find(p => p.id === planId);
      if (!targetPlan || !user) return { success: false, error: 'Plano ou usuário inválido' };

      try {
        const payload = {
          clientId,
          planId,
          planName: targetPlan.name,
          amount: Math.round(targetPlan.price * 100),
          cardToken,
          paymentMethod,
          customer: {
            name: String(
              customerName || user.fullName || user.user_metadata?.full_name || user.email || 'Cliente',
            ).trim(),
            email: String(user.email),
            document: String(document || '00000000000').replace(/\D/g, ''),
            phone: String(phone || '00000000000').replace(/\D/g, ''),
            address: address
              ? {
                  zipCode: String(address.zipCode).replace(/\D/g, ''),
                  street: String(address.street),
                  number: String(address.number),
                  complement: address.complement ? String(address.complement) : undefined,
                  neighborhood: address.neighborhood ? String(address.neighborhood) : undefined,
                  city: String(address.city),
                  state: String(address.state),
                }
              : {
                  zipCode: '01001000',
                  street: 'Endereço não informado',
                  number: 'S/N',
                  city: 'Sao Paulo',
                  state: 'SP',
                },
          },
        };

        const response = await createPagarmeSubscription(payload);

        if (response.success) {
          await loadSubscription(clientId);
          toast({ title: 'Assinatura processada com sucesso!' });
          return {
            success: true,
            qrCode: response.qrCode,
            qrCodeUrl: response.qrCodeUrl,
          };
        }
        throw new Error(response.error || 'Erro no pagamento');
      } catch (error: any) {
        const friendlyMessage = translatePagarmeError(error.message);
        toast({ title: 'Erro no pagamento', description: friendlyMessage, variant: 'destructive' });
        return { success: false, error: friendlyMessage };
      } finally {
        setLoadingSubscription(false);
      }
    },
    [user, plans, loadSubscription],
  );

  const cancelSubscription = useCallback(
    async (subscriptionId: string): Promise<boolean> => {
      setLoadingSubscription(true);
      try {
        const response = await cancelPagarmeSubscription(subscriptionId);
        if (response.success) {
          if (currentSubscription) await loadSubscription(currentSubscription.clientId);
          toast({ title: 'Assinatura cancelada com sucesso' });
          return true;
        }
        throw new Error(response.error);
      } catch (error: any) {
        toast({ title: 'Erro ao cancelar', description: error.message, variant: 'destructive' });
        return false;
      } finally {
        setLoadingSubscription(false);
      }
    },
    [currentSubscription, loadSubscription],
  );

  const saveBillingMethod = useCallback(
    async (clientId: string, method: Omit<BillingMethod, 'id' | 'clientId' | 'createdAt'>) => {
      await api.post(
        '/billing/methods',
        {
          cardHolderName: method.cardHolderName,
          cardLast4: method.cardLast4,
          cardBrand: method.cardBrand,
          cardExpiry: method.cardExpiry,
          isDefault: method.isDefault,
        },
        { clientId },
      );
    },
    [],
  );

  const updatePlan = useCallback(
    async (planId: string, updates: Partial<Plan>) => {
      try {
        await api.put(`/billing/plans/${planId}`, updates, {
          skipTenantHeader: true,
        });
        await loadPlans();
        toast({ title: 'Plano atualizado com sucesso' });
      } catch (err: unknown) {
        toast({
          title: 'Erro ao atualizar plano',
          description: err instanceof Error ? err.message : 'Erro desconhecido',
          variant: 'destructive',
        });
      }
    },
    [loadPlans],
  );

  const value = React.useMemo(
    () => ({
      plans,
      currentSubscription,
      currentPlan,
      billingMethods,
      loadingPlans,
      loadingSubscription,
      loadSubscription,
      changePlan,
      subscribeWithPagarme,
      cancelSubscription,
      saveBillingMethod,
      updatePlan,
    }),
    [
      plans,
      currentSubscription,
      currentPlan,
      billingMethods,
      loadingPlans,
      loadingSubscription,
      loadSubscription,
      changePlan,
      subscribeWithPagarme,
      cancelSubscription,
      saveBillingMethod,
      updatePlan,
    ],
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) throw new Error('useSubscription must be used within a SubscriptionProvider');
  return context;
};
