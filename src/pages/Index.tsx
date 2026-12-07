/* eslint-disable @typescript-eslint/no-explicit-any */
// Financial Management System - Main Page

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFinance } from '@/contexts/FinanceContext';
import { Header } from '@/components/layout/Header';
import { Navigation } from '@/components/layout/Navigation';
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
import { cn } from '@/lib/utils';

type View = 'dashboard' | 'transactions' | 'receivables' | 'payables' | 'orders' | 'service_orders' | 'store_pos' | 'online_store' | 'customers' | 'suppliers' | 'schedule' | 'inventory' | 'reports' | 'settings' | 'notifications';

const Index: React.FC = () => {
  const navigate = useNavigate();
  const { 
    isAuthenticated, 
    authLoading, 
    userProfile,
    clients, 
    loadingClients,
    currentSubscription, 
    loadingSubscription, 
    t 
  } = useFinance();
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [scheduleCustomerId, setScheduleCustomerId] = useState<string | undefined>(undefined);
  const [activeReportTab, setActiveReportTab] = useState<string>('dre');
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isTutorialsOpen, setIsTutorialsOpen] = useState(false);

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
        return <Settings />;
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

  return (
    <div className="h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden bg-background">
      <Header 
        onViewChange={setCurrentView} 
        onStartTour={() => setIsTourOpen(true)}
        onOpenTutorials={() => setIsTutorialsOpen(true)}
      />
      <Navigation 
        currentView={currentView} 
        onViewChange={setCurrentView} 
        currentReportTab={activeReportTab}
        onReportTabChange={setActiveReportTab}
      />
      <main className={cn(
        "flex-1 container px-3 sm:px-6",
        currentView === 'store_pos'
          ? "py-1.5 px-2 sm:px-6 pb-16 md:pb-2 overflow-hidden flex flex-col min-h-0 h-full max-w-full"
          : "py-4 sm:py-6 pb-24 md:pb-20 overflow-y-auto"
      )}>
        {renderView()}
      </main>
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
    </div>
  );
};

export default Index;
