import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import { getColorHex } from '@/utils/colorUtils';
import {
  publicStoreApi,
  PublicStorefrontPayload,
  StoreProduct,
  ShippingQuoteResult,
  resolveMediaUrl,
} from '@/services/storeApi';
import {
  groupStoreProducts,
  resolveSectionProducts,
  getEffectivePrice,
  GroupedStoreProduct,
} from '@/utils/storefrontGrouping';
import {
  Check,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';

interface SelectedOptionChoice {
  groupName: string;
  optionName: string;
  priceDelta: number;
}

interface CartItem {
  cartKey: string;
  product: StoreProduct;
  quantity: number;
  unitPrice: number;
  selectedOptions: SelectedOptionChoice[];
}

interface PublicStoreProps {
  customDomain?: string;
}

const PublicStore: React.FC<PublicStoreProps> = ({ customDomain }) => {
  const { slug: routeSlug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PublicStorefrontPayload | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [bannerIdx, setBannerIdx] = useState(0);

  // Product Detail Modal
  const [activeGroup, setActiveGroup] = useState<GroupedStoreProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<StoreProduct | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOptionChoice[]>([]);
  const [modalQty, setModalQty] = useState(1);

  // Cart & Checkout Drawer
  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'checkout'>('bag');

  // Checkout Form
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'local_delivery' | 'shipping' | 'pickup'>('local_delivery');
  const [selectedShippingServiceId, setSelectedShippingServiceId] = useState<string | null>(null);
  const [zipCode, setZipCode] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'pay_on_delivery' | 'whatsapp' | 'card_online'>('pix');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardDoc, setCardDoc] = useState('');
  const [cardInstallments, setCardInstallments] = useState(1);
  const [notes, setNotes] = useState('');
  const [shippingQuote, setShippingQuote] = useState<ShippingQuoteResult | null>(null);
  const [quotingShipping, setQuotingShipping] = useState(false);

  // Coupon
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    freeShipping: boolean;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchStore = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = customDomain
          ? await publicStoreApi.getStorefrontByDomain(customDomain)
          : await publicStoreApi.getStorefront(routeSlug);
        if (!active) return;
        setData(res);
        if (
          !(res.store.enable_local_delivery ?? res.store.local_delivery_enabled)
        ) {
          if (res.store.enable_shipping ?? res.store.shipping_enabled) {
            setDeliveryType('shipping');
          } else if (res.store.enable_pickup ?? res.store.pickup_enabled) {
            setDeliveryType('pickup');
          }
        }
        const canPayOnDelivery = Boolean(
          res.store.accept_pay_on_delivery ??
            res.store.accept_card_on_delivery ??
            res.store.accept_cash_on_delivery,
        );
        if (!res.store.accept_pix) {
          if (res.store.accept_card_online && res.store.pagarme_public_key) {
            setPaymentMethod('card_online');
          } else if (canPayOnDelivery) {
            setPaymentMethod('pay_on_delivery');
          } else if (res.store.accept_whatsapp_checkout) {
            setPaymentMethod('whatsapp');
          }
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Loja não encontrada.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchStore();
    return () => {
      active = false;
    };
  }, [routeSlug, customDomain]);

  const slug = data?.store?.store_slug || routeSlug;

  // Auto-rotate banners
  useEffect(() => {
    const count = data?.banners?.length || 0;
    if (count <= 1) return;
    const timer = setInterval(() => setBannerIdx(prev => (prev + 1) % count), 5000);
    return () => clearInterval(timer);
  }, [data?.banners?.length]);

  const groupedProducts = useMemo(
    () => groupStoreProducts(data?.products || []),
    [data?.products],
  );

  const filteredProducts = useMemo(() => {
    return groupedProducts.filter(g => {
      if (selectedCategoryId && g.store_category_id !== selectedCategoryId) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          g.name.toLowerCase().includes(q) ||
          (g.description || '').toLowerCase().includes(q) ||
          (g.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [groupedProducts, selectedCategoryId, search]);

  const openProductModal = (group: GroupedStoreProduct) => {
    setActiveGroup(group);
    const firstInStock = group.variants.find(v => v.current_stock > 0) || group.variants[0];
    setSelectedVariant(firstInStock);
    setSelectedOptions([]);
    setModalQty(1);
  };

  const toggleOptionChoice = (
    groupName: string,
    optionName: string,
    priceDelta: number,
    maxSelect: number,
  ) => {
    setSelectedOptions(prev => {
      const exists = prev.some(
        o => o.groupName === groupName && o.optionName === optionName,
      );
      if (exists) {
        return prev.filter(
          o => !(o.groupName === groupName && o.optionName === optionName),
        );
      }
      const inGroup = prev.filter(o => o.groupName === groupName);
      if (maxSelect === 1) {
        return [
          ...prev.filter(o => o.groupName !== groupName),
          { groupName, optionName, priceDelta },
        ];
      }
      if (inGroup.length >= maxSelect) {
        toast({ title: `Máximo de ${maxSelect} opções neste grupo.` });
        return prev;
      }
      return [...prev, { groupName, optionName, priceDelta }];
    });
  };

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    const basePrice = getEffectivePrice(selectedVariant);
    const optionsDelta = selectedOptions.reduce((sum, o) => sum + Number(o.priceDelta || 0), 0);
    const unitPrice = basePrice + optionsDelta;
    const optKey = selectedOptions
      .map(o => `${o.groupName}:${o.optionName}`)
      .sort()
      .join('|');
    const cartKey = `${selectedVariant.id}__${optKey}`;

    setCart(prev => {
      const existing = prev.find(i => i.cartKey === cartKey);
      if (existing) {
        return prev.map(i =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + modalQty } : i,
        );
      }
      return [
        ...prev,
        {
          cartKey,
          product: selectedVariant,
          quantity: modalQty,
          unitPrice,
          selectedOptions: [...selectedOptions],
        },
      ];
    });

    toast({ title: 'Adicionado à sacola!', description: `${modalQty}x ${selectedVariant.name}` });
    setActiveGroup(null);
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart(prev =>
      prev
        .map(item =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter(item => item.quantity > 0),
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart],
  );
  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const shippingAmount = useMemo(() => {
    if (!data?.store || deliveryType === 'pickup') return 0;
    if (appliedCoupon?.freeShipping) return 0;
    if (shippingQuote && shippingQuote.deliveryType === deliveryType) {
      return Number(shippingQuote.fee || 0);
    }
    if (
      data.store.free_shipping_above &&
      data.store.free_shipping_above > 0 &&
      subtotal >= data.store.free_shipping_above
    ) {
      return 0;
    }
    if (deliveryType === 'shipping') {
      return Number(data.store.national_shipping_fee || 0);
    }
    return Number(data.store.local_delivery_fee ?? data.store.default_delivery_fee ?? 0);
  }, [data?.store, deliveryType, subtotal, appliedCoupon, shippingQuote]);

  // Quote dynamic distance-based or national shipping whenever delivery address, service, or subtotal changes
  useEffect(() => {
    if (!data?.store?.store_slug) return;
    if (deliveryType === 'pickup') {
      setShippingQuote(null);
      return;
    }
    const cleanZip = zipCode.replace(/\D/g, '');
    if (cleanZip.length !== 8 && !street.trim()) {
      setShippingQuote(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setQuotingShipping(true);
        const quote = await publicStoreApi.quoteShipping(data.store.store_slug, {
          subtotal,
          deliveryType,
          shippingServiceId: selectedShippingServiceId,
          address: {
            zipCode,
            street,
            number,
            neighborhood,
            city,
            state: stateUf,
          },
        });
        if (!cancelled) setShippingQuote(quote);
      } catch {
        if (!cancelled) setShippingQuote(null);
      } finally {
        if (!cancelled) setQuotingShipping(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    data?.store?.store_slug,
    deliveryType,
    selectedShippingServiceId,
    subtotal,
    zipCode,
    street,
    number,
    neighborhood,
    city,
    stateUf,
  ]);

  const discountAmount = appliedCoupon?.discountAmount || 0;
  const grandTotal = Math.max(0, subtotal - discountAmount + shippingAmount);

  const handleCepLookup = async (rawCep: string) => {
    setZipCode(rawCep);
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const json = await res.json();
      if (!json.erro) {
        setStreet(json.logradouro || '');
        setNeighborhood(json.bairro || '');
        setCity(json.localidade || '');
        setStateUf(json.uf || '');
      }
    } catch {
      // ignore offline CEP lookup failure
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      setValidatingCoupon(true);
      const res = await publicStoreApi.validateCoupon(slug, couponInput.trim(), subtotal);
      setAppliedCoupon({
        code: res.coupon.code,
        discountAmount: res.discountAmount,
        freeShipping: res.freeShipping,
      });
      toast({ title: `Cupom ${res.coupon.code} aplicado!` });
    } catch (err) {
      setAppliedCoupon(null);
      toast({
        title: 'Cupom inválido',
        description: err instanceof Error ? err.message : 'Verifique o código.',
        variant: 'destructive',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      toast({ title: 'Preencha seu nome e WhatsApp', variant: 'destructive' });
      return;
    }
    if (deliveryType !== 'pickup' && (!street.trim() || !number.trim())) {
      toast({ title: 'Informe rua e número para entrega', variant: 'destructive' });
      return;
    }

    try {
      setSubmitting(true);
      let cardToken: string | undefined;

      if (paymentMethod === 'card_online') {
        const pubKey = data?.store?.pagarme_public_key;
        if (!pubKey) {
          toast({ title: 'Pagamento com cartão indisponível', variant: 'destructive' });
          setSubmitting(false);
          return;
        }
        const cleanCard = cardNumber.replace(/\D/g, '');
        const [expMonthStr, expYearStr] = cardExpiry.split('/');
        const expMonth = parseInt(expMonthStr || '', 10);
        const expYearRaw = parseInt(expYearStr || '', 10);
        const expYear = expYearRaw < 100 ? 2000 + expYearRaw : expYearRaw;
        if (cleanCard.length < 13 || !cardHolder.trim() || !expMonth || !expYear || cardCvv.trim().length < 3) {
          toast({ title: 'Preencha todos os dados do cartão corretamente', variant: 'destructive' });
          setSubmitting(false);
          return;
        }
        const tokRes = await fetch(`https://api.pagar.me/core/v5/tokens?appId=${encodeURIComponent(pubKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'card',
            card: {
              number: cleanCard,
              holder_name: cardHolder.trim(),
              exp_month: expMonth,
              exp_year: expYear,
              cvv: cardCvv.trim(),
            },
          }),
        });
        const tokData = await tokRes.json().catch(() => ({}));
        if (!tokRes.ok || !tokData?.id) {
          throw new Error(tokData?.message || 'Dados do cartão inválidos.');
        }
        cardToken = tokData.id;
      }

      const res = await publicStoreApi.checkout(slug, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerDocument: cardDoc.replace(/\D/g, '') || null,
        deliveryType,
        shippingServiceId: deliveryType === 'shipping' ? selectedShippingServiceId : null,
        shippingAddress:
          deliveryType !== 'pickup'
            ? { zipCode, street, number, complement, neighborhood, city, state: stateUf }
            : null,
        paymentMethod,
        cardToken: cardToken || null,
        installments: paymentMethod === 'card_online' ? cardInstallments : 1,
        couponCode: appliedCoupon?.code || null,
        notes: notes.trim() || null,
        items: cart.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
          selectedOptions: item.selectedOptions,
        })),
      });

      setCart([]);
      setBagOpen(false);
      toast({
        title: `Pedido #${res.order.order_number} enviado!`,
        description: 'Você pode acompanhar o status em tempo real.',
      });
      navigate(
        customDomain
          ? `/pedido/${res.trackingToken}`
          : `/loja/${slug}/pedido/${res.trackingToken}`,
      );
    } catch (err) {
      toast({
        title: 'Não foi possível finalizar o pedido',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-3">
        <Store className="h-12 w-12 text-muted-foreground" />
        <h1 className="text-xl font-bold">Loja indisponível</h1>
        <p className="text-sm text-muted-foreground max-w-sm">{error}</p>
      </div>
    );
  }

  const { store, banners, categories, sections, optionGroups } = data;
  const brandColor = store.primary_color || '#EA1D2C';
  const showSectionsView = !search.trim() && !selectedCategoryId && sections.length > 0;

  const renderProductCard = (group: GroupedStoreProduct, compact = false) => (
    <div
      key={group.groupKey}
      onClick={() => openProductModal(group)}
      className={`group rounded-xl border bg-card overflow-hidden cursor-pointer hover:shadow-md transition-all flex flex-col ${
        compact ? 'w-44 shrink-0' : 'w-full'
      }`}
    >
      <div className={`relative bg-muted overflow-hidden ${compact ? 'h-36' : 'aspect-square'}`}>
        {group.image_url ? (
          <img
            src={resolveMediaUrl(group.image_url)}
            alt={group.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <ShoppingBag className="h-10 w-10" />
          </div>
        )}
        {group.hasPromo && (
          <Badge
            className="absolute top-2 left-2 text-[10px] text-white border-0"
            style={{ backgroundColor: brandColor }}
          >
            OFERTA
          </Badge>
        )}
        {group.variants.length > 1 && (
          <Badge variant="secondary" className="absolute bottom-2 left-2 text-[10px] bg-background/90">
            {group.variants.length} opções
          </Badge>
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
        <div>
          <h3 className="font-semibold text-sm line-clamp-2 leading-snug">{group.name}</h3>
          {group.description && !compact && (
            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{group.description}</p>
          )}
        </div>
        <div className="flex items-end justify-between gap-1 pt-1">
          <div>
            {group.originalPrice && (
              <p className="text-[11px] text-muted-foreground line-through">
                {formatCurrency(group.originalPrice)}
              </p>
            )}
            <p className="font-bold text-sm" style={{ color: brandColor }}>
              {group.variants.length > 1 ? 'A partir de ' : ''}
              {formatCurrency(group.minPrice)}
            </p>
          </div>
          <div
            className="h-7 w-7 rounded-full flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: brandColor }}
          >
            <Plus className="h-4 w-4" />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/20 pb-28">
      {/* Cover & Store Header */}
      <div className="bg-background border-b">
        {store.cover_url ? (
          <div className="h-36 sm:h-48 w-full overflow-hidden relative bg-muted">
            <img
              src={resolveMediaUrl(store.cover_url)}
              alt={store.store_name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          </div>
        ) : (
          <div
            className="h-24 w-full"
            style={{ background: `linear-gradient(135deg, ${brandColor}, #111827)` }}
          />
        )}

        <div className="max-w-5xl mx-auto px-4 pb-4">
          <div className="flex items-end gap-3 -mt-8 relative z-10">
            {store.logo_url ? (
              <img
                src={resolveMediaUrl(store.logo_url)}
                alt={store.store_name}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border-4 border-background shadow-md bg-background"
              />
            ) : (
              <div
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-4 border-background shadow-md flex items-center justify-center text-white font-bold text-2xl"
                style={{ backgroundColor: brandColor }}
              >
                {store.store_name.slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="pb-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold truncate">{store.store_name}</h1>
                <Badge
                  variant="outline"
                  className={
                    (store.is_currently_open ?? store.is_open_now)
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-destructive/40 bg-destructive/10 text-destructive'
                  }
                >
                  {(store.is_currently_open ?? store.is_open_now) ? 'Aberta agora' : 'Fechada no momento'}
                </Badge>
              </div>
              {store.bio_description && (
                <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 mt-0.5">
                  {store.bio_description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground mt-3">
            {store.estimated_delivery_time && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {store.estimated_delivery_time}
              </span>
            )}
            {store.min_order_value > 0 && (
              <span>Pedido mín: {formatCurrency(store.min_order_value)}</span>
            )}
            {store.free_shipping_above && store.free_shipping_above > 0 && (
              <span className="flex items-center gap-1 text-emerald-700 font-medium">
                <Truck className="h-3.5 w-3.5" />
                Frete grátis acima de {formatCurrency(store.free_shipping_above)}
              </span>
            )}
          </div>

          {/* Search bar */}
          <div className="relative mt-4">
            <Search className="h-4 w-4 absolute left-3.5 top-3 text-muted-foreground" />
            <Input
              className="pl-10 h-10 rounded-full bg-muted/50 border-0 focus-visible:ring-1"
              placeholder={`Buscar em ${store.store_name}...`}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {/* Banners Carousel */}
        {banners.length > 0 && !search.trim() && (
          <div className="relative rounded-2xl overflow-hidden shadow-sm h-40 sm:h-56 bg-muted">
            <img
              src={resolveMediaUrl(banners[bannerIdx]?.image_url)}
              alt={banners[bannerIdx]?.title || 'Banner'}
              className="w-full h-full object-cover"
            />
            {(banners[bannerIdx]?.title || banners[bannerIdx]?.subtitle) && (
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent p-5 flex flex-col justify-end text-white">
                {banners[bannerIdx]?.title && (
                  <h2 className="text-lg sm:text-2xl font-bold">{banners[bannerIdx].title}</h2>
                )}
                {banners[bannerIdx]?.subtitle && (
                  <p className="text-xs sm:text-sm text-white/90 mt-0.5 max-w-md">
                    {banners[bannerIdx].subtitle}
                  </p>
                )}
              </div>
            )}
            {banners.length > 1 && (
              <div className="absolute bottom-2.5 right-3 flex gap-1.5">
                {banners.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBannerIdx(i)}
                    className={`h-2 rounded-full transition-all ${
                      i === bannerIdx ? 'w-6 bg-white' : 'w-2 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Visual Categories Chips (iFood style) */}
        {categories.length > 0 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className={`flex flex-col items-center gap-1.5 shrink-0 px-2 py-1 rounded-xl transition-colors ${
                selectedCategoryId === null ? 'font-bold' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <div
                className="h-14 w-14 rounded-2xl flex items-center justify-center border-2"
                style={{
                  borderColor: selectedCategoryId === null ? brandColor : 'transparent',
                  backgroundColor: selectedCategoryId === null ? `${brandColor}15` : '#f4f4f5',
                }}
              >
                <Sparkles className="h-5 w-5" style={{ color: brandColor }} />
              </div>
              <span className="text-xs">Todos</span>
            </button>

            {categories.map(cat => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(active ? null : cat.id)}
                  className={`flex flex-col items-center gap-1.5 shrink-0 px-2 py-1 rounded-xl transition-colors ${
                    active ? 'font-bold' : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <div
                    className="h-14 w-14 rounded-2xl overflow-hidden border-2 bg-muted flex items-center justify-center"
                    style={{ borderColor: active ? brandColor : 'transparent' }}
                  >
                    {cat.icon_or_image_url ? (
                      <img
                        src={resolveMediaUrl(cat.icon_or_image_url)}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Tag className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <span className="text-xs max-w-[76px] truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Dynamic Sections */}
        {showSectionsView ? (
          <div className="space-y-8">
            {sections.map(sec => {
              const items = resolveSectionProducts(sec, groupedProducts);
              if (items.length === 0) return null;
              return (
                <section key={sec.id} className="space-y-3">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">{sec.title}</h2>
                    {sec.subtitle && (
                      <p className="text-xs text-muted-foreground">{sec.subtitle}</p>
                    )}
                  </div>
                  {sec.layout_type === 'horizontal_carousel' ? (
                    <div className="flex gap-3 overflow-x-auto pb-2">
                      {items.map(g => renderProductCard(g, true))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {items.map(g => renderProductCard(g, false))}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Full Catalog below sections */}
            <section className="space-y-3 pt-2">
              <h2 className="text-lg font-bold tracking-tight">Catálogo Completo</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {groupedProducts.map(g => renderProductCard(g, false))}
              </div>
            </section>
          </div>
        ) : (
          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight">
              {selectedCategoryId
                ? categories.find(c => c.id === selectedCategoryId)?.name || 'Produtos'
                : search.trim()
                  ? `Resultados para "${search}"`
                  : 'Catálogo'}
            </h2>
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">
                Nenhum produto encontrado.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredProducts.map(g => renderProductCard(g, false))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Floating Bottom Bag Bar (iFood style) */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 inset-x-0 px-4 z-30 pointer-events-none">
          <div className="max-w-xl mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                setCheckoutStep('bag');
                setBagOpen(true);
              }}
              className="w-full h-14 rounded-2xl shadow-xl px-5 text-white flex items-center justify-between font-semibold transition-transform active:scale-[0.99]"
              style={{ backgroundColor: brandColor }}
            >
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">
                  {totalItems}
                </div>
                <span>Ver Sacola</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>{formatCurrency(subtotal)}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Product Variant & Add-ons Modal */}
      <Dialog open={!!activeGroup} onOpenChange={open => !open && setActiveGroup(null)}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0 overflow-hidden">
          {activeGroup && selectedVariant && (
            <>
              {selectedVariant.image_url || activeGroup.image_url ? (
                <div className="h-56 w-full bg-muted overflow-hidden shrink-0">
                  <img
                    src={resolveMediaUrl(selectedVariant.image_url || activeGroup.image_url)}
                    alt={activeGroup.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <DialogHeader className="text-left">
                  <DialogTitle>{activeGroup.name}</DialogTitle>
                  {activeGroup.description && (
                    <DialogDescription>{activeGroup.description}</DialogDescription>
                  )}
                </DialogHeader>

                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold" style={{ color: brandColor }}>
                    {formatCurrency(getEffectivePrice(selectedVariant))}
                  </span>
                  {selectedVariant.promotional_price &&
                    selectedVariant.promotional_price < selectedVariant.sale_price && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatCurrency(selectedVariant.sale_price)}
                      </span>
                    )}
                </div>

                {/* Variant Picker (Size / Volume / Color) */}
                {activeGroup.variants.length > 1 && (
                  <div className="space-y-2">
                    <Label className="text-xs uppercase text-muted-foreground font-semibold">
                      Escolha a opção / tamanho
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {activeGroup.variants.map(v => {
                        const isSelected = v.id === selectedVariant.id;
                        const outOfStock = v.current_stock <= 0;
                        const label =
                          [v.size_or_variant, v.color].filter(Boolean).join(' • ') || v.name;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => setSelectedVariant(v)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all ${
                              outOfStock
                                ? 'opacity-40 line-through cursor-not-allowed'
                                : isSelected
                                  ? 'text-white border-transparent'
                                  : 'bg-background hover:bg-muted'
                            }`}
                            style={isSelected ? { backgroundColor: brandColor } : undefined}
                          >
                            {v.color && (
                              <span
                                className="h-3 w-3 rounded-full border border-black/20"
                                style={{ backgroundColor: getColorHex(v.color) }}
                              />
                            )}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Option Groups (Gift Wrap / Add-ons) */}
                {optionGroups.map(og => (
                  <div key={og.id} className="space-y-2 pt-2 border-t">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-sm">{og.name}</p>
                        {og.description && (
                          <p className="text-xs text-muted-foreground">{og.description}</p>
                        )}
                      </div>
                      <Badge variant="secondary" className="text-[10px]">
                        {og.is_required ? 'Obrigatório' : `Até ${og.max_select}`}
                      </Badge>
                    </div>
                    <div className="space-y-1.5">
                      {og.options.map(opt => {
                        const checked = selectedOptions.some(
                          s => s.groupName === og.name && s.optionName === opt.name,
                        );
                        return (
                          <button
                            key={opt.id || opt.name}
                            type="button"
                            onClick={() =>
                              toggleOptionChoice(og.name, opt.name, opt.price_delta, og.max_select)
                            }
                            className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between text-sm transition-colors ${
                              checked ? 'border-primary bg-primary/5' : 'hover:bg-muted/40'
                            }`}
                          >
                            <span>{opt.name}</span>
                            <span className="flex items-center gap-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                {opt.price_delta > 0
                                  ? `+ ${formatCurrency(opt.price_delta)}`
                                  : 'Grátis'}
                              </span>
                              <span
                                className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                                  checked ? 'text-white border-transparent' : ''
                                }`}
                                style={checked ? { backgroundColor: brandColor } : undefined}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter className="p-4 border-t bg-background flex-row items-center justify-between gap-3">
                <div className="flex items-center border rounded-lg">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9"
                    onClick={() => setModalQty(q => Math.max(1, q - 1))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-semibold text-sm">{modalQty}</span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9"
                    onClick={() =>
                      setModalQty(q =>
                        Math.min(Math.max(1, selectedVariant.current_stock), q + 1),
                      )
                    }
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                <Button
                  type="button"
                  disabled={!(store.is_currently_open ?? store.is_open_now ?? true) || selectedVariant.current_stock <= 0}
                  onClick={handleAddToCart}
                  className="flex-1 text-white"
                  style={{ backgroundColor: brandColor }}
                >
                  {selectedVariant.current_stock <= 0
                    ? 'Esgotado'
                    : !(store.is_currently_open ?? store.is_open_now ?? true)
                      ? 'Loja fechada no momento'
                      : `Adicionar • ${formatCurrency(
                          (getEffectivePrice(selectedVariant) +
                            selectedOptions.reduce((s, o) => s + o.priceDelta, 0)) *
                            modalQty,
                        )}`}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Bag & Checkout Drawer */}
      <Sheet open={bagOpen} onOpenChange={setBagOpen}>
        <SheetContent className="w-full sm:max-w-md flex flex-col p-0">
          <SheetHeader className="p-5 border-b">
            <SheetTitle>
              {checkoutStep === 'bag' ? 'Sua Sacola' : 'Finalizar Pedido'}
            </SheetTitle>
          </SheetHeader>

          {checkoutStep === 'bag' ? (
            <>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {cart.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-12">
                    Sua sacola está vazia.
                  </p>
                ) : (
                  cart.map(item => (
                    <div key={item.cartKey} className="flex gap-3 border-b pb-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{item.product.name}</p>
                        {(item.product.size_or_variant || item.product.color) && (
                          <p className="text-xs text-muted-foreground">
                            {[item.product.size_or_variant, item.product.color]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        )}
                        {item.selectedOptions.length > 0 && (
                          <p className="text-xs text-primary">
                            + {item.selectedOptions.map(o => o.optionName).join(', ')}
                          </p>
                        )}
                        <p className="text-sm font-bold mt-1">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 self-start">
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          onClick={() => updateCartQty(item.cartKey, -1)}
                        >
                          {item.quantity === 1 ? (
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <span className="w-6 text-center text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          onClick={() => updateCartQty(item.cartKey, 1)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}

                {/* Coupon */}
                {cart.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <Label className="text-xs">Tem cupom de desconto?</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Digite o código"
                        value={couponInput}
                        onChange={e => setCouponInput(e.target.value.toUpperCase())}
                        className="font-mono uppercase"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={validatingCoupon}
                        onClick={handleApplyCoupon}
                      >
                        Aplicar
                      </Button>
                    </div>
                    {appliedCoupon && (
                      <p className="text-xs text-emerald-600 font-medium">
                        Cupom {appliedCoupon.code} aplicado!
                      </p>
                    )}
                  </div>
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-5 border-t space-y-3 bg-background">
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Desconto</span>
                        <span>-{formatCurrency(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-base pt-1">
                      <span>Total previsto</span>
                      <span>{formatCurrency(grandTotal)}</span>
                    </div>
                  </div>
                  <Button
                    className="w-full h-11 text-white"
                    style={{ backgroundColor: brandColor }}
                    onClick={() => setCheckoutStep('checkout')}
                  >
                    Continuar para Entrega & Pagamento
                  </Button>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="space-y-2">
                  <Label>Seu Nome *</Label>
                  <Input
                    required
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="Ex: Maria Oliveira"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Seu WhatsApp *</Label>
                  <Input
                    required
                    value={customerPhone}
                    onChange={e => setCustomerPhone(e.target.value)}
                    placeholder="(11) 99999-8888"
                  />
                </div>

                {/* Delivery Type */}
                <div className="space-y-2">
                  <Label>Como deseja receber?</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(store.enable_local_delivery ?? store.local_delivery_enabled) && (
                      <button
                        type="button"
                        onClick={() => setDeliveryType('local_delivery')}
                        className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 ${
                          deliveryType === 'local_delivery'
                            ? 'border-primary bg-primary/5 text-primary'
                            : ''
                        }`}
                      >
                        <Truck className="h-4 w-4" />
                        <span>
                          Entrega Local ({quotingShipping && deliveryType === 'local_delivery' ? '...' : deliveryType === 'local_delivery' && shippingAmount === 0 ? 'Grátis' : deliveryType === 'local_delivery' ? formatCurrency(shippingAmount) : formatCurrency(Number(store.local_delivery_fee ?? store.default_delivery_fee ?? 0))})
                        </span>
                      </button>
                    )}
                    {(store.enable_shipping ?? store.shipping_enabled) && (
                      <button
                        type="button"
                        onClick={() => setDeliveryType('shipping')}
                        className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 ${
                          deliveryType === 'shipping'
                            ? 'border-primary bg-primary/5 text-primary'
                            : ''
                        }`}
                      >
                        <Package className="h-4 w-4" />
                        <span>
                          Correios / Envio ({quotingShipping && deliveryType === 'shipping' ? '...' : deliveryType === 'shipping' && shippingAmount === 0 ? 'Grátis' : deliveryType === 'shipping' ? formatCurrency(shippingAmount) : store.national_shipping_fee ? formatCurrency(Number(store.national_shipping_fee)) : 'Calcular'})
                        </span>
                      </button>
                    )}
                    {(store.enable_pickup ?? store.pickup_enabled) && (
                      <button
                        type="button"
                        onClick={() => setDeliveryType('pickup')}
                        className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 ${
                          deliveryType === 'pickup'
                            ? 'border-primary bg-primary/5 text-primary'
                            : ''
                        }`}
                      >
                        <MapPin className="h-4 w-4" />
                        Retirar na Loja (Grátis)
                      </button>
                    )}
                  </div>
                </div>

                {deliveryType === 'pickup' && (store.store_address || store.address_display) && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
                    <p className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      Endereço para Retirada na Loja
                    </p>
                    <p className="text-emerald-700 dark:text-emerald-400">
                      {store.store_address || store.address_display}
                    </p>
                  </div>
                )}

                {deliveryType !== 'pickup' && (
                  <div className="space-y-2.5 p-3 rounded-lg bg-muted/40 border">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">CEP *</Label>
                        <Input
                          value={zipCode}
                          onChange={e => handleCepLookup(e.target.value)}
                          placeholder="00000-000"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Número *</Label>
                        <Input
                          required
                          value={number}
                          onChange={e => setNumber(e.target.value)}
                          placeholder="123"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Rua / Avenida *</Label>
                      <Input
                        required
                        value={street}
                        onChange={e => setStreet(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Bairro</Label>
                        <Input
                          value={neighborhood}
                          onChange={e => setNeighborhood(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Complemento</Label>
                        <Input
                          value={complement}
                          onChange={e => setComplement(e.target.value)}
                          placeholder="Apto, bloco..."
                        />
                      </div>
                    </div>
                    {deliveryType === 'shipping' && (
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2 space-y-1">
                          <Label className="text-xs">Cidade *</Label>
                          <Input
                            required
                            value={city}
                            onChange={e => setCity(e.target.value)}
                            placeholder="Cidade"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">UF *</Label>
                          <Input
                            required
                            maxLength={2}
                            value={stateUf}
                            onChange={e => setStateUf(e.target.value.toUpperCase())}
                            placeholder="SP"
                          />
                        </div>
                      </div>
                    )}

                    {deliveryType === 'shipping' && shippingQuote?.carrierOptions && shippingQuote.carrierOptions.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <Label className="text-xs font-semibold">Escolha a modalidade de envio:</Label>
                        <div className="space-y-1.5">
                          {shippingQuote.carrierOptions.map(opt => {
                            const active = (shippingQuote.selectedService?.id || selectedShippingServiceId) === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setSelectedShippingServiceId(opt.id)}
                                className={`w-full p-2.5 rounded-md border text-xs flex items-center justify-between text-left ${
                                  active ? 'border-primary bg-primary/5 font-semibold' : 'bg-background'
                                }`}
                              >
                                <span>
                                  {opt.company} — {opt.name}
                                  {opt.deliveryDays ? ` (${opt.deliveryDays} dias úteis)` : store.national_shipping_days ? ` (${store.national_shipping_days})` : ''}
                                </span>
                                <span>{shippingAmount === 0 && active ? 'Grátis' : formatCurrency(opt.price)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {shippingQuote && (
                      <div
                        className={`p-2.5 rounded-md text-xs border ${
                          shippingQuote.allowed
                            ? 'bg-background border-border text-foreground'
                            : 'bg-destructive/10 border-destructive/30 text-destructive'
                        }`}
                      >
                        {shippingQuote.allowed ? (
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              {deliveryType === 'shipping'
                                ? `📦 ${shippingQuote.selectedService?.name || 'Envio Nacional'}${shippingQuote.estimatedDays ? ` (${shippingQuote.estimatedDays})` : ''}`
                                : shippingQuote.distanceKm !== null
                                  ? `📍 Distância: ${shippingQuote.distanceKm.toFixed(1)} km${shippingQuote.estimatedMinutes ? ` (~${shippingQuote.estimatedMinutes} min)` : ''}`
                                  : '🚚 Entrega local'}
                            </span>
                            <span className="font-semibold">
                              {shippingAmount === 0 ? 'Frete Grátis' : formatCurrency(shippingAmount)}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <p className="font-medium">{shippingQuote.message}</p>
                            {shippingQuote.reason === 'OUT_OF_RADIUS' && (
                              <div className="flex flex-wrap gap-2">
                                {(store.enable_shipping ?? store.shipping_enabled) && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="default"
                                    className="h-7 text-xs"
                                    onClick={() => setDeliveryType('shipping')}
                                  >
                                    Enviar por Correios / Transportadora
                                  </Button>
                                )}
                                {(store.enable_pickup ?? store.pickup_enabled) && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() => setDeliveryType('pickup')}
                                  >
                                    Trocar para Retirada na Loja
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Payment Method */}
                <div className="space-y-2">
                  <Label>Forma de Pagamento</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {store.accept_pix && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('pix')}
                        className={`p-2.5 rounded-lg border text-xs font-medium ${
                          paymentMethod === 'pix' ? 'border-primary bg-primary/5 text-primary' : ''
                        }`}
                      >
                        PIX
                      </button>
                    )}
                    {store.accept_card_online && Boolean(store.pagarme_public_key) && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('card_online')}
                        className={`p-2.5 rounded-lg border text-xs font-medium ${
                          paymentMethod === 'card_online' ? 'border-primary bg-primary/5 text-primary' : ''
                        }`}
                      >
                        Cartão Online
                      </button>
                    )}
                    {(store.accept_pay_on_delivery ??
                      store.accept_card_on_delivery ??
                      store.accept_cash_on_delivery) && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('pay_on_delivery')}
                        className={`p-2.5 rounded-lg border text-xs font-medium ${
                          paymentMethod === 'pay_on_delivery'
                            ? 'border-primary bg-primary/5 text-primary'
                            : ''
                        }`}
                      >
                        Na Entrega
                      </button>
                    )}
                    {store.accept_whatsapp_checkout && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('whatsapp')}
                        className={`p-2.5 rounded-lg border text-xs font-medium ${
                          paymentMethod === 'whatsapp'
                            ? 'border-primary bg-primary/5 text-primary'
                            : ''
                        }`}
                      >
                        WhatsApp
                      </button>
                    )}
                  </div>

                  {paymentMethod === 'card_online' && (
                    <div className="p-3 rounded-lg bg-muted/40 border space-y-2.5 mt-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Número do Cartão *</Label>
                        <Input
                          value={cardNumber}
                          onChange={e =>
                            setCardNumber(
                              e.target.value
                                .replace(/\D/g, '')
                                .replace(/(\d{4})(?=\d)/g, '$1 ')
                                .slice(0, 19),
                            )
                          }
                          placeholder="0000 0000 0000 0000"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Nome Impresso no Cartão *</Label>
                        <Input
                          value={cardHolder}
                          onChange={e => setCardHolder(e.target.value.toUpperCase())}
                          placeholder="NOME COMO NO CARTÃO"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Validade *</Label>
                          <Input
                            value={cardExpiry}
                            onChange={e =>
                              setCardExpiry(
                                e.target.value
                                  .replace(/\D/g, '')
                                  .replace(/^(\d{2})(\d)/, '$1/$2')
                                  .slice(0, 5),
                              )
                            }
                            placeholder="MM/AA"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">CVV *</Label>
                          <Input
                            value={cardCvv}
                            onChange={e => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="123"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">CPF/CNPJ</Label>
                          <Input
                            value={cardDoc}
                            onChange={e => setCardDoc(e.target.value.replace(/\D/g, '').slice(0, 14))}
                            placeholder="Opcional"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Parcelamento</Label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {Array.from(
                            { length: Math.max(1, Math.min(12, store.pagarme_max_installments || 6)) },
                            (_, i) => i + 1,
                          ).map(n => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setCardInstallments(n)}
                              className={`py-1.5 px-2 rounded border text-[11px] font-medium ${
                                cardInstallments === n
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'bg-background'
                              }`}
                            >
                              {n}x {formatCurrency(grandTotal / n)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Observações (Opcional)</Label>
                  <Textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Ex: Entregar na portaria, mensagem do cartão..."
                  />
                </div>
              </div>

              <div className="p-5 border-t space-y-2.5 bg-background">
                <div className="flex justify-between font-bold text-base">
                  <span>Total a Pagar</span>
                  <span>{formatCurrency(grandTotal)}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCheckoutStep('bag')}
                  >
                    Voltar
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Confirmar Pedido'
                    )}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default PublicStore;
