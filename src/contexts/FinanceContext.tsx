import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { api, ACTIVE_CLIENT_STORAGE_KEY } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import {
  Language,
  UserProfile,
  Client,
  UserRole,
  Address,
  CustomPaymentMethod,
  BusinessSegment,
  Plan,
  Subscription,
  Category,
  Transaction,
  Collaborator,
  TransactionType,
  Customer,
  SystemNotification,
  Supplier,
  Order,
} from '@/types/finance';
import { translations, Translations } from '@/i18n/translations';
import { useSubscription } from './SubscriptionContext';
import { useTransactions } from './TransactionContext';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';

interface UserSettings {
  enablePaymentMethods: boolean;
  enableCommission: boolean;
  enableWhatsappIA: boolean;
}

interface ExtendedClient extends Client {
  role?: UserRole;
}

interface FinanceContextType {
  // Auth & Profile
  isAuthenticated: boolean;
  authLoading: boolean;
  signOut: () => Promise<void>;
  userProfile: UserProfile | null;
  userRole: UserRole | null;
  updateProfile: (updates: { whatsappNumber?: string }) => Promise<void>;

  // Language
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;

  // Clients
  clients: Client[];
  currentClient: Client | null;
  setCurrentClient: (client: Client | null) => void;
  addClient: (client: { name: string; taxId?: string }, userId?: string) => Promise<string | undefined>;
  loadingClients: boolean;

  // Addresses
  currentAddress: Address | null;
  loadAddress: (clientId: string) => Promise<Address | null>;
  saveAddress: (clientId: string, address: Omit<Address, 'id' | 'clientId'>) => Promise<void>;

  // User Settings
  userSettings: UserSettings;
  updateUserSettings: (settings: Partial<UserSettings>) => Promise<void>;

  // Business Segment / Mode
  businessSegment: BusinessSegment;
  updateBusinessSegment: (segment: BusinessSegment) => Promise<void>;

  // Proxy to SubscriptionContext
  plans: Plan[];
  currentSubscription: Subscription | null;
  currentPlan: Plan | null;
  loadingSubscription: boolean;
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
  changePlan: (clientId: string, planId: string) => Promise<void>;
  updatePlan: (planId: string, updates: Partial<Plan>) => Promise<void>;

  // Proxy to TransactionContext
  categories: Category[];
  transactions: Transaction[];
  collaborators: Collaborator[];
  customers: Customer[];
  orders: Order[];
  customPaymentMethods: CustomPaymentMethod[];
  addTransaction: (
    transaction: Omit<Transaction, 'id' | 'createdAt'>,
    recurrence?: { count?: number; until?: Date },
  ) => Promise<any>;
  updateTransaction: (
    id: string,
    transaction: Partial<Transaction> & { markLinkedOrderPaid?: boolean },
  ) => Promise<void>;
  deleteTransaction: (id: string, recurringOption?: 'single' | 'future' | 'all') => Promise<void>;
  addCategory: (category: Omit<Category, 'id' | 'createdAt'>) => Promise<Category | null>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addCollaborator: (name: string) => Promise<Collaborator | null>;
  updateCollaborator: (id: string, name: string) => Promise<void>;
  deleteCollaborator: (id: string) => Promise<void>;
  addCustomPaymentMethod: (
    name: string,
    parentType: 'cash' | 'card' | 'pix' | 'boleto' | 'other',
  ) => Promise<CustomPaymentMethod | null>;
  deleteCustomPaymentMethod: (id: string) => Promise<void>;
  getCategoriesByType: (type: TransactionType) => Category[];
  getCategoryById: (id: string) => Category | undefined;
  getCollaboratorById: (id: string) => Collaborator | undefined;
  getCustomerById: (id: string) => Customer | undefined;
  loadCustomers: (clientId: string) => Promise<void>;
  suppliers: Supplier[];
  loadSuppliers: (clientId: string) => Promise<void>;
  getSupplierById: (id: string) => Supplier | undefined;
  loadOrders: (clientId: string) => Promise<void>;
  getOrderById: (id: string) => Order | undefined;

  // Notifications
  notifications: SystemNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearNotification: (id: string) => void;
  refreshNotifications: () => Promise<void>;

  // Formatters
  formatCurrency: (value?: number | null) => string;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, loading: authLoading, signOut } = useAuth();
  const sub = useSubscription();
  const tx = useTransactions();

  const { loadSubscription, currentSubscription, currentPlan } = sub;

  const {
    loadCategories,
    loadTransactions,
    loadCollaborators,
    loadCustomers,
    loadCustomPaymentMethods,
    loadSuppliers,
    loadOrders,
  } = tx;

  const [language, setLanguage] = useState<Language>('pt');
  const [clients, setClients] = useState<ExtendedClient[]>([]);
  const [currentClientState, setCurrentClientState] = useState<ExtendedClient | null>(null);
  const [loadingClients, setLoadingClients] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings>({
    enablePaymentMethods: false,
    enableCommission: false,
    enableWhatsappIA: false,
  });
  const [currentAddress, setCurrentAddress] = useState<Address | null>(null);

  const setCurrentClient = useCallback((client: Client | null) => {
    setCurrentClientState(client as ExtendedClient | null);
    try {
      if (client?.id) {
        localStorage.setItem(ACTIVE_CLIENT_STORAGE_KEY, client.id);
      } else {
        localStorage.removeItem(ACTIVE_CLIENT_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const currentClient = currentClientState;

  // Notifications states
  const [rawAlerts, setRawAlerts] = useState<Omit<SystemNotification, 'read'>[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('read_notification_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [clearedNotificationIds, setClearedNotificationIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('cleared_notification_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Reset context states when user changes/logs out
  useEffect(() => {
    setClients([]);
    setCurrentClientState(null);
    setUserProfile(null);
    setUserRole(null);
    setCurrentAddress(null);
    setRawAlerts([]);
  }, [user?.id]);

  const t = translations[language];
  const isAuthenticated = !!user;

  const isSubscriptionActive = useCallback((): boolean => {
    if (userProfile?.isAdmin) return true;
    if (!currentSubscription || !currentPlan) return false;
    const now = new Date();
    const status = currentSubscription.status;
    if (status === 'active') return new Date(currentSubscription.currentPeriodEnd) > now;
    if (status === 'trialing') return new Date(currentSubscription.trialEnd) > now;
    if (status === 'pending') return new Date(currentSubscription.trialEnd) > now;
    if (status === 'canceled') {
      const endDate = currentSubscription.currentPeriodEnd || currentSubscription.trialEnd;
      return new Date(endDate) > now;
    }
    return false;
  }, [userProfile, currentSubscription, currentPlan]);

  const refreshNotifications = useCallback(async () => {
    if (!currentClient?.id) {
      setRawAlerts([]);
      return;
    }

    try {
      const list: Omit<SystemNotification, 'read'>[] = [];

      // 1. Plan warning notification
      if (currentSubscription && !userProfile?.isAdmin) {
        const now = new Date();
        const trialEnd = currentSubscription.trialEnd ? new Date(currentSubscription.trialEnd) : null;
        const periodEnd = currentSubscription.currentPeriodEnd
          ? new Date(currentSubscription.currentPeriodEnd)
          : new Date();

        const endDate =
          currentSubscription.status === 'trialing' ||
          currentSubscription.status === 'pending' ||
          currentSubscription.status === 'future' ||
          (currentSubscription.status === 'canceled' && trialEnd && trialEnd > now)
            ? trialEnd || periodEnd
            : periodEnd;

        const daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        if (daysRemaining < 0) {
          list.push({
            id: 'plan-expired',
            type: 'plan_expiration',
            title: 'Assinatura Expirada',
            message:
              'Sua conta está em modo de leitura. Renove sua assinatura para adicionar novos lançamentos.',
            date: new Date(),
          });
        } else if (daysRemaining <= 3) {
          const msg =
            currentSubscription.status === 'trialing' || currentSubscription.status === 'future'
              ? `Seu período de teste grátis termina em ${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'}.`
              : currentSubscription.status === 'canceled'
                ? `Seu acesso à conta termina em ${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'}.`
                : `Sua assinatura expira em ${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'}. Verifique seu método de pagamento.`;
          list.push({
            id: `plan-warning-${daysRemaining}`,
            type: 'plan_expiration',
            title: 'Assinatura Expirando em Breve',
            message: msg,
            date: new Date(),
          });
        }
      }

      // 2-5. Fetch aggregated notification dataset from Node API in a single request
      try {
        const res = await api.get<{
          products?: any[];
          customers?: any[];
          pendingTransactions?: any[];
          cashBalance?: number;
          rewardedReferrals?: any[];
        }>(`/clients/${currentClient.id}/notifications-data`, {
          clientId: currentClient.id,
        });

        if (res?.products) {
          res.products.forEach((p: any) => {
            const currentStock = Number(p.current_stock ?? 0);
            const minStock = Number(p.min_stock ?? 0);
            if (currentStock <= minStock) {
              list.push({
                id: `low_stock-${p.id}`,
                type: 'low_stock',
                title: `Estoque Baixo: ${p.name}`,
                message: `Produto possui apenas ${currentStock} ${p.unit || 'UN'} em estoque (mínimo de ${minStock}).`,
                date: new Date(p.updated_at || p.created_at),
                referenceId: p.id,
              });
            }

            if (p.cost_price && p.sale_price && Number(p.cost_price) > Number(p.sale_price)) {
              list.push({
                id: `negative_margin-${p.id}`,
                type: 'margin_warning',
                title: `Margem Negativa: ${p.name}`,
                message: `Atenção: O preço de custo (R$ ${Number(p.cost_price).toFixed(2)}) é maior que o preço de venda (R$ ${Number(p.sale_price).toFixed(2)}).`,
                date: new Date(p.updated_at || p.created_at),
                referenceId: p.id,
              });
            }

            if (p.expiration_date) {
              const dateOnly = String(p.expiration_date).split('T')[0];
              const expDate = new Date(`${dateOnly}T00:00:00`);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              const formattedExp = new Intl.DateTimeFormat('pt-BR').format(expDate);

              if (diffDays < 0) {
                list.push({
                  id: `expired-${p.id}-${dateOnly}`,
                  type: 'expired_product',
                  title: `Produto Vencido: ${p.name}`,
                  message: `O lote deste produto venceu no dia ${formattedExp}.`,
                  date: expDate,
                  referenceId: p.id,
                });
              } else if (diffDays <= 30) {
                list.push({
                  id: `expiring-${p.id}-${dateOnly}`,
                  type: 'expiring_product',
                  title: `Produto Próximo ao Vencimento: ${p.name}`,
                  message: `O produto vence em ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'} (${formattedExp}).`,
                  date: expDate,
                  referenceId: p.id,
                });
              }
            }
          });
        }

        if (res?.customers) {
          const today = new Date();
          const todayMonth = today.getMonth() + 1;
          const todayDay = today.getDate();

          res.customers.forEach((c: any) => {
            if (c.birth_date) {
              const [, bMonth, bDay] = String(c.birth_date).split('T')[0].split('-').map(Number);
              if (bMonth === todayMonth && bDay === todayDay) {
                list.push({
                  id: `birthday-${c.id}-${todayMonth}-${todayDay}`,
                  type: 'birthday',
                  title: `🎉 Aniversário Hoje: ${c.name}`,
                  message: `Hoje é aniversário do cliente ${c.name}! Entre em contato para parabenizá-lo ou oferecer uma oferta especial.`,
                  date: new Date(),
                  referenceId: c.id,
                });
              }
            }
          });
        }

        if (res?.pendingTransactions) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          res.pendingTransactions.forEach((txRow: any) => {
            if (txRow.date) {
              const dateOnly = String(txRow.date).split('T')[0];
              const txDate = new Date(`${dateOnly}T00:00:00`);
              const diffDays = Math.ceil((txDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

              if (txRow.type === 'income') {
                if (diffDays < 0) {
                  list.push({
                    id: `overdue-receivable-${txRow.id}`,
                    type: 'invoice_error',
                    title: `Conta a Receber Atrasada: ${txRow.description}`,
                    message: `A receita de R$ ${Number(txRow.amount).toFixed(2)} está atrasada desde o dia ${new Intl.DateTimeFormat('pt-BR').format(txDate)}.`,
                    date: txDate,
                    referenceId: txRow.id,
                  });
                } else if (diffDays === 0) {
                  list.push({
                    id: `today-receivable-${txRow.id}`,
                    type: 'low_stock',
                    title: `Conta a Receber Vence Hoje: ${txRow.description}`,
                    message: `A receita de R$ ${Number(txRow.amount).toFixed(2)} vence hoje. Verifique com o cliente.`,
                    date: today,
                    referenceId: txRow.id,
                  });
                }
              } else if (txRow.type === 'expense') {
                if (diffDays < 0) {
                  list.push({
                    id: `overdue-payable-${txRow.id}`,
                    type: 'invoice_error',
                    title: `Conta a Pagar Atrasada: ${txRow.description}`,
                    message: `A despesa de R$ ${Number(txRow.amount).toFixed(2)} está atrasada desde o dia ${new Intl.DateTimeFormat('pt-BR').format(txDate)}.`,
                    date: txDate,
                    referenceId: txRow.id,
                  });
                } else if (diffDays === 0) {
                  list.push({
                    id: `today-payable-${txRow.id}`,
                    type: 'low_stock',
                    title: `Conta a Pagar Vence Hoje: ${txRow.description}`,
                    message: `A despesa de R$ ${Number(txRow.amount).toFixed(2)} vence hoje. Realize o pagamento para evitar juros.`,
                    date: today,
                    referenceId: txRow.id,
                  });
                }
              }
            }
          });
        }

        if (typeof res?.cashBalance === 'number') {
          if (res.cashBalance < 0) {
            list.push({
              id: 'cash-balance-negative',
              type: 'invoice_error',
              title: 'Caixa Geral Negativo!',
              message: `Atenção: O saldo do seu fluxo de caixa geral está negativo: R$ ${res.cashBalance.toFixed(2)}.`,
              date: new Date(),
            });
          } else if (res.cashBalance < 500) {
            list.push({
              id: 'cash-balance-critical',
              type: 'low_stock',
              title: 'Saldo de Caixa Baixo',
              message: `Atenção: Seu saldo de caixa geral está abaixo de R$ 500,00 (Saldo atual: R$ ${res.cashBalance.toFixed(2)}).`,
              date: new Date(),
            });
          }
        }

        if (Array.isArray(res?.rewardedReferrals)) {
          res.rewardedReferrals.forEach((ref: any) => {
            const companyLabel = ref.referred_company_name || ref.referred_email || 'seu amigo';
            list.push({
              id: `referral-rewarded-${ref.id}`,
              type: 'subscription_expiring',
              title: `🎁 1 Mês Grátis Ganho por Indicação!`,
              message: `Parabéns! ${companyLabel} ativou a assinatura do Previna e você ganhou 1 mês grátis na sua mensalidade.`,
              date: new Date(ref.rewarded_at || ref.created_at),
              referenceId: ref.id,
            });
          });
        }
      } catch {
        // Non-blocking fallback when offline or in isolated tests
      }

      list.sort((a, b) => b.date.getTime() - a.date.getTime());
      setRawAlerts(list);
    } catch (err) {
      console.error('Error generating notifications:', err);
    }
  }, [currentClient?.id, currentSubscription, userProfile?.isAdmin]);

  const notifications = React.useMemo(() => {
    return rawAlerts
      .filter(n => !clearedNotificationIds.includes(n.id))
      .map(n => ({
        ...n,
        read: readNotificationIds.includes(n.id),
      }));
  }, [rawAlerts, readNotificationIds, clearedNotificationIds]);

  const unreadNotificationsCount = React.useMemo(() => {
    return notifications.filter(n => !n.read).length;
  }, [notifications]);

  const markNotificationAsRead = useCallback((id: string) => {
    setReadNotificationIds(prev => {
      const next = prev.includes(id) ? prev : [...prev, id];
      localStorage.setItem('read_notification_ids', JSON.stringify(next));
      return next;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    const idsToMark = notifications.map(n => n.id);
    setReadNotificationIds(prev => {
      const next = Array.from(new Set([...prev, ...idsToMark]));
      localStorage.setItem('read_notification_ids', JSON.stringify(next));
      return next;
    });
  }, [notifications]);

  const clearNotification = useCallback((id: string) => {
    setClearedNotificationIds(prev => {
      const next = prev.includes(id) ? prev : [...prev, id];
      localStorage.setItem('cleared_notification_ids', JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    if (currentClient?.id) {
      refreshNotifications();
    }
  }, [currentClient?.id, currentSubscription?.id, refreshNotifications]);

  const loadAddress = useCallback(async (clientId: string) => {
    try {
      const res = await api.get<{ address: any | null }>(`/clients/${clientId}/address`, {
        clientId,
      });
      const data = res?.address;
      if (data) {
        const addr: Address = {
          id: data.id,
          clientId: data.client_id,
          type: data.type,
          zipCode: data.zip_code,
          street: data.street,
          number: data.number,
          complement: data.complement,
          neighborhood: data.neighborhood,
          city: data.city,
          state: data.state,
          country: data.country,
          isMain: data.is_main,
        };
        setCurrentAddress(addr);
        return addr;
      }
    } catch {
      // ignore if no address yet
    }
    setCurrentAddress(null);
    return null;
  }, []);

  const saveAddress = useCallback(
    async (clientId: string, address: Omit<Address, 'id' | 'clientId'>) => {
      await api.put(
        `/clients/${clientId}/address`,
        {
          type: address.type,
          zipCode: address.zipCode,
          street: address.street,
          number: address.number,
          complement: address.complement,
          neighborhood: address.neighborhood,
          city: address.city,
          state: address.state,
          country: address.country,
          isMain: address.isMain,
        },
        { clientId },
      );
      await loadAddress(clientId);
    },
    [loadAddress],
  );

  useEffect(() => {
    if (!user) return;

    // Immediate optimistic profile hydration from JWT user object
    setUserProfile({
      id: user.id,
      isAdmin: Boolean(user.isAdmin),
      email: user.email || undefined,
      whatsappNumber: user.whatsappNumber || undefined,
      updatedAt: new Date(),
    });

    api
      .get<{ profile: any }>('/users/me/profile', { skipTenantHeader: true })
      .then(res => {
        if (res?.profile) {
          setUserProfile({
            id: res.profile.id,
            isAdmin: Boolean(res.profile.is_admin),
            email: res.profile.email || user.email || undefined,
            whatsappNumber: res.profile.whatsapp_number || undefined,
            updatedAt: new Date(res.profile.updated_at || Date.now()),
          });
        }
      })
      .catch(() => {
        // Keep optimistic profile when mocked or offline
      });
  }, [user]);

  const updateProfile = useCallback(
    async (updates: { whatsappNumber?: string }) => {
      if (!user) return;
      try {
        const res = await api.put<{ profile: any }>(
          '/users/me/profile',
          { whatsappNumber: updates.whatsappNumber },
          { skipTenantHeader: true },
        );

        setUserProfile(prev =>
          prev
            ? {
                ...prev,
                whatsappNumber: res?.profile?.whatsapp_number ?? updates.whatsappNumber,
              }
            : null,
        );
        toast({ title: 'Perfil atualizado', description: 'Suas alterações foram salvas.' });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro ao atualizar perfil';
        toast({
          title: msg.includes('já está vinculado') ? 'Telefone já em uso' : 'Erro ao atualizar perfil',
          description: msg,
          variant: 'destructive',
        });
      }
    },
    [user],
  );

  useEffect(() => {
    if (user && currentClient?.id) {
      const roleFromClient = (currentClient as ExtendedClient).role;
      if (roleFromClient) {
        setUserRole(roleFromClient);
      } else if (currentClient.userId === user.id) {
        setUserRole('owner');
      } else {
        setUserRole('collaborator');
      }
      loadAddress(currentClient.id);
    } else {
      setUserRole(null);
      setCurrentAddress(null);
    }
  }, [user, currentClient, loadAddress]);

  const loadClients = useCallback(async () => {
    if (!user) return;
    setLoadingClients(true);
    try {
      const res = await api.get<{ clients: any[] }>('/clients', {
        skipTenantHeader: true,
      });

      if (res?.clients && Array.isArray(res.clients)) {
        const mapped: ExtendedClient[] = res.clients.map((c: any) => {
          const storedSegment = localStorage.getItem(`tf_business_segment_${c.id}`);
          return {
            id: c.id,
            name: c.name,
            taxId: c.tax_id,
            userId: c.user_id,
            createdAt: new Date(c.created_at),
            businessSegment:
              (storedSegment as BusinessSegment) ||
              (c.business_segment as BusinessSegment) ||
              'full',
            referralCode: c.referral_code || undefined,
            referredByCode: c.referred_by_code || undefined,
            role: (c.role as UserRole) || (c.user_id === user.id ? 'owner' : 'collaborator'),
          };
        });

        setClients(mapped);
        if (mapped.length > 0 && !currentClientState) {
          const savedId = localStorage.getItem(ACTIVE_CLIENT_STORAGE_KEY);
          const preferred = mapped.find(c => c.id === savedId) || mapped[0];
          setCurrentClient(preferred);
        }
      }
    } catch (err) {
      console.error('Error loading clients:', err);
    } finally {
      setLoadingClients(false);
    }
  }, [user, currentClientState, setCurrentClient]);

  useEffect(() => {
    if (user) loadClients();
  }, [user, loadClients]);

  useEffect(() => {
    if (currentClient?.id) {
      if (typeof loadSubscription === 'function') loadSubscription(currentClient.id);
      if (typeof loadCategories === 'function') loadCategories(currentClient.id);
      if (typeof loadTransactions === 'function') loadTransactions(currentClient.id);
      if (typeof loadCollaborators === 'function') loadCollaborators(currentClient.id);
      if (typeof loadCustomers === 'function') loadCustomers(currentClient.id);
      if (typeof loadCustomPaymentMethods === 'function') loadCustomPaymentMethods(currentClient.id);
      if (typeof loadSuppliers === 'function') loadSuppliers(currentClient.id);
      if (typeof loadOrders === 'function') loadOrders(currentClient.id);
    }
  }, [
    currentClient?.id,
    loadSubscription,
    loadCategories,
    loadTransactions,
    loadCollaborators,
    loadCustomers,
    loadCustomPaymentMethods,
    loadSuppliers,
    loadOrders,
  ]);

  // Sync settings with plan and subscription status
  useEffect(() => {
    const active = isSubscriptionActive();
    const isAdmin = userProfile?.isAdmin;

    setUserSettings({
      enablePaymentMethods: Boolean(isAdmin || (active ? currentPlan?.features.payment_methods : false)),
      enableCommission: Boolean(isAdmin || (active ? currentPlan?.features.commissions : false)),
      enableWhatsappIA: Boolean(isAdmin || (active ? currentPlan?.features.whatsapp_ia : false)),
    });
  }, [currentPlan, isSubscriptionActive, userProfile?.isAdmin]);

  const addClient = useCallback(
    async (client: { name: string; taxId?: string }, userId?: string) => {
      const targetUserId = userId || user?.id;
      if (!targetUserId) return;

      const res = await api.post<{ client: any }>(
        '/clients',
        { name: client.name, taxId: client.taxId },
        { skipTenantHeader: true },
      );

      const data = res?.client;
      if (data) {
        const newC: ExtendedClient = {
          id: data.id,
          name: data.name,
          taxId: data.tax_id,
          userId: data.user_id,
          createdAt: new Date(data.created_at),
          businessSegment: (data.business_segment as BusinessSegment) || 'full',
          referralCode: data.referral_code || undefined,
          referredByCode: data.referred_by_code || undefined,
          role: 'owner',
        };
        setClients(prev => [...prev, newC]);
        setCurrentClient(newC);
        return data.id as string;
      }
    },
    [user?.id, setCurrentClient],
  );

  const updateUserSettings = useCallback(
    async (settings: Partial<UserSettings>) => {
      if (!user) return;
      const newS = { ...userSettings, ...settings };
      await api.put(
        '/users/me/settings',
        {
          enablePaymentMethods: newS.enablePaymentMethods,
          enableCommission: newS.enableCommission,
        },
        { skipTenantHeader: true },
      );
      setUserSettings(newS);
    },
    [user, userSettings],
  );

  const businessSegment: BusinessSegment = React.useMemo(() => {
    if (!currentClient) return 'full';
    const stored = localStorage.getItem(`tf_business_segment_${currentClient.id}`);
    return (stored as BusinessSegment) || currentClient.businessSegment || 'full';
  }, [currentClient]);

  const updateBusinessSegment = useCallback(
    async (segment: BusinessSegment) => {
      if (!currentClient) return;
      try {
        localStorage.setItem(`tf_business_segment_${currentClient.id}`, segment);
        setCurrentClientState(prev => (prev ? { ...prev, businessSegment: segment } : null));
        setClients(prev =>
          prev.map(c => (c.id === currentClient.id ? { ...c, businessSegment: segment } : c)),
        );

        await api.put(
          `/clients/${currentClient.id}`,
          { businessSegment: segment },
          { clientId: currentClient.id },
        );
      } catch (err) {
        console.warn('Could not persist business_segment to clients API:', err);
      }
    },
    [currentClient],
  );

  const withSubscriptionCheck = useCallback(
    (fn: (...args: any[]) => Promise<any>) => {
      return async (...args: any[]) => {
        if (!isSubscriptionActive()) {
          toast({
            title: 'Acesso Limitado',
            description: 'Sua assinatura expirou. Faça um upgrade para realizar alterações.',
            variant: 'destructive',
          });
          return null;
        }
        return fn(...args);
      };
    },
    [isSubscriptionActive],
  );

  const value = React.useMemo(
    () => ({
      isAuthenticated,
      authLoading,
      signOut,
      userProfile,
      userRole,
      updateProfile,
      language,
      setLanguage,
      t,
      clients,
      currentClient,
      setCurrentClient,
      addClient,
      loadingClients,
      currentAddress,
      loadAddress,
      saveAddress,
      userSettings,
      updateUserSettings,
      businessSegment,
      updateBusinessSegment,
      ...sub,
      ...tx,
      addTransaction: withSubscriptionCheck(tx.addTransaction),
      updateTransaction: withSubscriptionCheck(tx.updateTransaction),
      deleteTransaction: withSubscriptionCheck(tx.deleteTransaction),
      addCategory: withSubscriptionCheck(tx.addCategory),
      updateCategory: withSubscriptionCheck(tx.updateCategory),
      deleteCategory: withSubscriptionCheck(tx.deleteCategory),
      addCollaborator: (name: string) => {
        if (!isSubscriptionActive()) {
          toast({ title: 'Acesso Limitado', variant: 'destructive' });
          return null as any;
        }
        return tx.addCollaborator(
          currentClient?.id || '',
          name,
          currentPlan?.features.max_collaborators,
        );
      },
      updateCollaborator: withSubscriptionCheck(tx.updateCollaborator),
      deleteCollaborator: withSubscriptionCheck(tx.deleteCollaborator),
      addCustomPaymentMethod: (
        name: string,
        parentType: 'cash' | 'card' | 'pix' | 'boleto' | 'other',
      ) => {
        if (!isSubscriptionActive()) {
          toast({ title: 'Acesso Limitado', variant: 'destructive' });
          return null as any;
        }
        return tx.addCustomPaymentMethod(currentClient?.id || '', name, parentType);
      },
      deleteCustomPaymentMethod: withSubscriptionCheck(tx.deleteCustomPaymentMethod),

      getCategoriesByType: (type: TransactionType) => tx.categories.filter(c => c.type === type),
      getCategoryById: (id: string) => tx.categories.find(c => c.id === id),
      getCollaboratorById: (id: string) => tx.collaborators.find(c => c.id === id),
      getCustomerById: (id: string) => tx.customers.find(c => c.id === id),
      getSupplierById: (id: string) => tx.suppliers.find(s => s.id === id),
      getOrderById: (id: string) => tx.orders.find(o => o.id === id),

      notifications,
      unreadNotificationsCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotification,
      refreshNotifications,

      formatCurrency,
    }),
    [
      isAuthenticated,
      authLoading,
      signOut,
      userProfile,
      userRole,
      updateProfile,
      language,
      setLanguage,
      t,
      clients,
      currentClient,
      setCurrentClient,
      addClient,
      loadingClients,
      currentAddress,
      loadAddress,
      saveAddress,
      userSettings,
      updateUserSettings,
      businessSegment,
      updateBusinessSegment,
      sub,
      tx,
      isSubscriptionActive,
      withSubscriptionCheck,
      currentPlan?.features.max_collaborators,
      notifications,
      unreadNotificationsCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotification,
      refreshNotifications,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};
