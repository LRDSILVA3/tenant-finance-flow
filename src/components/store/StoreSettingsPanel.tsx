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
  QrCode,
  Save,
  Upload,
} from 'lucide-react';
import { getCnameTargetHost } from '@/utils/customDomain';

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
    estimated_delivery_time: '30-50 min',
    min_order_value: 0,
    default_delivery_fee: 0,
    free_shipping_above: null,
    pickup_enabled: true,
    local_delivery_enabled: true,
    shipping_enabled: false,
    accept_pix: true,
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
      setForm(prev => ({ ...prev, ...settings }));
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Pedido Mínimo</Label>
                <MoneyInput
                  value={form.min_order_value || 0}
                  onValueChange={val => setForm(p => ({ ...p, min_order_value: val }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Taxa de Entrega</Label>
                <MoneyInput
                  value={form.default_delivery_fee || 0}
                  onValueChange={val => setForm(p => ({ ...p, default_delivery_fee: val }))}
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
            </div>

            <div className="space-y-1.5">
              <Label>Chave PIX (Exibida no Checkout)</Label>
              <Input
                value={form.pix_key || ''}
                onChange={e => setForm(p => ({ ...p, pix_key: e.target.value }))}
                placeholder="CNPJ, e-mail, celular ou chave aleatória"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Endereço de Retirada / Exibição</Label>
              <Input
                value={form.address_display || ''}
                onChange={e => setForm(p => ({ ...p, address_display: e.target.value }))}
                placeholder="Rua Exemplo, 123 - Centro"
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
              <div className="flex items-center justify-between rounded-md border p-2.5">
                <Label className="text-xs">Aceitar PIX</Label>
                <Switch
                  checked={form.accept_pix}
                  onCheckedChange={v => setForm(p => ({ ...p, accept_pix: v }))}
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
