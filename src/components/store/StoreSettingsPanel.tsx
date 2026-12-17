import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MoneyInput } from '@/components/ui/money-input';
import { toast } from '@/hooks/use-toast';
import {
  storeAdminApi,
  StoreSettings,
  uploadStoreAsset,
  resolveMediaUrl,
} from '@/services/storeApi';
import {
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Plus,
  QrCode,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { getCnameTargetHost } from '@/utils/customDomain';
import { StoreDeliveryMap } from './StoreDeliveryMap';

interface StoreSettingsPanelProps {
  clientId: string;
  defaultStoreName: string;
  settings: StoreSettings | null;
  onSaved: (updated: StoreSettings) => void;
}

const SEGMENTS = [
  'Moda & Roupas',
  'Perfumaria & Cosméticos',
  'Restaurante & Delivery',
  'Acessórios & Joias',
  'Calçados',
  'Eletrônicos & Celulares',
  'Mercado & Empório',
  'Varejo Geral',
];

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export const StoreSettingsPanel: React.FC<StoreSettingsPanelProps> = ({
  clientId,
  defaultStoreName,
  settings,
  onSaved,
}) => {
  const [form, setForm] = useState<StoreSettings>({
    is_enabled: true,
    store_slug: slugify(defaultStoreName || 'minha-loja'),
    custom_domain: '',
    store_name: defaultStoreName || 'Minha Loja',
    bio_description: '',
    segment_label: 'Moda & Roupas',
    logo_url: '',
    cover_url: '',
    primary_color: '#EA1D2C',
    whatsapp_number: '',
    instagram_handle: '',
    address_display: '',
    store_cep: '',
    store_address: '',
    store_lat: null,
    store_lng: null,
    max_delivery_radius_km: 10,
    delivery_pricing_mode: 'fixed',
    delivery_base_fee: 0,
    delivery_fee_per_km: 0,
    min_delivery_order_amount: 0,
    delivery_radius_tiers: [],
    estimated_delivery_time: '30-50 min',
    min_order_value: 0,
    default_delivery_fee: 0,
    free_shipping_above: null,
    pickup_enabled: true,
    local_delivery_enabled: true,
    shipping_enabled: false,
    national_shipping_fee: 0,
    national_shipping_days: '3 a 7 dias úteis',
    melhor_envio_token: '',
    melhor_envio_sandbox: false,
    default_package_weight_kg: 0.5,
    default_package_height_cm: 10,
    default_package_width_cm: 15,
    default_package_length_cm: 20,
    accept_pix: true,
    accept_card_online: false,
    pagarme_public_key: '',
    pagarme_secret_key: '',
    pagarme_max_installments: 6,
    accept_card_on_delivery: true,
    accept_cash_on_delivery: true,
    accept_whatsapp_checkout: true,
    pix_key: '',
    is_currently_open: true,
    auto_deduct_stock_on_order: true,
  });

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm(prev => ({
        ...prev,
        ...settings,
        pickup_enabled: settings.enable_pickup ?? settings.pickup_enabled ?? true,
        local_delivery_enabled: settings.enable_local_delivery ?? settings.local_delivery_enabled ?? true,
        shipping_enabled: settings.enable_shipping ?? settings.shipping_enabled ?? false,
        national_shipping_fee: Number(settings.national_shipping_fee ?? 0),
        national_shipping_days: settings.national_shipping_days || '3 a 7 dias úteis',
        melhor_envio_token: settings.melhor_envio_token || '',
        melhor_envio_sandbox: Boolean(settings.melhor_envio_sandbox),
        default_package_weight_kg: Number(settings.default_package_weight_kg ?? 0.5),
        default_package_height_cm: Number(settings.default_package_height_cm ?? 10),
        default_package_width_cm: Number(settings.default_package_width_cm ?? 15),
        default_package_length_cm: Number(settings.default_package_length_cm ?? 20),
        default_delivery_fee: Number(settings.local_delivery_fee ?? settings.default_delivery_fee ?? 0),
        min_order_value: Number(settings.min_order_amount ?? settings.min_order_value ?? 0),
        store_address: settings.store_address ?? settings.address_display ?? '',
        max_delivery_radius_km: Number(settings.max_delivery_radius_km ?? 10),
        delivery_pricing_mode: settings.delivery_pricing_mode || 'fixed',
        delivery_base_fee: Number(settings.delivery_base_fee ?? 0),
        delivery_fee_per_km: Number(settings.delivery_fee_per_km ?? 0),
        min_delivery_order_amount: Number(settings.min_delivery_order_amount ?? 0),
        delivery_radius_tiers: Array.isArray(settings.delivery_radius_tiers)
          ? settings.delivery_radius_tiers
          : [],
        accept_card_online: Boolean(settings.accept_card_online),
        pagarme_public_key: settings.pagarme_public_key || '',
        pagarme_secret_key: '',
        pagarme_max_installments: Number(settings.pagarme_max_installments ?? 6),
      }));
    }
  }, [settings]);

  const publicUrl =
    typeof window !== 'undefined' && form.store_slug
      ? `${window.location.origin}/loja/${form.store_slug}`
      : '';

  const handleUpload = async (
    file: File | undefined,
    field: 'logo_url' | 'cover_url',
  ) => {
    if (!file) return;
    const setBusy = field === 'logo_url' ? setUploadingLogo : setUploadingCover;
    try {
      setBusy(true);
      const res = await uploadStoreAsset(
        file,
        clientId,
        field === 'logo_url' ? 512 : 1600,
        field === 'logo_url' ? 512 : 700,
      );
      if (res.error || !res.publicUrl) {
        toast({
          title: 'Erro no upload',
          description: res.error || 'Não foi possível enviar a imagem.',
          variant: 'destructive',
        });
        return;
      }
      setForm(prev => ({ ...prev, [field]: res.publicUrl }));
      toast({ title: 'Imagem enviada com sucesso!' });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.store_slug.trim() || !form.store_name.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe o nome e o endereço (slug) da sua loja.',
        variant: 'destructive',
      });
      return;
    }
    try {
      setSaving(true);
      const res = await storeAdminApi.saveSettings(clientId, {
        ...form,
        store_slug: slugify(form.store_slug),
        enable_pickup: form.pickup_enabled,
        enable_local_delivery: form.local_delivery_enabled,
        enable_shipping: form.shipping_enabled,
        local_delivery_fee: form.default_delivery_fee,
        min_order_amount: form.min_order_value,
        store_address: form.store_address || form.address_display || '',
      });
      onSaved(res.settings);
      toast({
        title: 'Loja Online salva!',
        description: 'As configurações da sua vitrine foram atualizadas.',
      });
    } catch (err) {
      toast({
        title: 'Erro ao salvar loja',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const copyLink = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    toast({ title: 'Link copiado!', description: publicUrl });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Link & Status Banner */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Link Público da sua Vitrine</h3>
            </div>
            <p className="text-sm text-muted-foreground break-all">{publicUrl || 'Defina um slug abaixo'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={copyLink} className="gap-1.5">
              <Copy className="h-4 w-4" />
              Copiar Link
            </Button>
            {publicUrl && (
              <Button type="button" size="sm" asChild className="gap-1.5">
                <a href={publicUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Abrir Vitrine
                </a>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Identidade & Visual */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identidade da Loja</CardTitle>
            <CardDescription>Como os clientes verão sua loja na web e no app.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="font-medium">Loja Online Ativa</Label>
                <p className="text-xs text-muted-foreground">Publica a vitrine e libera pedidos online</p>
              </div>
              <Switch
                checked={form.is_enabled}
                onCheckedChange={checked => setForm(p => ({ ...p, is_enabled: checked }))}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="font-medium">Aberta Agora</Label>
                <p className="text-xs text-muted-foreground">Desative para pausar pedidos temporariamente</p>
              </div>
              <Switch
                checked={form.is_currently_open}
                onCheckedChange={checked => setForm(p => ({ ...p, is_currently_open: checked }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nome da Loja *</Label>
                <Input
                  value={form.store_name}
                  onChange={e => setForm(p => ({ ...p, store_name: e.target.value }))}
                  placeholder="Ex: Atelier Aura"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Slug (URL /loja/slug) *</Label>
                <Input
                  value={form.store_slug}
                  onChange={e => setForm(p => ({ ...p, store_slug: slugify(e.target.value) }))}
                  placeholder="atelier-aura"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Segmento (Hub & App)</Label>
                <Select
                  value={form.segment_label || 'Varejo Geral'}
                  onValueChange={val => setForm(p => ({ ...p, segment_label: val }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o segmento" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEGMENTS.map(seg => (
                      <SelectItem key={seg} value={seg}>
                        {seg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Cor Principal da Marca</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.primary_color || '#EA1D2C'}
                    onChange={e => setForm(p => ({ ...p, primary_color: e.target.value }))}
                    className="h-10 w-12 rounded border cursor-pointer p-0.5 bg-background"
                  />
                  <Input
                    value={form.primary_color || '#EA1D2C'}
                    onChange={e => setForm(p => ({ ...p, primary_color: e.target.value }))}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descrição / Bio da Vitrine</Label>
              <Textarea
                rows={2}
                value={form.bio_description || ''}
                onChange={e => setForm(p => ({ ...p, bio_description: e.target.value }))}
                placeholder="Moda feminina, perfumes importados e entrega expressa na região..."
              />
            </div>

            {/* Logo & Cover Uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <Label>Logo da Loja</Label>
                <div className="flex items-center gap-3">
                  {form.logo_url ? (
                    <img
                      src={resolveMediaUrl(form.logo_url)}
                      alt="Logo"
                      className="h-12 w-12 rounded-full object-cover border"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      Logo
                    </div>
                  )}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => handleUpload(e.target.files?.[0], 'logo_url')}
                    />
                    <Button type="button" variant="outline" size="sm" asChild disabled={uploadingLogo}>
                      <span className="gap-1.5">
                        {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                        Enviar Logo
                      </span>
                    </Button>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Capa do Topo</Label>
                <div className="flex items-center gap-3">
                  {form.cover_url ? (
                    <img
                      src={resolveMediaUrl(form.cover_url)}
                      alt="Capa"
                      className="h-12 w-20 rounded-md object-cover border"
                    />
                  ) : (
                    <div className="h-12 w-20 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      Capa
                    </div>
                  )}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => handleUpload(e.target.files?.[0], 'cover_url')}
                    />
                    <Button type="button" variant="outline" size="sm" asChild disabled={uploadingCover}>
                      <span className="gap-1.5">
                        {uploadingCover ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                        Enviar Capa
                      </span>
                    </Button>
                  </label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Entrega, Pagamento & Contato */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Entrega, Pagamento & Contato</CardTitle>
            <CardDescription>Regras de frete, pedido mínimo, WhatsApp e chave PIX.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>WhatsApp da Loja</Label>
                <Input
                  value={form.whatsapp_number || ''}
                  onChange={e => setForm(p => ({ ...p, whatsapp_number: e.target.value }))}
                  placeholder="5511999998888"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Prazo Estimado</Label>
                <Input
                  value={form.estimated_delivery_time || ''}
                  onChange={e => setForm(p => ({ ...p, estimated_delivery_time: e.target.value }))}
                  placeholder="30-50 min ou 1 dia útil"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Pedido Mínimo Geral</Label>
                <MoneyInput
                  value={form.min_order_value || 0}
                  onValueChange={val => setForm(p => ({ ...p, min_order_value: val }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Pedido Mínimo p/ Entrega</Label>
                <MoneyInput
                  value={form.min_delivery_order_amount || 0}
                  onValueChange={val => setForm(p => ({ ...p, min_delivery_order_amount: val }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Frete Grátis Acima de</Label>
                <MoneyInput
                  value={form.free_shipping_above || 0}
                  onValueChange={val =>
                    setForm(p => ({ ...p, free_shipping_above: val > 0 ? val : null }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Modo de Cálculo do Frete</Label>
                <Select
                  value={form.delivery_pricing_mode || 'fixed'}
                  onValueChange={val =>
                    setForm(p => ({
                      ...p,
                      delivery_pricing_mode: val as 'fixed' | 'per_km' | 'tiers',
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Taxa Fixa</SelectItem>
                    <SelectItem value="per_km">Por Distância (Base + R$/km)</SelectItem>
                    <SelectItem value="tiers">Faixas de Raio (Estilo iFood)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {form.delivery_pricing_mode === 'fixed' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40 border">
                <div className="space-y-1.5">
                  <Label>Taxa Fixa de Entrega</Label>
                  <MoneyInput
                    value={form.default_delivery_fee || 0}
                    onValueChange={val => setForm(p => ({ ...p, default_delivery_fee: val }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Raio Máximo de Entrega (km)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.5"
                    value={form.max_delivery_radius_km ?? 10}
                    onChange={e =>
                      setForm(p => ({ ...p, max_delivery_radius_km: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
              </div>
            )}

            {form.delivery_pricing_mode === 'per_km' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/40 border">
                <div className="space-y-1.5">
                  <Label>Taxa Base (Saída)</Label>
                  <MoneyInput
                    value={form.delivery_base_fee || 0}
                    onValueChange={val => setForm(p => ({ ...p, delivery_base_fee: val }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Valor por km (R$/km)</Label>
                  <MoneyInput
                    value={form.delivery_fee_per_km || 0}
                    onValueChange={val => setForm(p => ({ ...p, delivery_fee_per_km: val }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Raio Máximo (km)</Label>
                  <Input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={form.max_delivery_radius_km ?? 10}
                    onChange={e =>
                      setForm(p => ({ ...p, max_delivery_radius_km: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
              </div>
            )}

            {form.delivery_pricing_mode === 'tiers' && (
              <div className="space-y-2.5 p-3 rounded-lg bg-muted/40 border">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Faixas de Distância (Estilo iFood)</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => {
                      const current = form.delivery_radius_tiers || [];
                      const lastKm = current.length > 0 ? Number(current[current.length - 1].max_km) : 0;
                      setForm(p => ({
                        ...p,
                        delivery_radius_tiers: [
                          ...current,
                          { max_km: lastKm + 3, fee: 8, min_order_amount: 0, estimated_minutes: 35 },
                        ],
                      }));
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nova Faixa
                  </Button>
                </div>

                {(form.delivery_radius_tiers || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma faixa configurada. Clique em "Nova Faixa" (ex: até 2 km = R$ 5,00, até 5 km = R$ 9,00).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(form.delivery_radius_tiers || []).map((tier, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-end bg-background p-2 rounded border">
                        <div className="col-span-3 space-y-1">
                          <Label className="text-[10px]">Até (km)</Label>
                          <Input
                            type="number"
                            min={0.5}
                            step="0.5"
                            className="h-8 text-xs"
                            value={tier.max_km}
                            onChange={e => {
                              const next = [...(form.delivery_radius_tiers || [])];
                              next[idx] = { ...next[idx], max_km: Number(e.target.value) || 0 };
                              setForm(p => ({ ...p, delivery_radius_tiers: next }));
                            }}
                          />
                        </div>
                        <div className="col-span-3 space-y-1">
                          <Label className="text-[10px]">Frete (R$)</Label>
                          <MoneyInput
                            value={tier.fee || 0}
                            onValueChange={val => {
                              const next = [...(form.delivery_radius_tiers || [])];
                              next[idx] = { ...next[idx], fee: val };
                              setForm(p => ({ ...p, delivery_radius_tiers: next }));
                            }}
                          />
                        </div>
                        <div className="col-span-3 space-y-1">
                          <Label className="text-[10px]">Pedido Mín. (R$)</Label>
                          <MoneyInput
                            value={tier.min_order_amount || 0}
                            onValueChange={val => {
                              const next = [...(form.delivery_radius_tiers || [])];
                              next[idx] = { ...next[idx], min_order_amount: val };
                              setForm(p => ({ ...p, delivery_radius_tiers: next }));
                            }}
                          />
                        </div>
                        <div className="col-span-2 space-y-1">
                          <Label
                            className="text-[10px]"
                            title="Tempo estimado de entrega em minutos para esta faixa"
                          >
                            Prazo (min)
                          </Label>
                          <Input
                            type="number"
                            min={5}
                            placeholder="35"
                            title="Tempo estimado de entrega em minutos"
                            className="h-8 text-xs"
                            value={tier.estimated_minutes ?? 35}
                            onChange={e => {
                              const next = [...(form.delivery_radius_tiers || [])];
                              next[idx] = { ...next[idx], estimated_minutes: Number(e.target.value) || 30 };
                              setForm(p => ({ ...p, delivery_radius_tiers: next }));
                            }}
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => {
                              const next = (form.delivery_radius_tiers || []).filter((_, i) => i !== idx);
                              setForm(p => ({ ...p, delivery_radius_tiers: next }));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Chave PIX (Exibida no Checkout)</Label>
              <Input
                value={form.pix_key || ''}
                onChange={e => setForm(p => ({ ...p, pix_key: e.target.value }))}
                placeholder="CNPJ, e-mail, celular ou chave aleatória"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>CEP da Loja</Label>
                <Input
                  value={form.store_cep || ''}
                  onChange={e => setForm(p => ({ ...p, store_cep: e.target.value }))}
                  placeholder="00000-000"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Endereço da Loja (Retirada no Balcão & Origem do Raio)</Label>
                <Input
                  value={form.store_address || form.address_display || ''}
                  onChange={e =>
                    setForm(p => ({
                      ...p,
                      store_address: e.target.value,
                      address_display: e.target.value,
                    }))
                  }
                  placeholder="Rua Exemplo, 123 - Centro, Cidade - UF"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <Label className="text-sm font-semibold">Mapa de Raio de Atendimento (OpenStreetMap)</Label>
              </div>
              <StoreDeliveryMap
                clientId={clientId}
                lat={form.store_lat ?? null}
                lng={form.store_lng ?? null}
                cep={form.store_cep}
                address={form.store_address || form.address_display}
                maxRadiusKm={Number(form.max_delivery_radius_km ?? 10)}
                pricingMode={form.delivery_pricing_mode || 'fixed'}
                tiers={form.delivery_radius_tiers || []}
                onLocationChange={(lat, lng, resolved) =>
                  setForm(p => ({
                    ...p,
                    store_lat: lat,
                    store_lng: lng,
                    store_address: p.store_address || resolved || '',
                    address_display: p.address_display || resolved || '',
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Retirada na Loja</Label>
                <Switch
                  checked={form.pickup_enabled}
                  onCheckedChange={v => setForm(p => ({ ...p, pickup_enabled: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Entrega Local</Label>
                <Switch
                  checked={form.local_delivery_enabled}
                  onCheckedChange={v => setForm(p => ({ ...p, local_delivery_enabled: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5 col-span-2">
                <div>
                  <Label className="text-xs font-semibold">Envio Nacional (Correios / Transportadora)</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Para clientes de outras cidades ou fora do raio local (Melhor Envio gratuito ou taxa fixa).
                  </p>
                </div>
                <Switch
                  checked={form.shipping_enabled}
                  onCheckedChange={v => setForm(p => ({ ...p, shipping_enabled: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Aceitar PIX</Label>
                <Switch
                  checked={form.accept_pix}
                  onCheckedChange={v => setForm(p => ({ ...p, accept_pix: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Cartão Online (Pagar.me)</Label>
                <Switch
                  checked={Boolean(form.accept_card_online)}
                  onCheckedChange={v => setForm(p => ({ ...p, accept_card_online: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Pagar na Entrega</Label>
                <Switch
                  checked={form.accept_card_on_delivery}
                  onCheckedChange={v => setForm(p => ({ ...p, accept_card_on_delivery: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Checkout WhatsApp</Label>
                <Switch
                  checked={form.accept_whatsapp_checkout}
                  onCheckedChange={v => setForm(p => ({ ...p, accept_whatsapp_checkout: v }))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Baixar Estoque Auto</Label>
                <Switch
                  checked={form.auto_deduct_stock_on_order}
                  onCheckedChange={v => setForm(p => ({ ...p, auto_deduct_stock_on_order: v }))}
                />
              </div>
            </div>

            {form.accept_card_online && (
              <div className="space-y-3 p-3 rounded-lg bg-muted/40 border">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    Credenciais Pagar.me (Cartão Online na Vitrine & App)
                  </Label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Chave Pública (pk_...)</Label>
                    <Input
                      value={form.pagarme_public_key || ''}
                      onChange={e => setForm(p => ({ ...p, pagarme_public_key: e.target.value }))}
                      placeholder="pk_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Chave Secreta (sk_...)</Label>
                    <Input
                      type="password"
                      value={form.pagarme_secret_key || ''}
                      onChange={e => setForm(p => ({ ...p, pagarme_secret_key: e.target.value }))}
                      placeholder={settings?.pagarme_secret_key ? '•••••••• (manter atual)' : 'sk_...'}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Máximo de Parcelas</Label>
                    <Select
                      value={String(form.pagarme_max_installments || 6)}
                      onValueChange={val =>
                        setForm(p => ({ ...p, pagarme_max_installments: Number(val) || 6 }))
                      }
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 10, 12].map(n => (
                          <SelectItem key={n} value={String(n)}>
                            {n === 1 ? '1x (À vista)' : `Até ${n}x`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {form.shipping_enabled && (
              <div className="space-y-3 p-3 rounded-lg bg-muted/40 border">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    Configuração de Envio Nacional (Correios / Melhor Envio)
                  </Label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Taxa Fixa Nacional (Fallback)</Label>
                    <MoneyInput
                      value={form.national_shipping_fee || 0}
                      onValueChange={val => setForm(p => ({ ...p, national_shipping_fee: val }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Prazo Estimado Nacional</Label>
                    <Input
                      value={form.national_shipping_days || ''}
                      onChange={e => setForm(p => ({ ...p, national_shipping_days: e.target.value }))}
                      placeholder="3 a 7 dias úteis"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 border-t">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Token API Melhor Envio (Opcional e Gratuito)</Label>
                    <div className="flex items-center gap-1.5">
                      <Label className="text-[11px] text-muted-foreground">Sandbox</Label>
                      <Switch
                        checked={Boolean(form.melhor_envio_sandbox)}
                        onCheckedChange={v => setForm(p => ({ ...p, melhor_envio_sandbox: v }))}
                      />
                    </div>
                  </div>
                  <Input
                    type="password"
                    value={form.melhor_envio_token || ''}
                    onChange={e => setForm(p => ({ ...p, melhor_envio_token: e.target.value }))}
                    placeholder="Cole o Bearer Token do Melhor Envio para cotar PAC/SEDEX/Jadlog automático"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Necessário preencher também o CEP da Loja acima. Sem token, o sistema usa a Taxa Fixa Nacional.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px]">Peso Padrão (kg)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0.05}
                      className="h-8 text-xs"
                      value={form.default_package_weight_kg ?? 0.5}
                      onChange={e =>
                        setForm(p => ({ ...p, default_package_weight_kg: Number(e.target.value) || 0.5 }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Altura (cm)</Label>
                    <Input
                      type="number"
                      min={1}
                      className="h-8 text-xs"
                      value={form.default_package_height_cm ?? 10}
                      onChange={e =>
                        setForm(p => ({ ...p, default_package_height_cm: Number(e.target.value) || 10 }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Largura (cm)</Label>
                    <Input
                      type="number"
                      min={1}
                      className="h-8 text-xs"
                      value={form.default_package_width_cm ?? 15}
                      onChange={e =>
                        setForm(p => ({ ...p, default_package_width_cm: Number(e.target.value) || 15 }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Compr. (cm)</Label>
                    <Input
                      type="number"
                      min={1}
                      className="h-8 text-xs"
                      value={form.default_package_length_cm ?? 20}
                      onChange={e =>
                        setForm(p => ({ ...p, default_package_length_cm: Number(e.target.value) || 20 }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Domínio Próprio (White-Label DNS) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            Domínio Próprio (White-Label)
          </CardTitle>
          <CardDescription>
            Opcional: conecte seu próprio endereço (ex: loja.suamarca.com.br) para abrir sua vitrine direto na raiz sem /loja/slug.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5 max-w-md">
            <Label>Seu Domínio ou Subdomínio</Label>
            <Input
              value={form.custom_domain || ''}
              onChange={e =>
                setForm(p => ({
                  ...p,
                  custom_domain: e.target.value
                    .toLowerCase()
                    .replace(/^https?:\/\//, '')
                    .replace(/\/.*$/, '')
                    .trim(),
                }))
              }
              placeholder="Ex: loja.suaempresa.com.br"
            />
          </div>

          {form.custom_domain && form.custom_domain.includes('.') && (
            <div className="rounded-lg border bg-muted/40 p-3.5 space-y-2 text-xs">
              <p className="font-semibold text-foreground">
                Configure este apontamento DNS no seu provedor (Registro.br, Cloudflare, GoDaddy):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div className="p-2 rounded bg-background border">
                  <span className="text-[10px] uppercase text-muted-foreground block">Tipo</span>
                  <span className="font-mono font-semibold">CNAME</span>
                </div>
                <div className="p-2 rounded bg-background border">
                  <span className="text-[10px] uppercase text-muted-foreground block">Nome / Host</span>
                  <span className="font-mono font-semibold">
                    {form.custom_domain.split('.').length > 2
                      ? form.custom_domain.split('.')[0]
                      : '@'}
                  </span>
                </div>
                <div className="p-2 rounded bg-background border flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase text-muted-foreground block">Destino / Valor</span>
                    <span className="font-mono font-semibold truncate block">
                      {getCnameTargetHost()}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(getCnameTargetHost());
                      toast({ title: 'Destino CNAME copiado!' });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Após salvar aqui e criar o CNAME no seu DNS, o SSL (HTTPS) é ativado automaticamente pelo Cloudflare for SaaS.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar Configurações da Loja
        </Button>
      </div>
    </form>
  );
};
