import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import {
  publicStoreApi,
  StoreOnlineOrder,
  resolveMediaUrl,
  subscribeStoreChannel,
} from '@/services/storeApi';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  Package,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';

const STEPS = [
  { key: 'received', label: 'Pedido Recebido', icon: Clock },
  { key: 'confirmed', label: 'Confirmado pela Loja', icon: CheckCircle2 },
  { key: 'preparing', label: 'Em Separação / Preparo', icon: Package },
  { key: 'shipped', label: 'Saiu p/ Entrega / Pronto', icon: Truck },
  { key: 'delivered', label: 'Entregue', icon: CheckCircle2 },
];

function stepIndex(status: string): number {
  if (status === 'ready_for_pickup') return 3;
  const idx = STEPS.findIndex(s => s.key === status);
  return idx >= 0 ? idx : 0;
}

interface PublicOrderTrackingProps {
  customDomain?: string;
}

const PublicOrderTracking: React.FC<PublicOrderTrackingProps> = ({ customDomain }) => {
  const { slug: routeSlug = '', trackingToken = '' } = useParams<{
    slug: string;
    trackingToken: string;
  }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<StoreOnlineOrder | null>(null);
  const [items, setItems] = useState<NonNullable<StoreOnlineOrder['items']>>([]);
  const [store, setStore] = useState<{
    store_name: string;
    store_slug: string;
    logo_url?: string | null;
    primary_color: string;
    whatsapp_number?: string | null;
    estimated_delivery_time?: string | null;
    pix_key?: string | null;
  } | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      setError(null);
      let resolvedSlug = routeSlug;
      if (!resolvedSlug && customDomain) {
        const storeRes = await publicStoreApi.getStorefrontByDomain(customDomain);
        resolvedSlug = storeRes.store.store_slug;
      }
      const res = await publicStoreApi.trackOrder(resolvedSlug, trackingToken);
      setOrder(res.order);
      setItems(res.items || []);
      setStore(res.store);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pedido não encontrado.');
    } finally {
      setLoading(false);
    }
  }, [routeSlug, customDomain, trackingToken]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (!trackingToken) return;
    return subscribeStoreChannel(
      `store_order:${trackingToken}`,
      event => {
        if (event === 'status_changed') {
          loadOrder();
          toast({ title: 'Status do seu pedido foi atualizado!' });
        }
      },
      false,
    );
  }, [trackingToken, loadOrder]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !order || !store) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 p-6 text-center gap-4">
        <XCircle className="h-12 w-12 text-destructive" />
        <h1 className="text-xl font-bold">Pedido não encontrado</h1>
        <p className="text-sm text-muted-foreground max-w-sm">{error}</p>
        <Button asChild>
          <Link to={customDomain ? '/' : `/loja/${routeSlug}`}>Voltar para a Loja</Link>
        </Button>
      </div>
    );
  }

  const isCancelled = order.fulfillment_status === 'cancelled' || order.status === 'cancelled';
  const currentStep = stepIndex(order.fulfillment_status || 'received');
  const brandColor = store.primary_color || '#EA1D2C';

  const whatsappUrl = store.whatsapp_number
    ? `https://wa.me/${store.whatsapp_number.replace(/\D/g, '')}?text=${encodeURIComponent(
        `Olá ${store.store_name}! Gostaria de falar sobre meu pedido #${order.order_number}.`,
      )}`
    : null;

  return (
    <div className="min-h-screen bg-muted/20 pb-12">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background border-b px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <Link
            to={customDomain ? '/' : `/loja/${store.store_slug}`}
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar à loja
          </Link>
          <div className="flex items-center gap-2">
            {store.logo_url ? (
              <img
                src={resolveMediaUrl(store.logo_url)}
                alt={store.store_name}
                className="h-7 w-7 rounded-full object-cover border"
              />
            ) : (
              <Store className="h-5 w-5 text-muted-foreground" />
            )}
            <span className="font-semibold text-sm">{store.store_name}</span>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6 space-y-4">
        {/* Status Hero */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-semibold">
                  Acompanhamento em Tempo Real
                </p>
                <CardTitle className="text-xl mt-0.5">Pedido #{order.order_number}</CardTitle>
              </div>
              {isCancelled ? (
                <Badge variant="destructive">Cancelado</Badge>
              ) : (
                <Badge style={{ backgroundColor: brandColor }} className="text-white">
                  {STEPS[currentStep]?.label}
                </Badge>
              )}
            </div>
            {store.estimated_delivery_time && !isCancelled && (
              <p className="text-xs text-muted-foreground pt-1">
                Previsão estimada: <strong>{store.estimated_delivery_time}</strong>
              </p>
            )}
          </CardHeader>

          <CardContent>
            {isCancelled ? (
              <div className="p-4 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                <XCircle className="h-5 w-5 shrink-0" />
                Este pedido foi cancelado. Entre em contato com a loja se precisar de ajuda.
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {STEPS.map((step, idx) => {
                  const done = idx <= currentStep;
                  const Icon = step.icon;
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          done ? 'text-white' : 'bg-muted text-muted-foreground'
                        }`}
                        style={done ? { backgroundColor: brandColor } : undefined}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span
                        className={`text-sm ${
                          done ? 'font-semibold text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PIX Copia e Cola / Chave PIX Card */}
        {order.payment_method === 'pix' &&
          (order.pix_copy_paste || store.pix_key) &&
          !isCancelled && (
            <Card
              className={
                order.payment_status === 'paid'
                  ? 'border-emerald-300 bg-emerald-50'
                  : 'border-emerald-200 bg-emerald-50/60'
              }
            >
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-emerald-900">
                    {order.payment_status === 'paid'
                      ? 'Pagamento PIX Confirmado!'
                      : order.pix_copy_paste
                        ? 'PIX Copia e Cola (Valor Exato)'
                        : 'Pagamento via PIX'}
                  </p>
                  {order.payment_status === 'paid' && (
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                      Pago ✓
                    </Badge>
                  )}
                </div>

                {order.payment_status !== 'paid' && (
                  <>
                    <p className="text-xs text-emerald-800">
                      {order.pix_copy_paste
                        ? `Copie o código abaixo e cole em "PIX Copia e Cola" no app do seu banco. O valor exato de ${formatCurrency(order.total_amount)} já virá preenchido.`
                        : `Copie a chave PIX abaixo e realize o pagamento de ${formatCurrency(order.total_amount)}.`}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <code className="flex-1 bg-white border rounded px-2.5 py-1.5 text-xs truncate font-mono">
                        {order.pix_copy_paste || store.pix_key}
                      </code>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            order.pix_copy_paste || store.pix_key || '',
                          );
                          toast({
                            title: order.pix_copy_paste
                              ? 'Código PIX Copia e Cola copiado!'
                              : 'Chave PIX copiada!',
                          });
                        }}
                        className="gap-1.5 shrink-0"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar PIX
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

        {/* Order Items */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Resumo do Pedido</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {items.map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2 border-b pb-2 last:border-b-0">
                <div>
                  <p className="font-medium">
                    {item.quantity}x {item.product_name || item.name}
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

            <div className="border-t pt-3 space-y-1">
              {Number(order.shipping_amount || 0) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Entrega</span>
                  <span>{formatCurrency(order.shipping_amount || 0)}</span>
                </div>
              )}
              {Number(order.discount_amount || 0) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Desconto</span>
                  <span>-{formatCurrency(order.discount_amount || 0)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span>{formatCurrency(order.total_amount)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {whatsappUrl && (
          <Button
            asChild
            className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            size="lg"
          >
            <a href={whatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle className="h-5 w-5" />
              Falar com {store.store_name} no WhatsApp
            </a>
          </Button>
        )}
      </main>
    </div>
  );
};

export default PublicOrderTracking;
