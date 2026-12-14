import {
  LayoutDashboard,
  Store,
  ShoppingBag,
  ShoppingCart,
  ClipboardList,
  CalendarDays,
  Package,
  Users,
  Truck,
  ArrowRightLeft,
  HandCoins,
  Wallet,
  BarChart3,
  Settings,
  ShieldCheck,
  Bell,
  LucideIcon,
} from 'lucide-react';
import { BusinessSegment } from '@/types/finance';

export type AppView =
  | 'dashboard'
  | 'transactions'
  | 'receivables'
  | 'payables'
  | 'orders'
  | 'service_orders'
  | 'store_pos'
  | 'online_store'
  | 'customers'
  | 'suppliers'
  | 'schedule'
  | 'inventory'
  | 'reports'
  | 'settings'
  | 'admin'
  | 'notifications';

export interface NavItemConfig {
  id: AppView;
  label: string;
  description?: string;
  icon: LucideIcon;
  badgeText?: string;
  badgeVariant?: 'emerald' | 'rose' | 'default';
  accentColor?: string;
  tourId?: string;
  showPendingOrdersBadge?: boolean;
}

export interface NavPillarConfig {
  id: string;
  label: string;
  items: NavItemConfig[];
}

export interface SegmentUiMeta {
  segment: BusinessSegment;
  shortLabel: string;
  badgeClass: string;
  mobileShortcuts: AppView[];
}

export const SEGMENT_META: Record<BusinessSegment, SegmentUiMeta> = {
  retail: {
    segment: 'retail',
    shortLabel: 'Varejo & Moda',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
    mobileShortcuts: ['dashboard', 'online_store', 'store_pos', 'inventory'],
  },
  food: {
    segment: 'food',
    shortLabel: 'Delivery & Food',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
    mobileShortcuts: ['dashboard', 'online_store', 'store_pos', 'transactions'],
  },
  repair: {
    segment: 'repair',
    shortLabel: 'Oficina & OS',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    mobileShortcuts: ['dashboard', 'service_orders', 'inventory', 'transactions'],
  },
  services: {
    segment: 'services',
    shortLabel: 'Serviços & Agenda',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800',
    mobileShortcuts: ['dashboard', 'schedule', 'customers', 'transactions'],
  },
  b2b: {
    segment: 'b2b',
    shortLabel: 'B2B & Atacado',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
    mobileShortcuts: ['dashboard', 'orders', 'receivables', 'transactions'],
  },
  full: {
    segment: 'full',
    shortLabel: 'Modo Completo',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    mobileShortcuts: ['dashboard', 'online_store', 'store_pos', 'transactions'],
  },
};

/**
 * Returns the 5 business-pillar navigation groups adapted to the active tenant's businessSegment.
 */
export function getNavigationPillars(
  segment: BusinessSegment = 'full',
  options: { isAdmin?: boolean } = {},
): NavPillarConfig[] {
  const isRetail = segment === 'retail';
  const isFood = segment === 'food';
  const isRepair = segment === 'repair';
  const isServices = segment === 'services';
  const isB2B = segment === 'b2b';
  const isFull = segment === 'full';

  const showStorePos = isFull || isRetail || isFood || isRepair;
  const showOnlineStore = isFull || isRetail || isFood || isServices;
  const showOrders = isFull || isRetail || isFood || isB2B;
  const showServiceOrders = isFull || isRepair;
  const showSchedule = isFull || isServices;

  // 1. Início
  const overviewPillar: NavPillarConfig = {
    id: 'overview',
    label: 'Início',
    items: [
      {
        id: 'dashboard',
        label: 'Visão Geral',
        description: 'Painel executivo e atalhos do dia',
        icon: LayoutDashboard,
        tourId: 'nav-dashboard',
      },
    ],
  };

  // 2. Vendas & Canais (ordered by primary channel for each segment!)
  const salesItems: NavItemConfig[] = [];

  if (showOnlineStore && (isRetail || isFood)) {
    salesItems.push({
      id: 'online_store',
      label: isFood ? 'Pedidos Delivery & App' : 'Loja Online & App',
      description: 'Vitrine, banners, pedidos ao vivo e app',
      icon: ShoppingBag,
      accentColor: 'text-rose-600',
      badgeText: 'E-com',
      badgeVariant: 'rose',
      showPendingOrdersBadge: true,
    });
  }

  if (showStorePos) {
    salesItems.push({
      id: 'store_pos',
      label: isFood ? 'PDV & Comandas' : 'PDV / Frente de Caixa',
      description: 'Venda rápida no balcão',
      icon: Store,
      accentColor: 'text-emerald-600',
      badgeText: 'PDV',
      badgeVariant: 'emerald',
    });
  }

  if (showOnlineStore && !(isRetail || isFood)) {
    salesItems.push({
      id: 'online_store',
      label: 'Loja Online & App',
      description: 'Vitrine digital, pedidos e app',
      icon: ShoppingBag,
      accentColor: 'text-rose-600',
      showPendingOrdersBadge: true,
    });
  }

  if (showServiceOrders) {
    salesItems.push({
      id: 'service_orders',
      label: isRepair ? 'Ordens de Serviço (OS)' : 'Ordens de Serviço',
      description: isRepair ? 'Placa, KM, peças e mão de obra' : 'Atendimentos técnicos',
      icon: ClipboardList,
      accentColor: 'text-amber-600',
    });
  }

  if (showSchedule) {
    salesItems.push({
      id: 'schedule',
      label: 'Agenda & Turnos',
      description: 'Horários e agendamentos',
      icon: CalendarDays,
      accentColor: 'text-violet-600',
    });
  }

  if (showOrders) {
    salesItems.push({
      id: 'orders',
      label: isB2B ? 'Propostas & Pedidos' : 'Pedidos de Venda',
      description: isB2B ? 'Orçamentos e vendas faturadas' : 'Histórico e orçamentos',
      icon: ShoppingCart,
    });
  }

  const salesPillar: NavPillarConfig = {
    id: 'sales',
    label: isRepair ? 'Oficina & Atendimento' : isServices ? 'Atendimento & Loja' : 'Vendas & Canais',
    items: salesItems,
  };

  // 3. Catálogo & Pessoas
  const catalogPillar: NavPillarConfig = {
    id: 'catalog',
    label: 'Catálogo & Pessoas',
    items: [
      {
        id: 'inventory',
        label: isRetail
          ? 'Produtos & Grade'
          : isFood
            ? 'Cardápio & Estoque'
            : isRepair
              ? 'Peças & Estoque'
              : 'Produtos & Estoque',
        description: 'Estoque sincronizado com PDV e Loja Online',
        icon: Package,
      },
      {
        id: 'customers',
        label: isRepair ? 'Clientes & Garagem' : isRetail ? 'Clientes & Crediário' : 'Clientes (CRM)',
        description: 'Perfil 360°, histórico e limite',
        icon: Users,
      },
      {
        id: 'suppliers',
        label: 'Fornecedores',
        description: 'Compras e parceiros',
        icon: Truck,
      },
    ],
  };

  // 4. Financeiro
  const financePillar: NavPillarConfig = {
    id: 'finance',
    label: 'Financeiro',
    items: [
      {
        id: 'transactions',
        label: 'Fluxo de Caixa',
        description: 'Entradas, saídas e extrato',
        icon: ArrowRightLeft,
        tourId: 'nav-financeiro',
      },
      {
        id: 'receivables',
        label: 'Contas a Receber',
        description: 'Cobranças, fiado e baixas',
        icon: HandCoins,
      },
      {
        id: 'payables',
        label: 'Contas a Pagar',
        description: 'Fornecedores e despesas fixas',
        icon: Wallet,
      },
    ],
  };

  // 5. Gestão
  const managementItems: NavItemConfig[] = [
    {
      id: 'reports',
      label: 'Relatórios & DRE',
      description: 'DRE, comissões e indicadores',
      icon: BarChart3,
    },
    {
      id: 'notifications',
      label: 'Notificações',
      description: 'Alertas financeiros e vencimentos',
      icon: Bell,
    },
    {
      id: 'settings',
      label: 'Configurações',
      description: 'Empresa, perfil do negócio, equipe e plano',
      icon: Settings,
    },
  ];

  if (options.isAdmin) {
    managementItems.push({
      id: 'admin',
      label: 'Super Admin',
      description: 'Gestão global da plataforma',
      icon: ShieldCheck,
      accentColor: 'text-amber-600',
    });
  }

  const managementPillar: NavPillarConfig = {
    id: 'management',
    label: 'Gestão',
    items: managementItems,
  };

  return [overviewPillar, salesPillar, catalogPillar, financePillar, managementPillar].filter(
    p => p.items.length > 0,
  );
}

export function findNavBreadcrumb(
  view: AppView,
  segment: BusinessSegment = 'full',
  isAdmin = false,
): { pillarLabel: string; itemLabel: string } {
  const pillars = getNavigationPillars(segment, { isAdmin });
  for (const pillar of pillars) {
    const found = pillar.items.find(i => i.id === view);
    if (found) {
      return { pillarLabel: pillar.label, itemLabel: found.label };
    }
  }
  return { pillarLabel: 'Início', itemLabel: 'Visão Geral' };
}
