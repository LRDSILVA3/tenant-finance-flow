/* eslint-disable @typescript-eslint/no-explicit-any */
// Financial Management System - Main Page

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFinance } from '@/contexts/FinanceContext';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { AppView, findNavBreadcrumb } from '@/config/navigationConfig';
import {
  storeAdminApi,
  subscribeStoreChannel,
  playNewOrderChime,
} from '@/services/storeApi';
import { toast } from '@/hooks/use-toast';
import { BellRing, ChevronRight, Search, Lock, Sparkles } from 'lucide-react';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Settings } from '@/components/settings/Settings';
import { Transactions } from '@/components/transactions/Transactions';
import { Reports } from '@/components/reports/Reports';
import { Inventory } from '@/components/inventory/Inventory';
import { Customers } from '@/components/customers/Customers';
import { Schedule } from '@/components/schedule/Schedule';
import { Notifications } from '@/components/notifications/Notifications';
import { Receivables } from '@/components/receivables/Receivables';
import { Payables } from '@/components/payables/Payables';
import { Suppliers } from '@/components/suppliers/Suppliers';
import { Orders } from '@/components/orders/Orders';
import { ServiceOrders } from '@/components/service-orders/ServiceOrders';
import { StorePos } from '@/components/pos/StorePos';
import { StoreManager } from '@/components/store/StoreManager';
import { Loader2 } from 'lucide-react';
import { SystemTour } from '@/components/layout/SystemTour';
import { BusinessTutorialDialog } from '@/components/tutorials/BusinessTutorialDialog';
import { AnnouncementLoginModal } from '@/components/announcements/AnnouncementLoginModal';
import { announcementsApi, PlatformAnnouncement } from '@/services/announcementsApi';
import { cn } from '@/lib/utils';

type View = AppView;

const Index: React.FC = () => {
  const navigate = useNavigate();
  const { 
    isAuthenticated, 
    authLoading, 
    userProfile,
    clients, 
    currentClient,
    loadingClients,
    currentSubscription, 
    loadingSubscription, 
    businessSegment = 'full',
    t 
  } = useFinance();
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [scheduleCustomerId, setScheduleCustomerId] = useState<string | undefined>(undefined);
  const [activeReportTab, setActiveReportTab] = useState<string>('dre');
  const [settingsInitialTab, setSettingsInitialTab] = useState<string>('general');
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isTutorialsOpen, setIsTutorialsOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [pendingOnlineOrdersCount, setPendingOnlineOrdersCount] = useState(0);
  const [pendingAnnouncements, setPendingAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const { canAccessView, planName } = useFeatureAccess();
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tf_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('tf_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Fetch & watch pending online store orders globally across the ERP
  useEffect(() => {
    const clientId = currentClient?.id;
    if (!isAuthenticated || !clientId) {
      setPendingOnlineOrdersCount(0);
      return;
    }

    let active = true;
    const refreshPendingCount = async () => {
      try {
        const res = await storeAdminApi.listOnlineOrders(clientId);
        if (!active) return;
        const received = (res.orders || []).filter(
          o => (o.fulfillment_status || 'received') === 'received' && o.status !== 'cancelled',
        ).length;
        setPendingOnlineOrdersCount(received);
      } catch {
        // store may not be enabled yet
      }
    };

    refreshPendingCount();

    const unsubscribe = subscribeStoreChannel(
      `store_orders:${clientId}`,
      (event, payload) => {
        if (event === 'new_order') {
          playNewOrderChime();
          toast({
            title: `Novo Pedido Online #${payload.orderNumber || ''}!`,
            description: `${payload.customerName || 'Cliente'} acabou de comprar na sua vitrine.`,
          });
          refreshPendingCount();
        } else if (event === 'order_updated') {
          refreshPendingCount();
        }
      },
      true,
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isAuthenticated, currentClient?.id]);

  // Fetch pending platform announcements on login & listen for live admin broadcasts
  useEffect(() => {
    if (!isAuthenticated || authLoading) {
      setPendingAnnouncements([]);
      return;
    }

    let active = true;
    announcementsApi
      .listPending(businessSegment)
      .then((list) => {
        if (active && list.length > 0) {
          setPendingAnnouncements(list);
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeStoreChannel(
      'platform_announcements',
      (event, payload) => {
        if (event === 'announcement_published' && payload?.announcement) {
          const incoming = payload.announcement as PlatformAnnouncement;
          const targets = Array.isArray(incoming.targetSegments)
            ? incoming.targetSegments
            : ['all'];
          if (targets.includes('all') || targets.includes(businessSegment)) {
            setPendingAnnouncements((prev) =>
              prev.some((a) => a.id === incoming.id) ? prev : [incoming, ...prev],
            );
          }
        }
      },
      true,
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isAuthenticated, authLoading, businessSegment]);

  useEffect(() => {
    (window as any).__setView = (view: View, reportTab?: string) => {
      setCurrentView(view);
      if (reportTab) setActiveReportTab(reportTab);
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      navigate('/auth', { replace: true });
      return;
    }

    if (loadingClients) return;

    if (userProfile?.isAdmin) return;

    if (clients.length === 0) {
      navigate('/onboarding', { replace: true });
      return;
    }

    if (loadingSubscription) return;

    if (!currentSubscription) {
      navigate('/onboarding', { replace: true });
    }
  }, [isAuthenticated, authLoading, loadingClients, userProfile, clients, currentSubscription, loadingSubscription, navigate]);

  useEffect(() => {
    if (!authLoading && !loadingClients && isAuthenticated && clients.length > 0) {
      const hasSeenTour = localStorage.getItem('has_seen_tour');
      if (!hasSeenTour) {
        setIsTourOpen(true);
        localStorage.setItem('has_seen_tour', 'true');
      }
    }
  }, [isAuthenticated, authLoading, loadingClients, clients]);

  if (authLoading || (isAuthenticated && loadingClients)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-muted-foreground">{t?.common?.loading || 'Carregando...'}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const renderView = () => {
    if (clients.length === 0) return null;

    if (!canAccessView(currentView)) {
      return (
        <div className="max-w-lg mx-auto my-12">
          <Card className="border-primary/20 shadow-md text-center">
            <CardHeader className="space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Lock className="h-6 w-6" />
              </div>
              <CardTitle>Módulo disponível em planos superiores</CardTitle>
              <CardDescription>
                Seu plano atual (<strong>{planName}</strong>) não inclui este recurso. Faça upgrade para liberar Estoque, PDV, Ordens de Serviço ou Loja Online.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button variant="outline" onClick={() => setCurrentView('dashboard')}>
                Voltar ao Início
              </Button>
              <Button
                className="gap-2"
                onClick={() => {
                  setSettingsInitialTab('subscription');
                  setCurrentView('settings');
                }}
              >
                <Sparkles className="h-4 w-4" />
                Ver Planos e Fazer Upgrade
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    switch (currentView) {
      case 'dashboard':
        return (
          <Dashboard
            onNavigateToTransactions={() => setCurrentView('transactions')}
            onNavigateToSchedule={() => setCurrentView('schedule')}
            onNavigateToView={(view) => setCurrentView(view)}
          />
        );
      case 'inventory':
        return <Inventory />;
      case 'orders':
        return <Orders onNavigateToStorePos={() => setCurrentView('store_pos')} />;
      case 'store_pos':
        return <StorePos onBackToOrders={() => setCurrentView('orders')} />;
      case 'online_store':
        return <StoreManager />;
      case 'service_orders':
        return <ServiceOrders />;
      case 'suppliers':
        return <Suppliers />;
      case 'reports':
        return <Reports activeTab={activeReportTab} onTabChange={setActiveReportTab} />;
      case 'settings':
        return <Settings initialTab={settingsInitialTab} />;
      case 'transactions':
        return <Transactions />;
      case 'receivables':
        return <Receivables />;
      case 'payables':
        return <Payables />;
      case 'customers':
        return (
          <Customers
            onNavigateToSchedule={(customerId) => {
              setScheduleCustomerId(customerId);
              setCurrentView('schedule');
            }}
          />
        );
      case 'schedule':
        return (
          <Schedule
            initialCustomerId={scheduleCustomerId}
          />
        );
      case 'notifications':
        return <Notifications />;
      default:
        return <Dashboard onNavigateToTransactions={() => setCurrentView('transactions')} />;
    }
  };

  const breadcrumb = findNavBreadcrumb(
    currentView,
    businessSegment,
    Boolean(userProfile?.isAdmin),
  );

  return (
    <div className="h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden bg-background">
      <Header 
        onViewChange={setCurrentView} 
        onStartTour={() => setIsTourOpen(true)}
        onOpenTutorials={() => setIsTutorialsOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          currentView={currentView}
          onViewChange={setCurrentView}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
          onOpenCommandPalette={() => setIsCommandOpen(true)}
          pendingOnlineOrdersCount={pendingOnlineOrdersCount}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-muted/20">
          {/* Context Breadcrumb & Live Online Order Alert Bar */}
          {currentView !== 'store_pos' && (
            <div className="h-10 shrink-0 border-b border-border/60 bg-background/80 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                <span className="truncate">{breadcrumb.pillarLabel}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                <span className="font-semibold text-foreground truncate">
                  {breadcrumb.itemLabel}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {pendingOnlineOrdersCount > 0 && currentView !== 'online_store' && (
                  <button
                    type="button"
                    onClick={() => setCurrentView('online_store')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors shadow-sm"
                  >
                    <BellRing className="h-3.5 w-3.5 animate-bounce" />
                    <span>
                      {pendingOnlineOrdersCount}{' '}
                      {pendingOnlineOrdersCount === 1
                        ? 'pedido online novo'
                        : 'pedidos online novos'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsCommandOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card text-xs text-muted-foreground"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Buscar</span>
                </button>
              </div>
            </div>
          )}

          <main
            className={cn(
              'flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6',
              currentView === 'store_pos'
                ? 'py-1.5 px-2 sm:px-4 pb-16 md:pb-2 overflow-hidden flex flex-col min-h-0 h-full max-w-full'
                : 'py-4 sm:py-6 pb-24 md:pb-12 overflow-y-auto',
            )}
          >
            {renderView()}
          </main>
        </div>
      </div>

      <MobileBottomNav
        currentView={currentView}
        onViewChange={setCurrentView}
        pendingOnlineOrdersCount={pendingOnlineOrdersCount}
      />

      <CommandPalette
        open={isCommandOpen}
        onOpenChange={setIsCommandOpen}
        onNavigate={setCurrentView}
      />

      <SystemTour 
        open={isTourOpen} 
        onClose={() => setIsTourOpen(false)}
        onOpenTutorials={() => setIsTutorialsOpen(true)}
      />
      <BusinessTutorialDialog
        open={isTutorialsOpen}
        onOpenChange={setIsTutorialsOpen}
        onNavigateToView={(view) => setCurrentView(view as View)}
      />

      <AnnouncementLoginModal
        announcements={pendingAnnouncements}
        onCloseAll={() => setPendingAnnouncements([])}
        onDismissOne={(id) =>
          setPendingAnnouncements((prev) => prev.filter((item) => item.id !== id))
        }
        onNavigateView={(view) => {
          const viewMap: Record<string, View> = {
            store: 'online_store',
            pos: 'store_pos',
          };
          setCurrentView((viewMap[view] || view) as View);
        }}
      />
    </div>
  );
};

export default Index;
