import { useFinance } from '@/contexts/FinanceContext';
import { PlanFeatures } from '@/types/finance';

export const VIEW_REQUIRED_FEATURE: Record<string, keyof PlanFeatures | undefined> = {
  inventory: 'inventory_pos',
  orders: 'inventory_pos',
  store_pos: 'inventory_pos',
  suppliers: 'inventory_pos',
  service_orders: 'service_orders_schedule',
  schedule: 'service_orders_schedule',
  online_store: 'online_store',
};

export const useFeatureAccess = () => {
  const { currentSubscription, currentPlan, userProfile } = useFinance();

  const isSubscriptionActive = (): boolean => {
    if (userProfile?.isAdmin) return true;
    if (!currentSubscription) return false;

    const now = new Date();

    if (currentSubscription.status === 'active') {
      return new Date(currentSubscription.currentPeriodEnd) > now;
    }

    if (currentSubscription.status === 'trialing' || currentSubscription.status === 'future') {
      return new Date(currentSubscription.trialEnd) > now;
    }

    if (currentSubscription.status === 'pending') {
      return new Date(currentSubscription.trialEnd) > now;
    }

    if (currentSubscription.status === 'canceled') {
      const trialEnd = currentSubscription.trialEnd ? new Date(currentSubscription.trialEnd) : null;
      const periodEnd = currentSubscription.currentPeriodEnd
        ? new Date(currentSubscription.currentPeriodEnd)
        : new Date();

      const endDate = trialEnd && trialEnd > now ? trialEnd : periodEnd;
      return endDate > now;
    }

    return false;
  };

  const hasFeature = (feature: keyof PlanFeatures): boolean => {
    if (userProfile?.isAdmin) return true;
    if (!isSubscriptionActive()) return false;
    if (!currentPlan) return false;

    if (feature === 'advanced_reports') {
      return true;
    }

    const explicit = currentPlan.features?.[feature];
    if (typeof explicit === 'boolean') {
      return explicit;
    }

    // Legacy plan fallback when new feature flags are not yet set on DB row
    if (feature === 'white_label_app') return false;
    if (feature === 'inventory_pos' || feature === 'service_orders_schedule') {
      return Boolean(currentPlan.features?.commissions || currentPlan.price >= 89);
    }
    if (feature === 'online_store' || feature === 'nfse_integration') {
      return Boolean(currentPlan.features?.whatsapp_ia || currentPlan.price >= 149);
    }

    return Boolean(explicit);
  };

  const canAccessView = (view: string): boolean => {
    const required = VIEW_REQUIRED_FEATURE[view];
    if (!required) return true;
    return hasFeature(required);
  };

  return {
    hasFeature,
    canAccessView,
    isSubscriptionActive: isSubscriptionActive(),
    subscriptionStatus: currentSubscription?.status || 'none',
    planName: currentPlan?.name || 'Financeiro Essencial',
  };
};
