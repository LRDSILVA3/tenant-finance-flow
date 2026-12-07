import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import {
  storeAdminApi,
  StoreOnlineOrder,
  subscribeStoreChannel,
  playNewOrderChime,
} from '@/services/storeApi';
import {
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface StoreOrdersKanbanProps {
  clientId: string;
  storeSlug?: string;
}

const KANBAN_COLUMNS = [
  {
    id: 'received',
    label: 'Recebidos',
    nextStatus: 'confirmed',
    nextLabel: 'Aceitar Pedido',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: BellRing,
  },
  {
    id: 'confirmed',
    label: 'Confirmados',
    nextStatus: 'preparing',
    nextLabel: 'Iniciar Preparo',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: Clock,
  },
  {
    id: 'preparing',
    label: 'Em Preparo',
    nextStatus: 'shipped',
    nextLabel: 'Pronto / Saiu p/ Entrega',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    icon: PackageCheck,
  },
  {
    id: 'shipped',
    label: 'Em Entrega / Retirada',
    nextStatus: 'delivered',
    nextLabel: 'Concluir Entrega',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    icon: Truck,
  },
  {
    id: 'delivered',
    label: 'Entregues',
    nextStatus: null,
    nextLabel: null,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
] as const;

const PAYMENT_LABELS: Record<string, string> = {
  pix: 'PIX',
  pay_on_delivery: 'Pagar na Entrega',
  whatsapp: 'Combinar WhatsApp',
  card: 'Cartão',
};

const DELIVERY_LABELS: Record<string, string> = {
  pickup: 'Retirada na Loja',
  local_delivery: 'Entrega Local',
  shipping: 'Envio / Frete',
};

export const StoreOrdersKanban: React.FC<StoreOrdersKanbanProps> = ({
  clientId,
  storeSlug,
}) => {
  const [orders, setOrders] = useState<StoreOnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<StoreOnlineOrder | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await storeAdminApi.listOnlineOrders(clientId);
      setOrders(res.orders || []);
    } catch (err) {
      toast({
        title: 'Erro ao carregar pedidos online',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Realtime WebSocket subscription for incoming online orders
  useEffect(() => {
    if (!clientId) return;
    const unsubscribe = subscribeStoreChannel(
      `store_orders:${clientId}`,
      (event, payload) => {
        if (event === 'new_order') {
          if (soundEnabled) playNewOrderChime();
          toast({
            title: `Novo Pedido Online #${payload.orderNumber || ''}!`,
            description: `${payload.customerName || 'Cliente'} — ${formatCurrency(Number(payload.totalAmount || 0))}`,
          });
          loadOrders();
        } else if (event === 'order_updated') {
          loadOrders();
        }
      },
      true,
    );
    return unsubscribe;
  }, [clientId, soundEnabled, loadOrders]);

  const handleAdvanceStatus = async (
    order: StoreOnlineOrder,
    nextStatus: string,
    markPaid?: boolean,
  ) => {
    try {
      setUpdatingId(order.id);
      const effectiveStatus =
        nextStatus === 'shipped' && order.delivery_type === 'pickup'
          ? 'ready_for_pickup'
          : nextStatus;

      await storeAdminApi.updateFulfillment(
        clientId,
        order.id,
        effectiveStatus,
        markPaid ? 'paid' : undefined,
      );

      toast({
        title: 'Status atualizado!',
        description: `Pedido #${order.order_number} atualizado com sucesso.`,
      });
      await loadOrders();
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(null);
      }
    } catch (err) {
      toast({
        title: 'Erro ao atualizar pedido',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const buildWhatsAppLink = (order: StoreOnlineOrder) => {
    const rawPhone = (order.customer_snapshot?.phone || '').replace(/\D/g, '');
    const phone = rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone;
    const trackingUrl =
      storeSlug && order.tracking_token
        ? `${window.location.origin}/loja/${storeSlug}/pedido/${order.tracking_token}`
        : '';
    const msg = encodeURIComponent(
      `Olá ${order.customer_snapshot?.name || ''}! Seu pedido #${order.order_number} (${formatCurrency(order.total_amount)}) está em andamento.${trackingUrl ? `\n\nAcompanhe em tempo real: ${trackingUrl}` : ''}`,
    );
    return `https://wa.me/${phone}?text=${msg}`;
  };

  const getColumnOrders = (colId: string) =>
    orders.filter(o => {
      const st = o.fulfillment_status || 'received';
      if (colId === 'shipped') return st === 'shipped' || st === 'ready_for_pickup';
      return st === colId;
    });

  const cancelledOrders = orders.filter(
    o => o.fulfillment_status === 'cancelled' || o.status === 'cancelled',
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 border-emerald-300 bg-emerald-50 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Ao vivo (WebSocket)
          </Badge>
          <span className="text-sm text-muted-foreground">
            {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'} registrados
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled(prev => !prev)}
            className="gap-1.5"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {soundEnabled ? 'Alerta Sonoro Ativo' : 'Som Mudo'}
          </Button>
          {cancelledOrders.length > 0 && (
            <Button
              variant={showCancelled ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowCancelled(prev => !prev)}
            >
              Cancelados ({cancelledOrders.length})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={loadOrders} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        {KANBAN_COLUMNS.map(col => {
          const colOrders = getColumnOrders(col.id);
          const Icon = col.icon;
          return (
            <Card key={col.id} className="flex flex-col bg-muted/20">
              <CardHeader className="p-3 pb-2 border-b">
                <CardTitle className="text-sm font-semibold flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 truncate">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{col.label}</span>
                  </span>
                  <Badge variant="outline" className={col.badgeClass}>
                    {colOrders.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2.5 space-y-2.5 min-h-[260px]">
                {colOrders.length === 0 ? (
                  <div className="h-28 flex flex-col items-center justify-center text-center text-xs text-muted-foreground">
                    <ShoppingBag className="h-5 w-5 mb-1 opacity-40" />
                    Nenhum pedido nesta etapa
                  </div>
                ) : (
                  colOrders.map(order => (
                    <Card
                      key={order.id}
                      className="cursor-pointer hover:border-primary/50 transition-colors shadow-sm"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm">#{order.order_number}</span>
                          <span className="text-sm font-semibold text-primary">
                            {formatCurrency(order.total_amount)}
                          </span>
                        </div>

                        <div className="text-xs space-y-0.5">
                          <p className="font-medium truncate">
                            {order.customer_snapshot?.name || 'Cliente Online'}
                          </p>
                          <p className="text-muted-foreground flex items-center gap-1">
                            {order.delivery_type === 'pickup' ? (
                              <Store className="h-3 w-3 shrink-0" />
                            ) : (
                              <MapPin className="h-3 w-3 shrink-0" />
                            )}
                            {DELIVERY_LABELS[order.delivery_type] || order.delivery_type}
                          </p>
                          <p className="text-muted-foreground">
                            {PAYMENT_LABELS[order.payment_method] || order.payment_method}
                          </p>
                        </div>

                        {col.nextStatus && (
                          <div className="pt-1 flex gap-1.5" onClick={e => e.stopPropagation()}>
                            <Button
                              size="sm"
                              className="w-full h-8 text-xs"
                              disabled={updatingId === order.id}
                              onClick={() =>
                                handleAdvanceStatus(
                                  order,
                                  col.nextStatus!,
                                  col.nextStatus === 'delivered',
                                )
                              }
                            >
                              {col.nextLabel}
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Cancelled Orders Section */}
      {showCancelled && cancelledOrders.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader className="p-3 pb-2">
            <CardTitle className="text-sm text-destructive flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              Pedidos Cancelados ({cancelledOrders.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 grid grid-cols-1 md:grid-cols-3 gap-2">
            {cancelledOrders.map(o => (
              <div
                key={o.id}
                onClick={() => setSelectedOrder(o)}
                className="p-2.5 rounded-md border bg-background cursor-pointer hover:bg-muted/40 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold">#{o.order_number}</span>
                  <p className="text-muted-foreground">{o.customer_snapshot?.name || 'Cliente'}</p>
                </div>
                <span className="font-semibold line-through text-muted-foreground">
                  {formatCurrency(o.total_amount)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Order Detail Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={open => !open && setSelectedOrder(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>Pedido Online #{selectedOrder.order_number}</span>
                  <Badge variant="outline">{selectedOrder.fulfillment_status}</Badge>
                </DialogTitle>
                <DialogDescription>
                  {new Date(selectedOrder.created_at).toLocaleString('pt-BR')} •{' '}
                  {DELIVERY_LABELS[selectedOrder.delivery_type] || selectedOrder.delivery_type}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-sm">
                <div className="p-3 rounded-lg bg-muted/40 space-y-1">
                  <p className="font-semibold">{selectedOrder.customer_snapshot?.name || 'Cliente'}</p>
                  {selectedOrder.customer_snapshot?.phone && (
                    <p className="text-muted-foreground">WhatsApp: {selectedOrder.customer_snapshot.phone}</p>
                  )}
                  {selectedOrder.shipping_address?.street && (
                    <p className="text-muted-foreground text-xs pt-1">
                      {selectedOrder.shipping_address.street}, {selectedOrder.shipping_address.number}
                      {selectedOrder.shipping_address.complement ? ` - ${selectedOrder.shipping_address.complement}` : ''}
                      {' — '}
                      {selectedOrder.shipping_address.neighborhood}, {selectedOrder.shipping_address.city}/
                      {selectedOrder.shipping_address.state}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="font-semibold text-xs uppercase text-muted-foreground">Itens do Pedido</h4>
                  {(selectedOrder.items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2 border-b pb-2 last:border-b-0">
                      <div>
                        <p className="font-medium">
                          {item.quantity}x {item.product_name || item.name || 'Produto'}
                        </p>
                        {(item.size_or_variant || item.color) && (
                          <p className="text-xs text-muted-foreground">
                            {[item.size_or_variant, item.color].filter(Boolean).join(' • ')}
                          </p>
                        )}
                        {item.selected_options && item.selected_options.length > 0 && (
                          <p className="text-xs text-primary">
                            + {item.selected_options.map(op => op.optionName).join(', ')}
                          </p>
                        )}
                      </div>
                      <span className="font-medium whitespace-nowrap">
                        {formatCurrency(item.total_price)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-3 space-y-1 text-sm">
                  {Number(selectedOrder.shipping_amount || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Entrega</span>
                      <span>{formatCurrency(selectedOrder.shipping_amount || 0)}</span>
                    </div>
                  )}
                  {Number(selectedOrder.discount_amount || 0) > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Desconto {selectedOrder.coupon_code ? `(${selectedOrder.coupon_code})` : ''}</span>
                      <span>-{formatCurrency(selectedOrder.discount_amount || 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-base pt-1">
                    <span>Total</span>
                    <span>{formatCurrency(selectedOrder.total_amount)}</span>
                  </div>
                </div>

                {selectedOrder.notes && (
                  <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <strong>Observação:</strong> {selectedOrder.notes}
                  </div>
                )}
              </div>

              <DialogFooter className="flex-wrap gap-2 pt-2 border-t">
                {selectedOrder.customer_snapshot?.phone && (
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  >
                    <a href={buildWhatsAppLink(selectedOrder)} target="_blank" rel="noreferrer">
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  </Button>
                )}
                {storeSlug && selectedOrder.tracking_token && (
                  <Button variant="outline" size="sm" asChild className="gap-1.5">
                    <a
                      href={`/loja/${storeSlug}/pedido/${selectedOrder.tracking_token}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Link Rastreio
                    </a>
                  </Button>
                )}
                {selectedOrder.fulfillment_status !== 'cancelled' &&
                  selectedOrder.fulfillment_status !== 'delivered' && (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={updatingId === selectedOrder.id}
                      onClick={() => handleAdvanceStatus(selectedOrder, 'cancelled')}
                    >
                      Cancelar e Estornar Estoque
                    </Button>
                  )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
