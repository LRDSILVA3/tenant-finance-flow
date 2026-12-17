import { api, getBackendOrigin, getWsUrl, AUTH_TOKEN_STORAGE_KEY } from '@/services/api';
import { compressImage } from '@/utils/imageUpload';

export interface DeliveryRadiusTier {
  max_km: number;
  fee: number;
  min_order_amount?: number;
  estimated_minutes?: number;
}

export interface ShippingCarrierOption {
  id: string;
  name: string;
  company: string;
  price: number;
  deliveryDays: number | null;
}

export interface ShippingQuoteResult {
  allowed: boolean;
  reason?: 'PICKUP_DISABLED' | 'DELIVERY_DISABLED' | 'SHIPPING_DISABLED' | 'OUT_OF_RADIUS' | 'MIN_ORDER_NOT_MET' | 'ADDRESS_NOT_FOUND';
  message?: string;
  deliveryType: 'pickup' | 'local_delivery' | 'shipping';
  fee: number;
  distanceKm: number | null;
  distanceSource?: 'osrm' | 'haversine' | null;
  estimatedMinutes: number | null;
  estimatedDays?: string | null;
  maxRadiusKm: number;
  minOrderAmount: number;
  meetsMinOrder: boolean;
  freeShippingAbove: number | null;
  freeShippingRemaining: number | null;
  pickupAddress?: string | null;
  customerLat?: number | null;
  customerLng?: number | null;
  carrierOptions?: ShippingCarrierOption[];
  selectedService?: ShippingCarrierOption | null;
}

export interface StoreSettings {
  id?: string;
  client_id?: string;
  is_enabled: boolean;
  store_slug: string;
  custom_domain?: string | null;
  store_name: string;
  bio_description?: string | null;
  segment_label?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  primary_color: string;
  accent_color?: string | null;
  whatsapp_number?: string | null;
  instagram_handle?: string | null;
  address_display?: string | null;
  store_cep?: string | null;
  store_address?: string | null;
  store_lat?: number | null;
  store_lng?: number | null;
  max_delivery_radius_km?: number;
  delivery_pricing_mode?: 'fixed' | 'per_km' | 'tiers';
  delivery_base_fee?: number;
  delivery_fee_per_km?: number;
  min_delivery_order_amount?: number;
  delivery_radius_tiers?: DeliveryRadiusTier[];
  estimated_delivery_time?: string | null;
  min_order_value: number;
  min_order_amount?: number;
  default_delivery_fee: number;
  local_delivery_fee?: number;
  free_shipping_above?: number | null;
  pickup_enabled: boolean;
  enable_pickup?: boolean;
  local_delivery_enabled: boolean;
  enable_local_delivery?: boolean;
  shipping_enabled: boolean;
  enable_shipping?: boolean;
  national_shipping_fee?: number;
  national_shipping_days?: string | null;
  melhor_envio_token?: string | null;
  melhor_envio_sandbox?: boolean;
  has_melhor_envio?: boolean;
  default_package_weight_kg?: number;
  default_package_height_cm?: number;
  default_package_width_cm?: number;
  default_package_length_cm?: number;
  accept_pix: boolean;
  accept_pay_on_delivery?: boolean;
  accept_card_online?: boolean;
  pagarme_public_key?: string | null;
  pagarme_secret_key?: string | null;
  pagarme_max_installments?: number;
  has_pagarme_online?: boolean;
  accept_card_on_delivery: boolean;
  accept_cash_on_delivery: boolean;
  accept_whatsapp_checkout: boolean;
  pix_key?: string | null;
  is_currently_open?: boolean;
  is_open_now?: boolean;
  auto_deduct_stock_on_order: boolean;
}

export interface StoreBanner {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  image_url: string;
  cta_label?: string | null;
  link_type: 'none' | 'category' | 'product' | 'section' | 'external_url';
  link_target?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  icon_or_image_url?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface StoreSection {
  id: string;
  title: string;
  subtitle?: string | null;
  layout_type: 'horizontal_carousel' | 'grid_2col' | 'highlight_banner';
  source_type: 'manual' | 'featured' | 'on_sale' | 'newest' | 'category';
  category_id?: string | null;
  sort_order: number;
  is_active: boolean;
  product_ids?: string[];
}

export interface ProductOption {
  id?: string;
  name: string;
  price_delta: number;
  sort_order?: number;
  is_active?: boolean;
}

export interface ProductOptionGroup {
  id: string;
  name: string;
  description?: string | null;
  min_select: number;
  max_select: number;
  is_required: boolean;
  applies_to_all_products: boolean;
  product_ids?: string[];
  sort_order: number;
  is_active: boolean;
  options: ProductOption[];
}

export interface StoreCoupon {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed' | 'free_shipping';
  discount_value: number;
  min_order_amount: number;
  max_uses?: number | null;
  current_uses: number;
  expires_at?: string | null;
  is_active: boolean;
}

export interface StoreProduct {
  id: string;
  sku?: string | null;
  name: string;
  description?: string | null;
  category?: string | null;
  unit?: string | null;
  size_or_variant?: string | null;
  color?: string | null;
  image_url?: string | null;
  store_images?: string[];
  variant_group_key?: string | null;
  store_category_id?: string | null;
  sale_price: number;
  promotional_price?: number | null;
  current_stock: number;
  show_in_store?: boolean;
  store_featured?: boolean;
}

export interface StoreOnlineOrder {
  id: string;
  order_number: string;
  status: string;
  fulfillment_status: string;
  payment_status?: string;
  delivery_type: 'pickup' | 'local_delivery' | 'shipping';
  payment_method: string;
  pix_copy_paste?: string | null;
  pix_qr_code?: string | null;
  subtotal?: number;
  discount_amount?: number;
  shipping_amount?: number;
  total_amount: number;
  coupon_code?: string | null;
  tracking_token?: string | null;
  customer_snapshot?: {
    name?: string;
    phone?: string;
    email?: string | null;
    document?: string | null;
  } | null;
  shipping_address?: {
    zipCode?: string;
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    reference?: string;
  } | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  items?: Array<{
    id?: string;
    product_id: string;
    product_name?: string;
    name?: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    size_or_variant?: string | null;
    color?: string | null;
    selected_options?: Array<{
      groupName: string;
      optionName: string;
      priceDelta: number;
    }>;
  }>;
}

export interface PublicStorefrontPayload {
  store: StoreSettings;
  banners: StoreBanner[];
  categories: StoreCategory[];
  sections: StoreSection[];
  products: StoreProduct[];
  optionGroups: ProductOptionGroup[];
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const origin = getBackendOrigin();
  if (!origin) return url;
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

export async function uploadStoreAsset(
  file: File,
  clientId: string,
  maxWidth = 1400,
  maxHeight = 900,
): Promise<{ publicUrl: string; error?: string }> {
  try {
    const { blob, dataUrl } = await compressImage(file, maxWidth, maxHeight, 0.85);
    const fileName = `${Date.now()}_store.webp`;
    const formData = new FormData();
    formData.append('file', blob, fileName);

    try {
      const res = await api.post<{ url?: string; publicUrl?: string }>(
        '/uploads/store',
        formData,
        { clientId },
      );
      const rawUrl = res?.url || res?.publicUrl;
      if (rawUrl) {
        return { publicUrl: resolveMediaUrl(rawUrl) };
      }
    } catch {
      return { publicUrl: dataUrl };
    }
    return { publicUrl: dataUrl };
  } catch (err: unknown) {
    return {
      publicUrl: '',
      error: err instanceof Error ? err.message : 'Erro ao processar imagem.',
    };
  }
}

export const storeAdminApi = {
  getSettings: (clientId: string) =>
    api.get<{ settings: StoreSettings | null }>('/store/settings', { clientId }),
  saveSettings: (clientId: string, body: Partial<StoreSettings>) =>
    api.put<{ settings: StoreSettings }>('/store/settings', body, { clientId }),
  geocodeAddress: (
    clientId: string,
    address: {
      zipCode?: string;
      street?: string;
      number?: string;
      city?: string;
      state?: string;
      query?: string;
    },
  ) =>
    api.post<{ lat: number; lng: number; displayName?: string; provider: string }>(
      '/store/geocode',
      address,
      { clientId },
    ),

  listBanners: (clientId: string) =>
    api.get<{ banners: StoreBanner[] }>('/store/banners', { clientId }),
  createBanner: (clientId: string, body: Partial<StoreBanner>) =>
    api.post<{ banner: StoreBanner }>('/store/banners', body, { clientId }),
  updateBanner: (clientId: string, id: string, body: Partial<StoreBanner>) =>
    api.put<{ banner: StoreBanner }>(`/store/banners/${id}`, body, { clientId }),
  deleteBanner: (clientId: string, id: string) =>
    api.delete<void>(`/store/banners/${id}`, { clientId }),

  listCategories: (clientId: string) =>
    api.get<{ categories: StoreCategory[] }>('/store/categories', { clientId }),
  createCategory: (clientId: string, body: Partial<StoreCategory>) =>
    api.post<{ category: StoreCategory }>('/store/categories', body, { clientId }),
  updateCategory: (clientId: string, id: string, body: Partial<StoreCategory>) =>
    api.put<{ category: StoreCategory }>(`/store/categories/${id}`, body, { clientId }),
  deleteCategory: (clientId: string, id: string) =>
    api.delete<void>(`/store/categories/${id}`, { clientId }),

  listSections: (clientId: string) =>
    api.get<{ sections: StoreSection[] }>('/store/sections', { clientId }),
  createSection: (clientId: string, body: Partial<StoreSection>) =>
    api.post<{ section: StoreSection }>('/store/sections', body, { clientId }),
  updateSection: (clientId: string, id: string, body: Partial<StoreSection>) =>
    api.put<{ section: StoreSection }>(`/store/sections/${id}`, body, { clientId }),
  deleteSection: (clientId: string, id: string) =>
    api.delete<void>(`/store/sections/${id}`, { clientId }),

  listOptionGroups: (clientId: string) =>
    api.get<{ optionGroups: ProductOptionGroup[] }>('/store/option-groups', { clientId }),
  createOptionGroup: (clientId: string, body: Partial<ProductOptionGroup>) =>
    api.post<{ optionGroup: ProductOptionGroup }>('/store/option-groups', body, { clientId }),
  updateOptionGroup: (clientId: string, id: string, body: Partial<ProductOptionGroup>) =>
    api.put<{ optionGroup: ProductOptionGroup }>(`/store/option-groups/${id}`, body, { clientId }),
  deleteOptionGroup: (clientId: string, id: string) =>
    api.delete<void>(`/store/option-groups/${id}`, { clientId }),

  listCoupons: (clientId: string) =>
    api.get<{ coupons: StoreCoupon[] }>('/store/coupons', { clientId }),
  createCoupon: (clientId: string, body: Partial<StoreCoupon>) =>
    api.post<{ coupon: StoreCoupon }>('/store/coupons', body, { clientId }),
  deleteCoupon: (clientId: string, id: string) =>
    api.delete<void>(`/store/coupons/${id}`, { clientId }),

  listProducts: (clientId: string) =>
    api.get<{ products: StoreProduct[] }>('/catalog/products', { clientId }),
  updateProductStoreFields: (
    clientId: string,
    productId: string,
    updates: Partial<StoreProduct>,
  ) => api.put<{ product: StoreProduct }>(`/catalog/products/${productId}`, updates, { clientId }),

  listOnlineOrders: (clientId: string) =>
    api.get<{ orders: StoreOnlineOrder[] }>('/store/orders', { clientId }),
  updateFulfillment: (
    clientId: string,
    orderId: string,
    fulfillmentStatus: string,
    paymentStatus?: 'pending' | 'paid',
  ) =>
    api.patch<{ order: StoreOnlineOrder }>(
      `/store/orders/${orderId}/fulfillment`,
      { fulfillmentStatus, paymentStatus },
      { clientId },
    ),
};

export const publicStoreApi = {
  listHubStores: (search?: string, segment?: string) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (segment) params.set('segment', segment);
    const qs = params.toString();
    return api.get<{ stores: StoreSettings[] }>(`/public/stores${qs ? `?${qs}` : ''}`, {
      skipAuth: true,
    });
  },
  getStorefront: (slug: string) =>
    api.get<PublicStorefrontPayload>(`/public/store/${encodeURIComponent(slug)}`, {
      skipAuth: true,
    }),
  getStorefrontByDomain: (host: string) =>
    api.get<PublicStorefrontPayload>(
      `/public/store-by-domain?host=${encodeURIComponent(host)}`,
      { skipAuth: true },
    ),
  validateCoupon: (slug: string, code: string, subtotal: number) =>
    api.post<{
      valid: boolean;
      coupon: StoreCoupon;
      discountAmount: number;
      freeShipping: boolean;
    }>(
      `/public/store/${encodeURIComponent(slug)}/validate-coupon`,
      { code, subtotal },
      { skipAuth: true },
    ),
  quoteShipping: (
    slug: string,
    payload: {
      subtotal: number;
      deliveryType: 'pickup' | 'local_delivery' | 'shipping';
      address?: StoreOnlineOrder['shipping_address'];
      lat?: number | null;
      lng?: number | null;
      shippingServiceId?: string | null;
    },
  ) =>
    api.post<ShippingQuoteResult>(
      `/public/store/${encodeURIComponent(slug)}/shipping-quote`,
      payload,
      { skipAuth: true },
    ),
  checkout: (
    slug: string,
    payload: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string | null;
      customerDocument?: string | null;
      deliveryType: 'pickup' | 'local_delivery' | 'shipping';
      shippingServiceId?: string | null;
      shippingAddress?: StoreOnlineOrder['shipping_address'];
      paymentMethod: 'pix' | 'pay_on_delivery' | 'whatsapp' | 'card' | 'card_online';
      cardToken?: string | null;
      installments?: number;
      customerDocument?: string | null;
      couponCode?: string | null;
      notes?: string | null;
      items: Array<{
        productId: string;
        quantity: number;
        selectedOptions?: Array<{
          groupName: string;
          optionName: string;
          priceDelta: number;
        }>;
      }>;
    },
  ) =>
    api.post<{
      order: StoreOnlineOrder;
      items: unknown[];
      trackingToken: string;
      store: {
        name: string;
        slug: string;
        whatsappNumber?: string | null;
        pixKey?: string | null;
      };
    }>(`/public/store/${encodeURIComponent(slug)}/checkout`, payload, { skipAuth: true }),
  trackOrder: (slug: string, trackingToken: string) =>
    api.get<{
      order: StoreOnlineOrder;
      items: StoreOnlineOrder['items'];
      store: {
        store_name: string;
        store_slug: string;
        logo_url?: string | null;
        primary_color: string;
        whatsapp_number?: string | null;
        estimated_delivery_time?: string | null;
        pix_key?: string | null;
      };
    }>(
      `/public/store/${encodeURIComponent(slug)}/orders/${encodeURIComponent(trackingToken)}`,
      { skipAuth: true },
    ),
};

/**
 * Subscribes to a backend WebSocket channel (e.g. `store_orders:<clientId>` or `store_order:<trackingToken>`).
 * Returns an unsubscribe cleanup function.
 */
export function subscribeStoreChannel(
  channel: string,
  onMessage: (event: string, payload: Record<string, unknown>) => void,
  authenticated = false,
): () => void {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    try {
      const token = authenticated ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
      ws = new WebSocket(getWsUrl(token));
      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'subscribe', channel }));
      };
      ws.onmessage = evt => {
        try {
          const parsed = JSON.parse(String(evt.data || '{}'));
          if (parsed.channel === channel && parsed.event) {
            onMessage(parsed.event, parsed.payload || {});
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (!closed) {
          retryTimer = setTimeout(connect, 4000);
        }
      };
      ws.onerror = () => {
        ws?.close();
      };
    } catch {
      if (!closed) {
        retryTimer = setTimeout(connect, 5000);
      }
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'unsubscribe', channel }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }
  };
}

/**
 * Plays a pleasant two-tone notification chime via Web Audio API when a new online order arrives.
 */
export function playNewOrderChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    playTone(659.25, now, 0.18); // E5
    playTone(880.0, now + 0.16, 0.28); // A5
  } catch {
    // browser autoplay policy may block until user interaction
  }
}
