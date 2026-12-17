/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Customer, Order, ServiceOrder, Appointment, Transaction, CustomerVehicle } from '@/types/finance';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useFinance } from '@/contexts/FinanceContext';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  User, Phone, Mail, FileText, ShoppingBag, Wrench, CalendarDays,
  CreditCard, Tag, Sparkles, Receipt, Download, TrendingUp, Clock,
  MapPin, ShieldAlert, ArrowUpRight, CheckCircle2, AlertCircle, Loader2,
  ExternalLink, MessageSquare, ChevronRight, Package, Percent, FileDown,
  Printer, XCircle, Trash2, AlertTriangle, Banknote, Car, Plus, Pencil
} from 'lucide-react';
import { PaymentSettlementDialog } from '@/components/transactions/PaymentSettlementDialog';
import { OrderReceiptDialog } from '@/components/orders/OrderReceiptDialog';
import { generateOrderPdf } from '@/components/orders/OrderPdf';
import {
  cancelOrderLinkedTransactions,
  formatPaymentMethodDisplay,
  inferOrderInstallments,
} from '@/utils/orderInstallments';
import { generateCustomerStatementPdf } from '@/components/customers/CustomerStatementPdf';
import { WhatsAppSendModal } from '@/components/whatsapp/WhatsAppSendModal';
import { VehicleDialog } from '@/components/vehicles/VehicleDialog';
import { formatVehiclePlate } from '@/utils/vehicleUtils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';

export interface CustomerProfileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
  onEditCustomer?: (customer: Customer) => void;
  onNavigateToSchedule?: (customerId: string) => void;
}

interface TopProductStat {
  id: string;
  name: string;
  quantity: number;
  totalAmount: number;
  lastBoughtAt: string;
}

export const CustomerProfileDrawer: React.FC<CustomerProfileDrawerProps> = ({
  open,
  onOpenChange,
  customer,
  onEditCustomer,
  onNavigateToSchedule,
}) => {
  const { currentClient, addTransaction, loadTransactions, loadOrders } = useFinance();
  const [activeTab, setActiveTab] = useState<'history' | 'top_items' | 'preferences' | 'vehicles'>('history');
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [vehicles, setVehicles] = useState<CustomerVehicle[]>([]);
  const [pendingDebt, setPendingDebt] = useState<number>(0);
  const [isVehicleDialogOpen, setIsVehicleDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CustomerVehicle | null>(null);

  // Ref para rastrear o ID do cliente atualmente ativo e descartar respostas assíncronas obsoletas
  const activeCustomerIdRef = useRef<string | null>(null);

  // Modal de Comprovante de Pedido (Reuso do Componente Oficial)
  const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<Order | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Modal de Baixa e Quitação Financeira (Reuso do Componente Oficial)
  const [settlementTransaction, setSettlementTransaction] = useState<Transaction | null>(null);
  const [isSettlementOpen, setIsSettlementOpen] = useState(false);

  const loadCustomerData = useCallback(async (targetCustomerId: string, targetCustomerName?: string) => {
    setLoading(true);

    try {
      // 1. Carregar Pedidos do Cliente
      let ordersQuery = supabase
        .from('orders')
        .select('*');

      if (targetCustomerName && targetCustomerName.trim().length > 2) {
        ordersQuery = ordersQuery.or(`customer_id.eq.${targetCustomerId},notes.ilike.%${targetCustomerName.trim()}%`);
      } else {
        ordersQuery = ordersQuery.eq('customer_id', targetCustomerId);
      }

      const { data: ordersData } = await ordersQuery.order('created_at', { ascending: false });

      // Se o cliente mudou durante a requisição, aborta para não vazar dados
      if (activeCustomerIdRef.current !== targetCustomerId) return;

      const orderList = ordersData || [];
      const orderIds = orderList.map((o: any) => o.id);
      const itemsByOrder: Record<string, OrderItem[]> = {};

      if (orderIds.length > 0) {
        const { data: itemsData } = await supabase
          .from('order_items')
          .select(`
            *,
            product:products(name, sku)
          `)
          .in('order_id', orderIds);

        (itemsData || []).forEach((item: any) => {
          if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
          itemsByOrder[item.order_id].push({
            id: item.id,
            orderId: item.order_id,
            productId: item.product_id,
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unit_price) || 0,
            costPrice: Number(item.cost_price) || 0,
            discountAmount: Number(item.discount_amount) || 0,
            totalPrice: Number(item.total_price) || 0,
            productName: item.product?.name || 'Produto',
            productSku: item.product?.sku,
            createdAt: new Date(item.created_at),
          });
        });
      }

      const mappedOrders: Order[] = orderList.map((o: any) => ({
        id: o.id,
        clientId: o.client_id,
        orderNumber: o.order_number,
        customerId: o.customer_id,
        collaboratorId: o.collaborator_id,
        status: o.status,
        subtotalAmount: Number(o.subtotal_amount) || 0,
        discountAmount: Number(o.discount_amount) || 0,
        totalAmount: Number(o.total_amount) || 0,
        paymentMethod: o.payment_method,
        paymentStatus: o.payment_status,
        dueDate: o.due_date ? new Date(o.due_date) : undefined,
        notes: o.notes,
        transactionId: o.transaction_id,
        createdAt: new Date(o.created_at),
        updatedAt: new Date(o.updated_at),
        items: itemsByOrder[o.id] || [],
      }));

      if (activeCustomerIdRef.current === targetCustomerId) {
        setOrders(mappedOrders);
      }

      // 2. Carregar Ordens de Serviço
      let soQuery = supabase
        .from('service_orders')
        .select('*');

      if (targetCustomerName && targetCustomerName.trim().length > 2) {
        soQuery = soQuery.or(`customer_id.eq.${targetCustomerId},notes.ilike.%${targetCustomerName.trim()}%,title.ilike.%${targetCustomerName.trim()}%`);
      } else {
        soQuery = soQuery.eq('customer_id', targetCustomerId);
      }

      const { data: soData } = await soQuery.order('created_at', { ascending: false });

      if (activeCustomerIdRef.current !== targetCustomerId) return;

      const soList = soData || [];
      const osIds = soList.map((s: any) => s.id);
      const productsByOS: Record<string, any[]> = {};
      const servicesByOS: Record<string, any[]> = {};

      if (osIds.length > 0) {
        const [pRes, sRes] = await Promise.all([
          supabase
            .from('service_order_products')
            .select(`
              *,
              product:products(name, sku)
            `)
            .in('service_order_id', osIds),
          supabase
            .from('service_order_services')
            .select('*')
            .in('service_order_id', osIds),
        ]);

        (pRes.data || []).forEach((p: any) => {
          if (!productsByOS[p.service_order_id]) productsByOS[p.service_order_id] = [];
          productsByOS[p.service_order_id].push({
            id: p.id,
            serviceOrderId: p.service_order_id,
            productId: p.product_id,
            productName: p.product?.name || 'Peça / Material',
            productSku: p.product?.sku,
            quantity: Number(p.quantity) || 1,
            unitPrice: Number(p.unit_price) || 0,
            costPrice: Number(p.cost_price) || 0,
            discountAmount: Number(p.discount_amount) || 0,
            totalPrice: Number(p.total_price) || 0,
            createdAt: new Date(p.created_at),
          });
        });

        (sRes.data || []).forEach((srv: any) => {
          if (!servicesByOS[srv.service_order_id]) servicesByOS[srv.service_order_id] = [];
          servicesByOS[srv.service_order_id].push({
            id: srv.id,
            serviceOrderId: srv.service_order_id,
            serviceTypeId: srv.service_type_id,
            collaboratorId: srv.collaborator_id,
            name: srv.name || 'Serviço',
            quantity: Number(srv.quantity) || 1,
            unitPrice: Number(srv.unit_price) || 0,
            discountAmount: Number(srv.discount_amount) || 0,
            totalPrice: Number(srv.total_price) || 0,
            createdAt: new Date(srv.created_at),
          });
        });
      }

      const mappedSO: ServiceOrder[] = soList.map((s: any) => ({
        id: s.id,
        clientId: s.client_id,
        osNumber: s.os_number,
        customerId: s.customer_id,
        collaboratorId: s.collaborator_id,
        status: s.status,
        title: s.title,
        equipmentInfo: s.equipment_info,
        reportedDefect: s.reported_defect,
        technicalDiagnosis: s.technical_diagnosis,
        scheduledAt: s.scheduled_at ? new Date(s.scheduled_at) : undefined,
        completedAt: s.completed_at ? new Date(s.completed_at) : undefined,
        warrantyTerms: s.warranty_terms,
        vehicleId: s.vehicle_id,
        vehiclePlate: s.vehicle_plate,
        vehicleModel: s.vehicle_model,
        vehicleYear: s.vehicle_year,
        vehicleKm: s.vehicle_km ? Number(s.vehicle_km) : undefined,
        servicesTotal: Number(s.services_total) || 0,
        productsTotal: Number(s.products_total) || 0,
        discountAmount: Number(s.discount_amount) || 0,
        totalAmount: Number(s.total_amount) || 0,
        paymentMethod: s.payment_method,
        paymentStatus: s.payment_status,
        transactionId: s.transaction_id,
        notes: s.notes,
        createdAt: new Date(s.created_at),
        updatedAt: new Date(s.updated_at),
        services: servicesByOS[s.id] || [],
        products: productsByOS[s.id] || [],
      }));

      if (activeCustomerIdRef.current === targetCustomerId) {
        setServiceOrders(mappedSO);
      }

      // 3. Carregar Agendamentos
      const { data: appData } = await supabase
        .from('appointments')
        .select('*')
        .eq('customer_id', targetCustomerId)
        .order('scheduled_at', { ascending: false });

      if (activeCustomerIdRef.current !== targetCustomerId) return;

      if (appData) {
        if (activeCustomerIdRef.current === targetCustomerId) {
          setAppointments(
            appData.map((a: any) => ({
              id: a.id,
              clientId: a.client_id,
              customerId: a.customer_id,
              serviceTypeId: a.service_type_id,
              collaboratorId: a.collaborator_id,
              title: a.title,
              scheduledAt: new Date(a.scheduled_at),
              durationMinutes: Number(a.duration_minutes) || 30,
              price: Number(a.price) || 0,
              status: a.status,
              notes: a.notes,
              transactionId: a.transaction_id,
              createdAt: new Date(a.created_at),
              updatedAt: new Date(a.updated_at),
            }))
          );
        }
      }

      // 4. Carregar Veículos do Cliente (Módulo Oficina / Garagem)
      try {
        const vehicleQuery = supabase.from('customer_vehicles');
        if (vehicleQuery && typeof vehicleQuery.select === 'function') {
          const { data: vData } = await vehicleQuery
            .select('*')
            .eq('customer_id', targetCustomerId)
            .order('created_at', { ascending: false });

          if (activeCustomerIdRef.current === targetCustomerId && vData) {
            setVehicles(
              vData.map((v: any) => ({
                id: v.id,
                clientId: v.client_id,
                customerId: v.customer_id,
                plate: v.plate,
                brand: v.brand,
                model: v.model,
                modelYear: v.model_year,
                color: v.color,
                fuelType: v.fuel_type,
                chassis: v.chassis,
                renavam: v.renavam,
                notes: v.notes,
                createdAt: new Date(v.created_at),
                updatedAt: new Date(v.updated_at),
              }))
            );
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar veículos do cliente:', err);
      }

      // 5. Carregar Lançamentos Financeiros (todas as receitas e pagamentos do cliente)
      let transQuery = supabase
        .from('transactions')
        .select('*');

      if (targetCustomerName && targetCustomerName.trim().length > 2) {
        transQuery = transQuery.or(`customer_id.eq.${targetCustomerId},description.ilike.%${targetCustomerName.trim()}%,notes.ilike.%${targetCustomerName.trim()}%`);
      } else {
        transQuery = transQuery.eq('customer_id', targetCustomerId);
      }

      const { data: transData } = await transQuery.order('date', { ascending: false });

      if (activeCustomerIdRef.current !== targetCustomerId) return;

      if (transData) {
        const mappedTrans: Transaction[] = transData
          .filter((t: any) => t.type !== 'expense')
          .map((t: any) => ({
            id: t.id,
            clientId: t.client_id,
            description: t.description,
            amount: Number(t.amount) || 0,
            date: new Date(t.date),
            dueDate: t.due_date ? new Date(t.due_date) : undefined,
            status: t.status,
            type: t.type || 'income',
            paymentMethod: t.payment_method,
            category: t.category,
            subCategory: t.sub_category,
            customerId: t.customer_id,
            supplierId: t.supplier_id,
            orderId: t.order_id,
            serviceOrderId: t.service_order_id,
            notes: t.notes,
            createdAt: new Date(t.created_at),
            updatedAt: new Date(t.updated_at),
          }));

        // Se houver transações com order_id ainda não carregadas em mappedOrders
        const loadedOrderIds = new Set(orderIds);
        const missingOrderIds = mappedTrans
          .map((t) => t.orderId)
          .filter((oid): oid is string => Boolean(oid && !loadedOrderIds.has(oid)));

        if (missingOrderIds.length > 0) {
          const { data: extraOrders } = await supabase
            .from('orders')
            .select('*')
            .in('id', missingOrderIds);

          if (extraOrders && extraOrders.length > 0) {
            const { data: extraItems } = await supabase
              .from('order_items')
              .select('*, product:products(name, sku)')
              .in('order_id', missingOrderIds);

            (extraItems || []).forEach((item: any) => {
              if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
              itemsByOrder[item.order_id].push({
                id: item.id,
                orderId: item.order_id,
                productId: item.product_id,
                quantity: Number(item.quantity) || 1,
                unitPrice: Number(item.unit_price) || 0,
                costPrice: Number(item.cost_price) || 0,
                discountAmount: Number(item.discount_amount) || 0,
                totalPrice: Number(item.total_price) || 0,
                productName: item.product?.name || 'Produto',
                productSku: item.product?.sku,
                createdAt: new Date(item.created_at),
              });
            });

            const mappedExtraOrders: Order[] = extraOrders.map((o: any) => ({
              id: o.id,
              clientId: o.client_id,
              orderNumber: o.order_number,
              customerId: o.customer_id,
              collaboratorId: o.collaborator_id,
              status: o.status,
              subtotalAmount: Number(o.subtotal_amount) || 0,
              discountAmount: Number(o.discount_amount) || 0,
              totalAmount: Number(o.total_amount) || 0,
              paymentMethod: o.payment_method,
              paymentStatus: o.payment_status,
              dueDate: o.due_date ? new Date(o.due_date) : undefined,
              notes: o.notes,
              transactionId: o.transaction_id,
              createdAt: new Date(o.created_at),
              updatedAt: new Date(o.updated_at),
              items: itemsByOrder[o.id] || [],
            }));

            if (activeCustomerIdRef.current === targetCustomerId) {
              setOrders((prev) => [...prev, ...mappedExtraOrders]);
            }
          }
        }

        if (activeCustomerIdRef.current === targetCustomerId) {
          setTransactions(mappedTrans);
          const transDebt = mappedTrans
            .filter((t) => t.status === 'pending')
            .reduce((acc, t) => acc + t.amount, 0);

          // Considera pedidos pendentes que não possuem lançamento correspondente em mappedTrans
          const ordersPendingDebt = orderList
            .filter((o: any) => o.status !== 'cancelled' && o.payment_status === 'pending' && (!o.transaction_id || !mappedTrans.some(t => t.id === o.transaction_id)))
            .reduce((acc: number, o: any) => acc + (Number(o.total_amount) || 0), 0);

          setPendingDebt(transDebt + ordersPendingDebt);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar histórico do cliente:', err);
    } finally {
      if (activeCustomerIdRef.current === targetCustomerId) {
        setLoading(false);
      }
    }
  }, []);

  const handleVehicleSuccess = (saved: CustomerVehicle) => {
    setVehicles((prev) => {
      const exists = prev.some((v) => v.id === saved.id);
      if (exists) {
        return prev.map((v) => (v.id === saved.id ? saved : v));
      }
      return [saved, ...prev];
    });
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    try {
      const { error } = await supabase
        .from('customer_vehicles')
        .delete()
        .eq('id', vehicleId);

      if (error) throw error;

      setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
      toast({
        title: 'Veículo removido',
        description: 'O veículo foi desvinculado da garagem do cliente.',
      });
    } catch (err: any) {
      console.error('Erro ao remover veículo:', err);
      toast({
        title: 'Erro ao remover veículo',
        description: err.message || 'Não foi possível remover o veículo.',
        variant: 'destructive',
      });
    }
  };

  // Limpa o estado imediatamente e busca os novos dados ao abrir ou alternar cliente
  useEffect(() => {
    activeCustomerIdRef.current = customer?.id || null;
    setSelectedOrderForReceipt(null);
    setIsReceiptOpen(false);

    if (open && customer?.id) {
      setOrders([]);
      setServiceOrders([]);
      setAppointments([]);
      setTransactions([]);
      setVehicles([]);
      setPendingDebt(0);
      setActiveTab('history');
      loadCustomerData(customer.id, customer.name);
    } else {
      setOrders([]);
      setServiceOrders([]);
      setAppointments([]);
      setTransactions([]);
      setVehicles([]);
      setPendingDebt(0);
      setLoading(false);
    }
  }, [open, customer?.id, customer?.name, loadCustomerData]);

  const isRepairSegment = currentClient?.businessSegment === 'repair' || vehicles.length > 0;

  // ─── Métricas RFM & Comerciais ──────────────────────────────────────────────
  const metrics = useMemo(() => {
    const totalOrdersAmount = orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'draft')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const totalSOAmount = serviceOrders
      .filter((s) => s.status !== 'cancelled' && s.status !== 'draft')
      .reduce((sum, s) => sum + s.totalAmount, 0);

    const standaloneTransactions = transactions.filter(
      (t) => (!t.orderId || !orders.some((o) => o.id === t.orderId)) &&
             (!t.serviceOrderId || !serviceOrders.some((s) => s.id === t.serviceOrderId)) &&
             t.type !== 'expense'
    );
    const totalTransactionsAmount = standaloneTransactions
      .filter((t) => t.status === 'completed' || t.status === 'paid')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const totalSpentLTV = totalOrdersAmount + totalSOAmount + totalTransactionsAmount;
    const totalTransactionsCount =
      orders.filter((o) => o.status !== 'cancelled' && o.status !== 'draft').length +
      serviceOrders.filter((s) => s.status !== 'cancelled' && s.status !== 'draft').length +
      standaloneTransactions.length;
    const avgTicket = totalTransactionsCount > 0 ? totalSpentLTV / totalTransactionsCount : 0;

    // Última compra (data mais recente entre pedidos, OS e lançamentos)
    const orderDates = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'draft').map((o) => o.createdAt.getTime());
    const soDates = serviceOrders.filter((s) => s.status !== 'cancelled' && s.status !== 'draft').map((s) => s.createdAt.getTime());
    const transDates = standaloneTransactions.map((t) => new Date(t.date).getTime());
    const allDates = [...orderDates, ...soDates, ...transDates];
    const lastPurchaseTimestamp = allDates.length > 0 ? Math.max(...allDates) : null;
    const lastPurchaseDate = lastPurchaseTimestamp ? new Date(lastPurchaseTimestamp) : null;

    let daysSinceLastPurchase: number | null = null;
    if (lastPurchaseDate) {
      const diffTime = Math.abs(Date.now() - lastPurchaseDate.getTime());
      daysSinceLastPurchase = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    }

    return {
      totalSpentLTV,
      totalTransactionsCount,
      avgTicket,
      lastPurchaseDate,
      daysSinceLastPurchase,
    };
  }, [orders, serviceOrders, transactions]);

  // ─── Top Produtos & Serviços Consumidos pelo Cliente ─────────────────────────
  const topProducts = useMemo(() => {
    const map = new Map<string, TopProductStat>();

    // 1. Itens de Pedidos de Venda / PDV
    orders.forEach((o) => {
      if (o.status === 'cancelled' || o.status === 'draft') return;
      (o.items || []).forEach((item) => {
        const key = item.productId || item.productName || item.id;
        const name = item.productName || 'Produto';
        const existing = map.get(key);
        if (existing) {
          existing.quantity += item.quantity;
          existing.totalAmount += item.totalPrice;
          if (new Date(o.createdAt) > new Date(existing.lastBoughtAt)) {
            existing.lastBoughtAt = o.createdAt.toISOString();
          }
        } else {
          map.set(key, {
            id: key,
            name,
            quantity: item.quantity,
            totalAmount: item.totalPrice,
            lastBoughtAt: o.createdAt.toISOString(),
          });
        }
      });
    });

    // 2. Peças & Produtos aplicados em Ordens de Serviço
    serviceOrders.forEach((s) => {
      if (s.status === 'cancelled' || s.status === 'draft') return;
      (s.products || []).forEach((item) => {
        const key = item.productId || item.productName || item.id;
        const name = item.productName || 'Peça / Material';
        const existing = map.get(key);
        if (existing) {
          existing.quantity += item.quantity;
          existing.totalAmount += item.totalPrice;
          if (new Date(s.createdAt) > new Date(existing.lastBoughtAt)) {
            existing.lastBoughtAt = s.createdAt.toISOString();
          }
        } else {
          map.set(key, {
            id: key,
            name,
            quantity: item.quantity,
            totalAmount: item.totalPrice,
            lastBoughtAt: s.createdAt.toISOString(),
          });
        }
      });

      // Serviços executados na OS
      (s.services || []).forEach((srv) => {
        const key = srv.serviceTypeId || srv.name || srv.id;
        const name = srv.name || 'Serviço';
        const existing = map.get(key);
        if (existing) {
          existing.quantity += srv.quantity;
          existing.totalAmount += srv.totalPrice;
          if (new Date(s.createdAt) > new Date(existing.lastBoughtAt)) {
            existing.lastBoughtAt = s.createdAt.toISOString();
          }
        } else {
          map.set(key, {
            id: key,
            name,
            quantity: srv.quantity,
            totalAmount: srv.totalPrice,
            lastBoughtAt: s.createdAt.toISOString(),
          });
        }
      });
    });

    // 3. Agendamentos de serviços
    appointments.forEach((a) => {
      if (a.status === 'cancelled') return;
      const key = a.serviceTypeId || a.title || a.id;
      const name = a.title || 'Serviço Agendado';
      const existing = map.get(key);
      if (existing) {
        existing.quantity += 1;
        existing.totalAmount += a.price || 0;
        if (new Date(a.scheduledAt) > new Date(existing.lastBoughtAt)) {
          existing.lastBoughtAt = a.scheduledAt.toISOString();
        }
      } else {
        map.set(key, {
          id: key,
          name,
          quantity: 1,
          totalAmount: a.price || 0,
          lastBoughtAt: a.scheduledAt.toISOString(),
        });
      }
    });

    // 4. Produtos e Itens extraídos de Vendas de Estoque / Lançamentos Financeiros
    transactions.forEach((t) => {
      if (t.type === 'expense') return;
      const fullText = `${t.notes || ''} ${t.description || ''}`;
      if (!fullText.trim()) return;

      // Procura especificamente por "Itens vendidos: ..."
      const matchItens = fullText.match(/Itens vendidos:\s*(.+)/i);
      let itemsString = matchItens ? matchItens[1] : '';

      // Se encontrou "Itens vendidos:", limpa sufixos de baixa / logs adicionados
      if (itemsString) {
        itemsString = itemsString.split(/Lançamento original|Baixa realizada|em \d{2}\/\d{2}/i)[0].trim();
      } else if (/\b\d+\s*x\s+/i.test(fullText)) {
        itemsString = fullText;
      }

      if (itemsString) {
        // Divide itens separados por vírgula ou ponto e vírgula
        const parts = itemsString.split(/,\s*(?=\d+\s*x\s+)|[,;]/i);
        parts.forEach((part) => {
          const itemMatch = part.trim().match(/(\d+(?:[.,]\d+)?)\s*x\s+([^,;]+)/i);
          if (itemMatch) {
            const qty = parseFloat(itemMatch[1].replace(',', '.')) || 1;
            let prodName = itemMatch[2]
              .split(/Lançamento original|Baixa realizada|em \d{2}\/\d{2}/i)[0]
              .trim();
            prodName = prodName.replace(/[.,;]+$/, '').trim();
            if (prodName && prodName.length > 1) {
              const key = prodName.toUpperCase();
              const existing = map.get(key);
              if (existing) {
                existing.quantity += qty;
                existing.totalAmount += (Number(t.amount) || 0) / Math.max(1, parts.length);
                if (new Date(t.date) > new Date(existing.lastBoughtAt)) {
                  existing.lastBoughtAt = new Date(t.date).toISOString();
                }
              } else {
                map.set(key, {
                  id: key,
                  name: prodName,
                  quantity: qty,
                  totalAmount: (Number(t.amount) || 0) / Math.max(1, parts.length),
                  lastBoughtAt: new Date(t.date).toISOString(),
                });
              }
            }
          }
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.quantity - a.quantity);
  }, [orders, serviceOrders, appointments, transactions]);

  // ─── Timeline Unificada de Eventos Comerciais ──────────────────────────────
  const unifiedTimeline = useMemo(() => {
    const list: Array<{
      id: string;
      type: 'order' | 'service_order' | 'appointment' | 'transaction';
      date: Date;
      data: any;
    }> = [];

    // 1. Pedidos de Venda
    orders.forEach((o) => {
      list.push({ id: o.id, type: 'order', date: o.createdAt, data: o });
    });

    // 2. Ordens de Serviço
    serviceOrders.forEach((s) => {
      list.push({ id: s.id, type: 'service_order', date: s.createdAt, data: s });
    });

    // 3. Agendamentos
    appointments.forEach((a) => {
      list.push({ id: a.id, type: 'appointment', date: a.scheduledAt, data: a });
    });

    // 4. Lançamentos Financeiros de Venda / Receita do Cliente (sem duplicar Pedido/OS já presentes)
    transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        const isDuplicatedByOrder = t.orderId && orders.some((o) => o.id === t.orderId);
        const isDuplicatedBySO = t.serviceOrderId && serviceOrders.some((s) => s.id === t.serviceOrderId);
        if (!isDuplicatedByOrder && !isDuplicatedBySO) {
          list.push({ id: t.id, type: 'transaction', date: new Date(t.date), data: t });
        }
      });

    return list.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [orders, serviceOrders, appointments, transactions]);

  const [historyFilter, setHistoryFilter] = useState<'all' | 'paid' | 'pending'>('all');

  const isEventPaid = (event: { type: string; data: any }) => {
    if (event.type === 'order') {
      const o = event.data as Order;
      if (o.status === 'cancelled') return false;
      return o.paymentStatus === 'paid';
    }
    if (event.type === 'service_order') {
      const s = event.data as ServiceOrder;
      if (s.status === 'cancelled') return false;
      return s.paymentStatus === 'paid';
    }
    if (event.type === 'transaction') {
      const t = event.data as Transaction;
      return t.status === 'completed' || t.status === 'paid';
    }
    return true;
  };

  const isEventPending = (event: { type: string; data: any }) => {
    if (event.type === 'order') {
      const o = event.data as Order;
      return o.status !== 'cancelled' && o.paymentStatus === 'pending';
    }
    if (event.type === 'service_order') {
      const s = event.data as ServiceOrder;
      return s.status !== 'cancelled' && s.paymentStatus === 'pending';
    }
    if (event.type === 'transaction') {
      const t = event.data as Transaction;
      return t.status === 'pending';
    }
    return false;
  };

  const paidCount = useMemo(() => {
    return unifiedTimeline.filter((e) => e.type !== 'appointment' && isEventPaid(e)).length;
  }, [unifiedTimeline]);

  const pendingCount = useMemo(() => {
    return unifiedTimeline.filter((e) => e.type !== 'appointment' && isEventPending(e)).length;
  }, [unifiedTimeline]);

  const filteredTimeline = useMemo(() => {
    if (historyFilter === 'all') return unifiedTimeline;
    return unifiedTimeline.filter((event) => {
      if (event.type === 'appointment') return false;
      return historyFilter === 'paid' ? isEventPaid(event) : isEventPending(event);
    });
  }, [unifiedTimeline, historyFilter]);

  const handleDownloadPdf = (order: Order) => {
    try {
      generateOrderPdf(order, currentClient?.name);
      toast({ title: 'PDF gerado com sucesso!' });
    } catch (e: any) {
      toast({
        title: 'Erro ao gerar PDF',
        description: e.message || 'Não foi possível renderizar o PDF.',
        variant: 'destructive',
      });
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (!confirm(`Deseja realmente cancelar o Pedido #${order.orderNumber}? Os itens retornarão ao estoque automaticamente.`)) return;
    try {
      // 1. Estorna estoque caso estivesse concluído
      if (order.status === 'completed' && order.items && order.items.length > 0) {
        for (const item of order.items) {
          if (item.productId) {
            await supabase.from('stock_movements').insert({
              client_id: order.clientId || currentClient?.id,
              product_id: item.productId,
              type: 'in',
              quantity: item.quantity,
              cost_price: item.costPrice || 0,
              notes: `Estorno por Cancelamento do Pedido #${order.orderNumber} via Histórico 360`,
            });

            const { data: prod } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', item.productId)
              .single();

            if (prod) {
              const newStock = Number(prod.current_stock || 0) + item.quantity;
              await supabase.from('products').update({ current_stock: newStock }).eq('id', item.productId);
            }
          }
        }
      }

      // 2. Remove parcelas/lançamentos pendentes vinculados (preserva parcelas já recebidas)
      const { keptPaidCount } = await cancelOrderLinkedTransactions({
        orderId: order.id,
        legacyTransactionId: order.transactionId,
        removePaid: false,
      });

      // 3. Atualiza pedido para 'cancelled'
      const { error } = await supabase
        .from('orders')
        .update({
          status: 'cancelled',
          ...(keptPaidCount === 0 ? { transaction_id: null } : {}),
        })
        .eq('id', order.id);

      if (error) throw error;

      toast({
        title: 'Pedido cancelado com sucesso!',
        description: `O Pedido #${order.orderNumber} foi cancelado e os produtos estornados ao estoque.`,
      });

      if (customer) {
        loadCustomerData(customer.id, customer.name);
      }
    } catch (err: any) {
      console.error('Erro ao cancelar pedido:', err);
      toast({
        title: 'Erro ao cancelar pedido',
        description: err.message || 'Não foi possível cancelar o pedido.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    if (!confirm(`Deseja realmente remover o registro do Pedido #${order.orderNumber}? Esta ação não pode ser desfeita.`)) return;
    try {
      if (order.transactionId) {
        await supabase.from('transactions').delete().eq('id', order.transactionId);
      }

      const { error } = await supabase
        .from('orders')
        .delete()
        .eq('id', order.id);

      if (error) throw error;

      toast({
        title: 'Pedido excluído',
        description: `O registro do Pedido #${order.orderNumber} foi removido com sucesso.`,
      });

      if (customer) {
        loadCustomerData(customer.id, customer.name);
      }
    } catch (err: any) {
      console.error('Erro ao excluir pedido:', err);
      toast({
        title: 'Erro ao excluir pedido',
        description: err.message || 'Não foi possível excluir o pedido.',
        variant: 'destructive',
      });
    }
  };

  const handleExportStatementPdf = () => {
    if (!customer) return;
    setExportingPdf(true);
    try {
      generateCustomerStatementPdf({
        customer,
        orders,
        serviceOrders,
        transactions,
        pendingDebt,
        clientId: currentClient?.id || customer.clientId,
        companyNameParam: currentClient?.name,
      });
      toast({
        title: 'Ficha do Cliente exportada com sucesso!',
        description: 'O PDF com dados cadastrais e extrato detalhado de débitos foi gerado.',
      });
    } catch (e: any) {
      toast({
        title: 'Erro ao gerar PDF da ficha',
        description: e.message || 'Não foi possível gerar a ficha do cliente.',
        variant: 'destructive',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenSettlementForTransaction = (t: Transaction) => {
    setSettlementTransaction(t);
    setIsSettlementOpen(true);
  };

  const handleOpenSettlementForOrder = async (order: Order) => {
    // 1. Procura transação vinculada já carregada
    let tx = transactions.find(t => 
      (order.transactionId && t.id === order.transactionId) || 
      (t.orderId && t.orderId === order.id) ||
      (t.reference && t.reference === order.orderNumber)
    );

    // 2. Se não encontrou em memória, busca no Supabase por transaction_id ou order_id
    if (!tx) {
      const orConds = [`order_id.eq.${order.id}`];
      if (order.transactionId) orConds.push(`id.eq.${order.transactionId}`);
      if (order.orderNumber) orConds.push(`reference.eq.${order.orderNumber}`);

      const { data: dbTxs } = await supabase
        .from('transactions')
        .select('*')
        .or(orConds.join(','));

      if (dbTxs && dbTxs.length > 0) {
        const found = dbTxs[0];
        tx = {
          id: found.id,
          clientId: found.client_id,
          categoryId: found.category_id,
          type: found.type,
          amount: Number(found.amount),
          description: found.description,
          date: new Date(found.date),
          dueDate: found.due_date ? new Date(found.due_date) : undefined,
          status: found.status,
          paymentMethod: found.payment_method,
          customerId: found.customer_id,
          orderId: found.order_id,
          notes: found.notes,
          createdAt: new Date(found.created_at),
        } as any;
      }
    }

    // 3. Se ainda assim não existir transação (ex: pedido que perdeu lançamento), cria pendente para baixar
    if (!tx && addTransaction) {
      try {
        const newTx = await addTransaction({
          clientId: currentClient?.id || order.clientId,
          type: 'income',
          amount: order.totalAmount,
          description: `Venda Pedido #${order.orderNumber} - ${customer?.name || 'Cliente'}`,
          date: new Date(),
          dueDate: order.dueDate || new Date(),
          paymentMethod: (order.paymentMethod as any) || 'dinheiro',
          status: 'pending',
          customerId: order.customerId,
          orderId: order.id,
          reference: order.orderNumber,
          notes: order.notes,
        });
        if (newTx) {
          tx = newTx as any;
          await supabase.from('orders').update({ transaction_id: (newTx as any).id }).eq('id', order.id);
        }
      } catch (err) {
        console.error('Erro ao preparar lançamento para o pedido:', err);
      }
    }

    if (!tx) {
      tx = {
        id: order.transactionId || order.id,
        clientId: order.clientId,
        amount: order.totalAmount,
        description: `Venda Pedido #${order.orderNumber} - ${customer?.name || 'Cliente'}`,
        date: new Date(),
        dueDate: order.dueDate || new Date(),
        paymentMethod: (order.paymentMethod as any) || 'dinheiro',
        status: 'pending',
        type: 'income',
        customerId: order.customerId,
        orderId: order.id,
        reference: order.orderNumber,
        notes: order.notes,
        createdAt: new Date(),
      } as any;
    }

    if (tx) {
      setSettlementTransaction(tx);
      setIsSettlementOpen(true);
    }
  };

  const handleOpenSettlementForDebt = async () => {
    const pendingTx = transactions.find(t => t.status === 'pending');
    if (pendingTx) {
      handleOpenSettlementForTransaction(pendingTx);
      return;
    }

    const pendingOrder = orders.find(o => o.status !== 'cancelled' && o.paymentStatus === 'pending');
    if (pendingOrder) {
      await handleOpenSettlementForOrder(pendingOrder);
      return;
    }

    toast({
      title: "Nenhum débito pendente para baixar",
      description: "Este cliente não possui lançamentos em aberto no momento.",
    });
  };

  const cleanWhatsappNumber = customer?.phone?.replace(/\D/g, '') || '';
  const whatsappUrl = cleanWhatsappNumber
    ? `https://wa.me/55${cleanWhatsappNumber}`
    : undefined;

  if (!customer) return null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col h-full overflow-hidden bg-background">
          {/* Header do Perfil */}
          <SheetHeader className="p-5 pb-4 border-b bg-muted/20 shrink-0 pr-12">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
                  {customer.personType === 'legal' ? (
                    'PJ'
                  ) : (
                    customer.name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase() || <User className="h-5 w-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <SheetTitle className="text-base font-bold truncate text-foreground">
                      {customer.name}
                    </SheetTitle>
                    <Badge
                      variant={customer.personType === 'legal' ? 'outline' : 'secondary'}
                      className={cn(
                        'text-[10px] px-1.5 py-0 h-4 font-bold',
                        customer.personType === 'legal'
                          ? 'border-purple-300 text-purple-700 bg-purple-50 dark:bg-purple-950/40'
                          : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40'
                      )}
                    >
                      {customer.personType === 'legal' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                    </Badge>
                  </div>

                  <SheetDescription className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                    {customer.phone && (
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <Phone className="h-3 w-3 text-emerald-600" />
                        {customer.phone}
                      </span>
                    )}
                    {customer.document && (
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <FileText className="h-3 w-3 text-indigo-600" />
                        {customer.document}
                      </span>
                    )}
                    {customer.city && customer.state && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        {customer.city} - {customer.state}
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>

              {/* Ações de Cabeçalho: WhatsApp, Exportar Ficha e Editar */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setWhatsappModalOpen(true)}
                  className="h-8 text-xs gap-1.5 font-medium border-emerald-500/30 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  title="Enviar mensagem ou extrato no WhatsApp do cliente"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">WhatsApp</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportStatementPdf}
                  disabled={exportingPdf || loading}
                  className="h-8 text-xs gap-1.5 font-medium bg-background text-foreground hover:bg-muted"
                  title="Exportar Ficha Cadastral e Extrato de Débitos em PDF"
                >
                  {exportingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span className="hidden sm:inline">Exportar Ficha</span>
                  <span className="sm:hidden">Ficha</span>
                </Button>

                {onEditCustomer && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onEditCustomer(customer);
                    }}
                    className="h-8 text-xs gap-1 font-medium"
                  >
                    Editar
                  </Button>
                )}
              </div>
            </div>

            {/* Tags e Badges Rápidos */}
            <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-border/60">
              {customer.tags && customer.tags.length > 0 ? (
                customer.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className={cn(
                      'text-[10px] px-2 py-0.5 font-semibold',
                      tag === 'VIP' && 'bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-300',
                      tag === 'Atacado' && 'bg-purple-100 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 border-purple-300',
                      tag === 'Restrição / Alergia' && 'bg-red-100 dark:bg-red-950/40 text-red-900 dark:text-red-200 border-red-300'
                    )}
                  >
                    🏷️ {tag}
                  </Badge>
                ))
              ) : (
                <span className="text-[11px] text-muted-foreground">Sem tags vinculadas.</span>
              )}

              {customer.defaultDiscountPercent && customer.defaultDiscountPercent > 0 ? (
                <Badge className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 font-bold">
                  ✨ {customer.defaultDiscountPercent}% Desc. Padrão
                </Badge>
              ) : null}

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 transition-colors"
                >
                  <MessageSquare className="h-3 w-3" />
                  Chamar no WhatsApp
                </a>
              )}
            </div>
          </SheetHeader>

          {/* Cards de Métricas Comerciais (LTV, Ticket Médio, Recência, Débito) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 pb-2 bg-muted/10 shrink-0 border-b">
            <Card className="shadow-none border-muted">
              <CardContent className="p-3">
                <p className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-emerald-600" /> LTV Total Gasto
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {loading ? (
                    <span className="text-xs font-normal text-muted-foreground animate-pulse">Carregando...</span>
                  ) : (
                    formatCurrency(metrics.totalSpentLTV)
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-none border-muted">
              <CardContent className="p-3">
                <p className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                  <ShoppingBag className="h-3 w-3 text-blue-600" /> Compras / Pedidos
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {loading ? (
                    <span className="text-xs font-normal text-muted-foreground animate-pulse">...</span>
                  ) : (
                    <>
                      {metrics.totalTransactionsCount}{' '}
                      <span className="text-[10.5px] font-normal text-muted-foreground">
                        ({orders.length} vendas)
                      </span>
                    </>
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-none border-muted">
              <CardContent className="p-3">
                <p className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                  <Percent className="h-3 w-3 text-indigo-600" /> Ticket Médio
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {loading ? (
                    <span className="text-xs font-normal text-muted-foreground animate-pulse">...</span>
                  ) : (
                    formatCurrency(metrics.avgTicket)
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className={cn("shadow-none border-muted", pendingDebt > 0 && "border-amber-400 bg-amber-50/50 dark:bg-amber-950/20")}>
              <CardContent className="p-3">
                <p className={cn("text-[10.5px] font-medium flex items-center gap-1", pendingDebt > 0 ? "text-amber-800 dark:text-amber-300 font-bold" : "text-muted-foreground")}>
                  <CreditCard className="h-3 w-3" /> Saldo a Receber
                </p>
                <p className={cn("text-base font-bold mt-0.5", pendingDebt > 0 ? "text-amber-700 dark:text-amber-400" : "text-emerald-600")}>
                  {loading ? (
                    <span className="text-xs font-normal text-muted-foreground animate-pulse">...</span>
                  ) : pendingDebt > 0 ? (
                    formatCurrency(pendingDebt)
                  ) : (
                    'Em dia (R$ 0)'
                  )}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Abas Principais */}
          <Tabs
            value={activeTab}
            onValueChange={(v: any) => setActiveTab(v)}
            className="flex-1 flex flex-col min-h-0 overflow-hidden"
          >
                <div className="px-4 pt-2 border-b shrink-0 bg-background">
                  <TabsList className={cn("grid h-9 w-full", isRepairSegment ? "grid-cols-4" : "grid-cols-3")}>
                    <TabsTrigger value="history" className="text-xs gap-1.5">
                      <Receipt className="h-3.5 w-3.5" />
                      Últimas Compras {loading ? '' : `(${unifiedTimeline.filter((e) => e.type !== 'appointment').length})`}
                    </TabsTrigger>
                    <TabsTrigger value="top_items" className="text-xs gap-1.5">
                      <Package className="h-3.5 w-3.5 text-primary" />
                      Mais Comprados {loading ? '' : `(${topProducts.length})`}
                    </TabsTrigger>
                    {isRepairSegment && (
                      <TabsTrigger value="vehicles" className="text-xs gap-1.5">
                        <Car className="h-3.5 w-3.5 text-blue-500" />
                        Garagem {loading ? '' : `(${vehicles.length})`}
                      </TabsTrigger>
                    )}
                    <TabsTrigger value="preferences" className="text-xs gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      Preferências CRM
                    </TabsTrigger>
                  </TabsList>
                </div>

            {/* CONTEÚDO DAS ABAS */}
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs">Carregando histórico comercial do cliente...</p>
                </div>
              ) : (
                <>
                  {/* ABA 1: HISTÓRICO / LINHA DO TEMPO */}
                  <TabsContent value="history" className="mt-0 space-y-3">
                    {/* Alerta de Débito com Botão de Extrato Rápido */}
                    {pendingDebt > 0 && (
                      <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                              Débito Total em Aberto: {formatCurrency(pendingDebt)}
                            </p>
                            <p className="text-[11px] text-amber-800/90 dark:text-amber-400 mt-0.5">
                              {transactions.filter((t) => t.status === 'pending').length} lançamento(s) pendente(s) aguardando liquidação.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto flex-wrap">
                          <Button
                            size="sm"
                            onClick={handleOpenSettlementForDebt}
                            className="h-7 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
                            title="Dar baixa ou quitar débito do cliente"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            Dar Baixa / Quitar
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleExportStatementPdf}
                            disabled={exportingPdf || loading}
                            className="h-7 text-xs font-semibold border-amber-400 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 gap-1.5 shadow-xs"
                          >
                            <FileDown className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                            Extrato da Dívida (PDF)
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Barra de Filtros de Histórico */}
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border text-xs">
                        <button
                          type="button"
                          onClick={() => setHistoryFilter('all')}
                          className={cn(
                            'px-2.5 py-1 rounded-md font-medium text-xs transition-all',
                            historyFilter === 'all'
                              ? 'bg-background text-foreground shadow-xs font-bold'
                              : 'text-muted-foreground hover:text-foreground'
                          )}
                        >
                          Todas ({unifiedTimeline.filter((e) => e.type !== 'appointment').length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryFilter('paid')}
                          className={cn(
                            'px-2.5 py-1 rounded-md font-medium text-xs transition-all flex items-center gap-1',
                            historyFilter === 'paid'
                              ? 'bg-emerald-600 text-white shadow-xs font-bold'
                              : 'text-muted-foreground hover:text-emerald-700 dark:hover:text-emerald-400'
                          )}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Recebidas ({paidCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryFilter('pending')}
                          className={cn(
                            'px-2.5 py-1 rounded-md font-medium text-xs transition-all flex items-center gap-1',
                            historyFilter === 'pending'
                              ? 'bg-amber-600 text-white shadow-xs font-bold'
                              : 'text-muted-foreground hover:text-amber-700 dark:hover:text-amber-400'
                          )}
                        >
                          <AlertCircle className="h-3 w-3" />
                          Pendentes ({pendingCount})
                        </button>
                      </div>
                    </div>

                    {filteredTimeline.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                        <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-semibold">
                          {historyFilter === 'paid'
                            ? 'Nenhuma compra ou pagamento recebido encontrado'
                            : historyFilter === 'pending'
                            ? 'Nenhum débito ou lançamento pendente'
                            : 'Nenhuma compra ou serviço registrado'}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {historyFilter !== 'all'
                            ? 'Alterne o filtro acima para visualizar todas as movimentações.'
                            : 'As vendas feitas no PDV e OS deste cliente aparecerão aqui.'}
                        </p>
                      </div>
                    ) : (
                      filteredTimeline.map((event) => {
                        if (event.type === 'order') {
                          const o = event.data as Order;
                          const isPaid = isEventPaid(event);
                          return (
                            <div
                              key={o.id}
                              className="p-3.5 rounded-xl border bg-card hover:bg-muted/30 transition-all shadow-xs space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="h-8 w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                                    🛒
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-bold text-foreground">
                                        Pedido #{o.orderNumber}
                                      </span>
                                      {o.status === 'cancelled' ? (
                                        <Badge
                                          variant="destructive"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-destructive/15 text-destructive border-destructive/30"
                                        >
                                          ✕ CANCELADO
                                        </Badge>
                                      ) : isPaid ? (
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        >
                                          ✓ PAGO
                                        </Badge>
                                      ) : (
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300"
                                        >
                                          ⚠️ PENDENTE
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-[10.5px] text-muted-foreground mt-0.5">
                                      {formatDate(o.createdAt)} • Pagamento:{' '}
                                      <strong className="text-foreground">
                                        {formatPaymentMethodDisplay(o.paymentMethod, {
                                          installments: inferOrderInstallments(o, customerTransactions),
                                          notes: o.notes,
                                        })}
                                      </strong>
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right">
                                  <p className="text-xs font-bold text-emerald-600">
                                    {formatCurrency(o.totalAmount)}
                                  </p>
                                  {o.discountAmount > 0 && (
                                    <p className="text-[10px] text-muted-foreground">
                                      Desc: -{formatCurrency(o.discountAmount)}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Lista de Itens do Pedido */}
                              {o.items && o.items.length > 0 && (
                                <div className="bg-muted/30 rounded-lg p-2.5 space-y-1 text-xs border border-border/60">
                                  {o.items.map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex items-center justify-between text-[11px] gap-2"
                                    >
                                      <span className="text-foreground truncate">
                                        <strong className="font-semibold text-primary">{item.quantity}x</strong>{' '}
                                        {item.productName}
                                      </span>
                                      <span className="font-mono text-muted-foreground shrink-0">
                                        {formatCurrency(item.totalPrice)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Ações Rápidas do Pedido */}
                              <div className="flex items-center justify-end gap-1.5 pt-1 flex-wrap">
                                {!isPaid && o.status !== 'cancelled' && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleOpenSettlementForOrder(o)}
                                    className="h-7 text-[11px] px-2.5 gap-1 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                                    title="Dar baixa no pagamento deste pedido"
                                  >
                                    <Banknote className="h-3 w-3" /> Dar Baixa
                                  </Button>
                                )}
                                {o.status !== 'cancelled' ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleCancelOrder(o)}
                                    className="h-7 text-[11px] px-2 gap-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    title="Cancelar Pedido e Estornar Estoque"
                                  >
                                    <XCircle className="h-3 w-3" /> Cancelar Pedido
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeleteOrder(o)}
                                    className="h-7 text-[11px] px-2 gap-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                    title="Excluir Permanentemente"
                                  >
                                    <Trash2 className="h-3 w-3" /> Excluir Registro
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDownloadPdf(o)}
                                  className="h-7 text-[11px] px-2 gap-1 text-muted-foreground hover:text-foreground"
                                >
                                  <Download className="h-3 w-3" /> PDF
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedOrderForReceipt(o);
                                    setIsReceiptOpen(true);
                                  }}
                                  className="h-7 text-[11px] px-2.5 gap-1 font-semibold"
                                >
                                  <Receipt className="h-3 w-3 text-primary" /> Ver Comprovante
                                </Button>
                              </div>
                            </div>
                          );
                        }

                        if (event.type === 'service_order') {
                          const s = event.data as ServiceOrder;
                          const isPaid = isEventPaid(event);
                          return (
                            <div
                              key={s.id}
                              className="p-3.5 rounded-xl border bg-card hover:bg-muted/30 transition-all shadow-xs space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                                    🔧
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-bold text-foreground">
                                        OS #{s.osNumber} — {s.title}
                                      </span>
                                      {s.vehiclePlate && (
                                        <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-mono font-bold bg-blue-50 text-blue-700 border-blue-300">
                                          🚗 {s.vehiclePlate}
                                        </Badge>
                                      )}
                                      {s.status === 'cancelled' ? (
                                        <Badge
                                          variant="destructive"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-destructive/15 text-destructive border-destructive/30"
                                        >
                                          ✕ CANCELADO
                                        </Badge>
                                      ) : isPaid ? (
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        >
                                          ✓ PAGO
                                        </Badge>
                                      ) : (
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] px-1.5 py-0 font-bold bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300"
                                        >
                                          ⚠️ PENDENTE
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-[10.5px] text-muted-foreground mt-0.5">
                                      {formatDate(s.createdAt)} {s.equipmentInfo && `• ${s.equipmentInfo}`}
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right">
                                  <p className="text-xs font-bold text-blue-600">
                                    {formatCurrency(s.totalAmount)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (event.type === 'appointment') {
                          const a = event.data as Appointment;
                          return (
                            <div
                              key={a.id}
                              className="p-3 rounded-lg border bg-muted/20 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2.5">
                                <CalendarDays className="h-4 w-4 text-purple-600 shrink-0" />
                                <div>
                                  <p className="font-semibold text-foreground">{a.title}</p>
                                  <p className="text-[10.5px] text-muted-foreground">
                                    Agendado para: {formatDate(a.scheduledAt)} ({a.durationMinutes} min)
                                  </p>
                                </div>
                              </div>
                              <Badge variant="secondary" className="text-[10px]">
                                {a.status}
                              </Badge>
                            </div>
                          );
                        }

                        if (event.type === 'transaction') {
                          const t = event.data as Transaction;
                          const isPaid = t.status === 'completed' || t.status === 'paid';
                          return (
                            <div
                              key={t.id}
                              className="p-3.5 rounded-xl border bg-card hover:bg-muted/30 transition-all shadow-xs space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="h-8 w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                                    💵
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-bold text-foreground">
                                        {t.description || 'Lançamento de Venda / Receita'}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          'text-[9px] px-1.5 py-0 font-bold',
                                          isPaid
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                                            : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300'
                                        )}
                                      >
                                        {isPaid ? '✓ PAGO' : '⚠️ PENDENTE'}
                                      </Badge>
                                    </div>
                                    <p className="text-[10.5px] text-muted-foreground mt-0.5">
                                      {formatDate(t.date)}
                                      {t.category ? ` • ${t.category}` : ''}
                                      {t.paymentMethod
                                        ? ` • ${formatPaymentMethodDisplay(t.paymentMethod, {
                                            description: t.description,
                                            reference: t.reference,
                                          })}`
                                        : ''}
                                      {t.notes ? ` • Obs: ${t.notes}` : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right">
                                  <p
                                    className={cn(
                                      'text-xs font-bold',
                                      isPaid ? 'text-emerald-600' : 'text-amber-600'
                                    )}
                                  >
                                    {formatCurrency(t.amount)}
                                  </p>
                                </div>
                              </div>

                              {!isPaid && (
                                <div className="flex items-center justify-end pt-1">
                                  <Button
                                    size="sm"
                                    onClick={() => handleOpenSettlementForTransaction(t)}
                                    className="h-7 text-[11px] px-2.5 gap-1 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                                    title="Dar baixa neste lançamento"
                                  >
                                    <Banknote className="h-3 w-3" /> Dar Baixa
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        }

                        return null;
                      })
                    )}
                  </TabsContent>

                  {/* ABA 2: MAIS COMPRADOS / PRODUTOS FAVORITOS */}
                  <TabsContent value="top_items" className="mt-0 space-y-2.5">
                    {topProducts.length === 0 ? (
                      <div className="text-center py-12 text-muted-foreground border rounded-lg border-dashed">
                        <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-semibold">Nenhum item consumido ainda</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          O ranking de itens mais frequentes será calculado automaticamente após os primeiros pedidos.
                        </p>
                      </div>
                    ) : (
                      topProducts.map((p, idx) => (
                        <div
                          key={p.id}
                          className="p-3 rounded-xl border bg-card flex items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                              #{idx + 1}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground truncate">{p.name}</p>
                              <p className="text-[10.5px] text-muted-foreground">
                                Última compra: {formatDate(new Date(p.lastBoughtAt))}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <Badge variant="secondary" className="text-xs font-bold font-mono">
                              {p.quantity} unid.
                            </Badge>
                            <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">
                              {formatCurrency(p.totalAmount)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </TabsContent>

                  {/* ABA: GARAGEM / VEÍCULOS (Oficinas & Centro Automotivo) */}
                  <TabsContent value="vehicles" className="mt-0 space-y-3.5">
                    {/* Cabeçalho da Garagem com botão de Adicionar */}
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border bg-card">
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold flex items-center gap-1.5 text-foreground uppercase tracking-wider">
                          <Car className="h-4 w-4 text-blue-600" /> Garagem do Cliente
                        </h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {vehicles.length === 0
                            ? 'Nenhum veículo vinculado a este cliente no momento.'
                            : `${vehicles.length} veículo(s) cadastrado(s) com histórico de manutenção.`}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="h-8 text-xs gap-1.5 shrink-0"
                        onClick={() => {
                          setEditingVehicle(null);
                          setIsVehicleDialogOpen(true);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" /> Adicionar Veículo
                      </Button>
                    </div>

                    {/* Lista de Veículos Cadastrados */}
                    {vehicles.length === 0 ? (
                      <div className="p-8 text-center rounded-xl border border-dashed border-border/80 bg-muted/10 space-y-2">
                        <div className="h-10 w-10 mx-auto rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600">
                          <Car className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold text-foreground">
                          Nenhum veículo cadastrado na garagem
                        </p>
                        <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                          Veículos cadastrados manualmente ou preenchidos ao abrir uma Ordem de Serviço serão sincronizados aqui automaticamente com o histórico do cliente.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {vehicles.map((v) => {
                          const vSOs = serviceOrders.filter(
                            (s) =>
                              s.vehicleId === v.id ||
                              (v.plate && s.vehiclePlate && s.vehiclePlate.toUpperCase() === v.plate.toUpperCase())
                          );
                          const totalInvested = vSOs.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
                          const latestKmSO = vSOs.find((s) => s.vehicleKm);
                          const latestKm = latestKmSO?.vehicleKm;

                          return (
                            <div
                              key={v.id}
                              className="p-3.5 rounded-xl border bg-card hover:border-primary/40 transition-colors space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  {v.plate ? (
                                    <div className="border-2 border-blue-600/60 dark:border-blue-400/60 bg-muted/40 rounded-md px-2 py-0.5 text-center shrink-0 shadow-xs">
                                      <p className="text-[8px] font-bold text-blue-600 dark:text-blue-400 tracking-wider">BRASIL</p>
                                      <p className="font-mono font-black text-xs text-foreground tracking-widest">
                                        {formatVehiclePlate(v.plate)}
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="h-9 w-9 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center shrink-0">
                                      <Car className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <h5 className="text-xs font-bold text-foreground truncate">
                                      {v.brand ? `${v.brand} ` : ''}
                                      {v.model}
                                    </h5>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                      {v.modelYear && (
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-medium">
                                          Ano: {v.modelYear}
                                        </Badge>
                                      )}
                                      {v.color && (
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-medium">
                                          Cor: {v.color}
                                        </Badge>
                                      )}
                                      {v.fuelType && (
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-medium">
                                          {v.fuelType}
                                        </Badge>
                                      )}
                                      {latestKm !== undefined && (
                                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-mono font-bold text-blue-600">
                                          Última KM: {latestKm.toLocaleString('pt-BR')} km
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                    title="Editar veículo"
                                    onClick={() => {
                                      setEditingVehicle(v);
                                      setIsVehicleDialogOpen(true);
                                    }}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                    title="Remover veículo da garagem"
                                    onClick={() => handleDeleteVehicle(v.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>

                              {v.notes && (
                                <p className="text-[11px] text-muted-foreground bg-muted/30 p-2 rounded-md border border-border/50">
                                  📝 {v.notes}
                                </p>
                              )}

                              {/* Resumo de Manutenções do Veículo */}
                              <div className="pt-2 border-t flex items-center justify-between text-xs text-muted-foreground">
                                <span className="flex items-center gap-1 text-[11px]">
                                  <Wrench className="h-3 w-3 text-primary" />
                                  <strong className="text-foreground">{vSOs.length}</strong> OS realizada(s)
                                </span>
                                <span className="text-[11px]">
                                  Total em serviços:{' '}
                                  <strong className="text-blue-600 dark:text-blue-400 font-semibold">
                                    {formatCurrency(totalInvested)}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </TabsContent>

                  {/* ABA 3: PREFERÊNCIAS & CRM */}
                  <TabsContent value="preferences" className="mt-0 space-y-3.5">
                    {/* Preferências de Pagamento & Comercial */}
                    <div className="p-3.5 rounded-xl border bg-card space-y-2.5">
                      <h4 className="text-xs font-bold flex items-center gap-1.5 text-foreground uppercase tracking-wider">
                        <CreditCard className="h-3.5 w-3.5 text-primary" /> Condições Comerciais & Pagamento
                      </h4>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-[10.5px] text-muted-foreground">Pagamento Preferido</p>
                          <p className="font-semibold text-foreground capitalize mt-0.5">
                            {customer.preferredPaymentMethod === 'pix'
                              ? '⚡ PIX'
                              : customer.preferredPaymentMethod === 'credit_card'
                              ? '💳 Cartão de Crédito'
                              : customer.preferredPaymentMethod === 'debit_card'
                              ? '💳 Cartão de Débito'
                              : customer.preferredPaymentMethod === 'boleto'
                              ? '📄 Boleto Bancário'
                              : '💵 Dinheiro'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10.5px] text-muted-foreground">Desconto Padrão no PDV</p>
                          <p className="font-semibold text-emerald-600 mt-0.5">
                            {customer.defaultDiscountPercent
                              ? `${customer.defaultDiscountPercent}% de desconto fixo`
                              : 'Nenhum desconto automático'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10.5px] text-muted-foreground">Limite de Crédito / Fiado</p>
                          <p className="font-semibold text-foreground mt-0.5">
                            {customer.creditLimit ? formatCurrency(customer.creditLimit) : 'Sem limite estipulado'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10.5px] text-muted-foreground">Canal de Contato Preferido</p>
                          <p className="font-semibold text-foreground capitalize mt-0.5">
                            {customer.preferredContactChannel === 'whatsapp'
                              ? '💬 WhatsApp'
                              : customer.preferredContactChannel === 'email'
                              ? '✉️ E-mail'
                              : '📞 Ligação Telefônica'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Instruções de Entrega */}
                    <div className="p-3.5 rounded-xl border bg-card space-y-2">
                      <h4 className="text-xs font-bold flex items-center gap-1.5 text-foreground uppercase tracking-wider">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Instruções de Entrega & Endereço
                      </h4>
                      {customer.deliveryInstructions ? (
                        <p className="text-xs text-foreground bg-muted/30 p-2.5 rounded-lg border border-border/60">
                          {customer.deliveryInstructions}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          Nenhuma instrução especial de entrega cadastrada.
                        </p>
                      )}
                      {customer.street && (
                        <p className="text-[11px] text-muted-foreground">
                          📍 {customer.street}, {customer.number || 'S/N'}{' '}
                          {customer.neighborhood && `- ${customer.neighborhood}`},{' '}
                          {customer.city} - {customer.state} ({customer.cep})
                        </p>
                      )}
                    </div>

                    {/* Restrições / Alergias */}
                    {customer.preferences?.allergiesOrRestrictions && (
                      <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 dark:bg-rose-950/20 space-y-1.5">
                        <h4 className="text-xs font-bold flex items-center gap-1.5 text-rose-800 dark:text-rose-300 uppercase tracking-wider">
                          <ShieldAlert className="h-3.5 w-3.5" /> Restrições / Alergias / Exigências
                        </h4>
                        <p className="text-xs text-rose-900 dark:text-rose-200 font-medium">
                          {customer.preferences.allergiesOrRestrictions}
                        </p>
                      </div>
                    )}

                    {/* Mensagem Padrão de Pedido */}
                    {customer.preferences?.orderNotesDefault && (
                      <div className="p-3.5 rounded-xl border bg-card space-y-1.5">
                        <h4 className="text-xs font-bold flex items-center gap-1.5 text-foreground uppercase tracking-wider">
                          <FileText className="h-3.5 w-3.5 text-primary" /> Observação Fixada em Pedidos
                        </h4>
                        <p className="text-xs text-foreground bg-muted/30 p-2.5 rounded-lg border border-border/60">
                          {customer.preferences.orderNotesDefault}
                        </p>
                      </div>
                    )}
                  </TabsContent>
                </>
              )}
            </div>
          </Tabs>
        </SheetContent>
      </Sheet>

      {/* MODAL OFICIAL DE COMPROVANTE (Zero Wheel Reinvention) */}
      <OrderReceiptDialog
        open={isReceiptOpen}
        onOpenChange={setIsReceiptOpen}
        order={selectedOrderForReceipt}
      />

      {/* MODAL DE DISPARO WHATSAPP */}
      <WhatsAppSendModal
        open={whatsappModalOpen}
        onOpenChange={setWhatsappModalOpen}
        customerName={customer.name}
        customerPhone={customer.phone}
        category={pendingDebt > 0 ? 'customer' : 'custom'}
        sourceModule="customers"
        variablesContext={{
          nome_cliente: customer.name,
          primeiro_nome: customer.name.split(' ')[0],
          valor_total: pendingDebt,
          chave_pix: currentClient?.pixKey || '(Chave PIX a combinar)',
          link_documento: `https://previna.app/cliente/${customer.id}`
        }}
      />

      {/* MODAL OFICIAL DE BAIXA E QUITAÇÃO (Reuso do PaymentSettlementDialog) */}
      <PaymentSettlementDialog
        transaction={settlementTransaction}
        open={isSettlementOpen}
        onOpenChange={setIsSettlementOpen}
        onSuccess={() => {
          if (customer?.id) {
            loadCustomerData(customer.id, customer.name);
          }
          if (currentClient?.id && loadTransactions) {
            loadTransactions(currentClient.id);
          }
          if (currentClient?.id && loadOrders) {
            loadOrders(currentClient.id);
          }
        }}
      />

      {/* MODAL OFICIAL DE CRIAÇÃO & EDIÇÃO DE VEÍCULOS */}
      <VehicleDialog
        open={isVehicleDialogOpen}
        onOpenChange={setIsVehicleDialogOpen}
        vehicle={editingVehicle}
        defaultCustomerId={customer?.id}
        onSuccess={handleVehicleSuccess}
      />
    </>
  );
};
