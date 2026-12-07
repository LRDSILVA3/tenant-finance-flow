import React, { useState, useEffect, useCallback } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  storeAdminApi,
  StoreSettings,
  StoreBanner,
  StoreCategory,
  StoreSection,
  StoreProduct,
  ProductOptionGroup,
  StoreCoupon,
} from '@/services/storeApi';
import { StoreOrdersKanban } from './StoreOrdersKanban';
import { StoreVitrineBuilder } from './StoreVitrineBuilder';
import { StoreCatalogAndCoupons } from './StoreCatalogAndCoupons';
import { StoreSettingsPanel } from './StoreSettingsPanel';
import {
  ExternalLink,
  LayoutGrid,
  Loader2,
  Package,
  Settings2,
  ShoppingBag,
  Store,
} from 'lucide-react';

export const StoreManager: React.FC = () => {
  const { currentClient } = useFinance();
  const clientId = currentClient?.id || '';

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [banners, setBanners] = useState<StoreBanner[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([]);
  const [coupons, setCoupons] = useState<StoreCoupon[]>([]);
  const [activeTab, setActiveTab] = useState('orders');

  const loadStoreData = useCallback(async () => {
    if (!clientId) return;
    try {
      setLoading(true);
      const [sRes, bRes, cRes, secRes, pRes, ogRes, cpRes] = await Promise.all([
        storeAdminApi.getSettings(clientId),
        storeAdminApi.listBanners(clientId),
        storeAdminApi.listCategories(clientId),
        storeAdminApi.listSections(clientId),
        storeAdminApi.listProducts(clientId),
        storeAdminApi.listOptionGroups(clientId),
        storeAdminApi.listCoupons(clientId),
      ]);
      setSettings(sRes.settings || null);
      setBanners(bRes.banners || []);
      setCategories(cRes.categories || []);
      setSections(secRes.sections || []);
      setProducts(pRes.products || []);
      setOptionGroups(ogRes.optionGroups || []);
      setCoupons(cpRes.coupons || []);
      if (!sRes.settings) {
        setActiveTab('settings');
      }
    } catch (err) {
      console.error('Erro ao carregar dados da Loja Online:', err);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  if (!clientId) {
    return null;
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Store className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Loja Online & App</h1>
            {settings?.is_enabled ? (
              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-emerald-200">
                {settings.is_currently_open ? 'Vitrine Aberta' : 'Pausada'}
              </Badge>
            ) : (
              <Badge variant="secondary">Não Publicada</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie pedidos em tempo real, banners, categorias visuais, seções e catálogo sincronizado com o estoque.
          </p>
        </div>

        {settings?.store_slug && (
          <Button asChild variant="outline" className="gap-2 self-start sm:self-auto">
            <a href={`/loja/${settings.store_slug}`} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
              Ver Vitrine Pública
            </a>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 h-auto gap-1 p-1">
            <TabsTrigger value="orders" className="gap-1.5 py-2">
              <ShoppingBag className="h-4 w-4" />
              Pedidos Online
            </TabsTrigger>
            <TabsTrigger value="vitrine" className="gap-1.5 py-2">
              <LayoutGrid className="h-4 w-4" />
              Vitrine & Banners
            </TabsTrigger>
            <TabsTrigger value="catalog" className="gap-1.5 py-2">
              <Package className="h-4 w-4" />
              Catálogo & Cupons
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5 py-2">
              <Settings2 className="h-4 w-4" />
              Configurações
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <StoreOrdersKanban clientId={clientId} storeSlug={settings?.store_slug} />
          </TabsContent>

          <TabsContent value="vitrine">
            <StoreVitrineBuilder
              clientId={clientId}
              banners={banners}
              categories={categories}
              sections={sections}
              products={products}
              onRefresh={loadStoreData}
            />
          </TabsContent>

          <TabsContent value="catalog">
            <StoreCatalogAndCoupons
              clientId={clientId}
              products={products}
              categories={categories}
              optionGroups={optionGroups}
              coupons={coupons}
              onRefresh={loadStoreData}
            />
          </TabsContent>

          <TabsContent value="settings">
            <StoreSettingsPanel
              clientId={clientId}
              defaultStoreName={currentClient?.name || 'Minha Loja'}
              settings={settings}
              onSaved={updated => setSettings(updated)}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};
