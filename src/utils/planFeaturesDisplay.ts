import { PlanFeatures } from '@/types/finance';

export interface PlanFeatureDisplayItem {
  text: string;
  included: boolean;
}

export function getPlanFeatureItems(plan: {
  name?: string;
  price: number;
  features?: Partial<PlanFeatures> | null;
}): PlanFeatureDisplayItem[] {
  const f = plan.features || {};

  const hasInventoryPos =
    typeof f.inventory_pos === 'boolean'
      ? f.inventory_pos
      : Boolean(f.commissions || plan.price >= 89);

  const hasServiceOrders =
    typeof f.service_orders_schedule === 'boolean'
      ? f.service_orders_schedule
      : Boolean(f.commissions || plan.price >= 89);

  const hasOnlineStore =
    typeof f.online_store === 'boolean'
      ? f.online_store
      : Boolean(f.whatsapp_ia || plan.price >= 149);

  const hasNfse =
    typeof f.nfse_integration === 'boolean'
      ? f.nfse_integration
      : Boolean(f.whatsapp_ia || plan.price >= 149);

  const hasWhatsappIa = Boolean(f.whatsapp_ia);
  const hasWhiteLabelApp = Boolean(f.white_label_app);
  const maxColabs = typeof f.max_collaborators === 'number' ? f.max_collaborators : 0;

  const colabText =
    maxColabs >= 999
      ? 'Colaboradores ilimitados'
      : maxColabs > 0
        ? `Até ${maxColabs} colaboradores`
        : '1 usuário (somente dono)';

  return [
    { text: 'Fluxo de Caixa, Lançamentos & Parcelamento', included: true },
    { text: 'Contas a Pagar/Receber, DRE & Relatórios PDF/CSV', included: true },
    { text: 'Formas de Pagamento Personalizadas', included: f.payment_methods !== false },
    { text: colabText, included: true },
    { text: 'Gestão de Comissões de Equipe', included: Boolean(f.commissions) },
    { text: 'Estoque, Pedidos & PDV Modo Loja', included: hasInventoryPos },
    { text: 'Agenda & Ordens de Serviço (OS)', included: hasServiceOrders },
    { text: 'Loja Online, Raio no Mapa & Frete Correios', included: hasOnlineStore },
    { text: 'Emissão Fiscal NFS-e (Asaas)', included: hasNfse },
    { text: 'Atendimento & Lançamentos WhatsApp (IA)', included: hasWhatsappIa },
    { text: 'App Próprio White-Label (Play/App Store)*', included: hasWhiteLabelApp },
  ];
}

export function isRecommendedPlan(name?: string): boolean {
  if (!name) return false;
  const n = name.toLowerCase();
  return n.includes('gestão & pdv') || n.includes('loja online') || n === 'avançado';
}

export const FALLBACK_PLANS = [
  {
    name: 'Financeiro Essencial',
    description:
      'Controle financeiro completo: lançamentos, parcelas, contas a pagar/receber, formas de pagamento, relatórios e DRE.',
    price: 49.9,
    features: {
      payment_methods: true,
      commissions: false,
      advanced_reports: true,
      whatsapp_ia: false,
      inventory_pos: false,
      service_orders_schedule: false,
      online_store: false,
      nfse_integration: false,
      white_label_app: false,
      max_collaborators: 2,
    },
    cta: 'Começar Agora',
    popular: false,
  },
  {
    name: 'Gestão & PDV',
    description:
      'Financeiro + Estoque completo, Pedidos, PDV Modo Loja (Comandas & Crediário), CRM 360°, Comissões, Agenda e Ordens de Serviço.',
    price: 99.9,
    features: {
      payment_methods: true,
      commissions: true,
      advanced_reports: true,
      whatsapp_ia: false,
      inventory_pos: true,
      service_orders_schedule: true,
      online_store: false,
      nfse_integration: false,
      white_label_app: false,
      max_collaborators: 5,
    },
    cta: 'Começar Teste Grátis',
    popular: true,
  },
  {
    name: 'Loja Online & Delivery',
    description:
      'Tudo do Gestão & PDV + Vitrine Online estilo iFood, Domínio Próprio, Mapa de Raio, Frete Correios/Melhor Envio, PIX automático e NFS-e.',
    price: 179.9,
    features: {
      payment_methods: true,
      commissions: true,
      advanced_reports: true,
      whatsapp_ia: false,
      inventory_pos: true,
      service_orders_schedule: true,
      online_store: true,
      nfse_integration: true,
      white_label_app: false,
      max_collaborators: 15,
    },
    cta: 'Começar Teste Grátis',
    popular: false,
  },
  {
    name: 'Pro IA & Automação',
    description:
      'Operação completa com WhatsApp IA 24h, automações, Loja Online omnichannel, colaboradores ilimitados e suporte prioritário.',
    price: 297.0,
    features: {
      payment_methods: true,
      commissions: true,
      advanced_reports: true,
      whatsapp_ia: true,
      inventory_pos: true,
      service_orders_schedule: true,
      online_store: true,
      nfse_integration: true,
      white_label_app: false,
      max_collaborators: 999,
    },
    cta: 'Começar Agora',
    popular: false,
  },
];
