import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MoneyInput } from '@/components/ui/money-input';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import {
  storeAdminApi,
  StoreProduct,
  StoreCategory,
  ProductOptionGroup,
  StoreCoupon,
  resolveMediaUrl,
} from '@/services/storeApi';
import {
  Gift,
  Loader2,
  Percent,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';

interface StoreCatalogAndCouponsProps {
  clientId: string;
  products: StoreProduct[];
  categories: StoreCategory[];
  optionGroups: ProductOptionGroup[];
  coupons: StoreCoupon[];
  onRefresh: () => Promise<void>;
}

export const StoreCatalogAndCoupons: React.FC<StoreCatalogAndCouponsProps> = ({
  clientId,
  products,
  categories,
  optionGroups,
  coupons,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [busyProdId, setBusyProdId] = useState<string | null>(null);

  // Quick Promo & Variant Group Dialog
  const [editingProd, setEditingProd] = useState<StoreProduct | null>(null);
  const [editPromoPrice, setEditPromoPrice] = useState<number>(0);
  const [editVariantKey, setEditVariantKey] = useState<string>('');
  const [savingEditProd, setSavingEditProd] = useState(false);

  // Option Group Dialog
  const [ogOpen, setOgOpen] = useState(false);
  const [ogName, setOgName] = useState('');
  const [ogDesc, setOgDesc] = useState('');
  const [ogRequired, setOgRequired] = useState(false);
  const [ogMax, setOgMax] = useState('1');
  const [ogOptions, setOgOptions] = useState<Array<{ name: string; price_delta: number }>>([
    { name: 'Caixa para Presente + Laço', price_delta: 12 },
  ]);
  const [savingOg, setSavingOg] = useState(false);

  // Coupon Dialog
  const [cpOpen, setCpOpen] = useState(false);
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<StoreCoupon['discount_type']>('percent');
  const [cpValue, setCpValue] = useState(10);
  const [cpMin, setCpMin] = useState(0);
  const [savingCp, setSavingCp] = useState(false);

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.sku || '').toLowerCase().includes(search.toLowerCase()),
  );

  const updateProductField = async (prod: StoreProduct, updates: Partial<StoreProduct>) => {
    try {
      setBusyProdId(prod.id);
      await storeAdminApi.updateProductStoreFields(clientId, prod.id, updates);
      await onRefresh();
    } catch (err) {
      toast({
        title: 'Erro ao atualizar produto',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setBusyProdId(null);
    }
  };

  const handleCreateOptionGroup = async () => {
    const validOpts = ogOptions.filter(o => o.name.trim());
    if (!ogName.trim() || validOpts.length === 0) {
      toast({ title: 'Informe o nome do grupo e ao menos uma opção', variant: 'destructive' });
      return;
    }
    try {
      setSavingOg(true);
      await storeAdminApi.createOptionGroup(clientId, {
        name: ogName.trim(),
        description: ogDesc.trim() || null,
        min_select: ogRequired ? 1 : 0,
        max_select: Math.max(1, Number(ogMax || 1)),
        is_required: ogRequired,
        applies_to_all_products: true,
        is_active: true,
        options: validOpts.map((o, idx) => ({
          name: o.name.trim(),
          price_delta: Number(o.price_delta || 0),
          sort_order: idx,
          is_active: true,
        })),
      });
      setOgOpen(false);
      setOgName('');
      setOgDesc('');
      setOgOptions([{ name: '', price_delta: 0 }]);
      await onRefresh();
      toast({ title: 'Grupo de adicionais salvo!' });
    } catch (err) {
      toast({
        title: 'Erro ao salvar adicionais',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSavingOg(false);
    }
  };

  const handleCreateCoupon = async () => {
    if (!cpCode.trim()) {
      toast({ title: 'Informe o código do cupom', variant: 'destructive' });
      return;
    }
    try {
      setSavingCp(true);
      await storeAdminApi.createCoupon(clientId, {
        code: cpCode.trim().toUpperCase(),
        discount_type: cpType,
        discount_value: cpType === 'free_shipping' ? 0 : Number(cpValue || 0),
        min_order_amount: Number(cpMin || 0),
        is_active: true,
      });
      setCpOpen(false);
      setCpCode('');
      setCpValue(10);
      setCpMin(0);
      await onRefresh();
      toast({ title: 'Cupom criado!' });
    } catch (err) {
      toast({
        title: 'Erro ao criar cupom',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSavingCp(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Catálogo na Vitrine */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Produtos na Vitrine Online</CardTitle>
            <CardDescription>
              Escolha quais produtos do seu estoque aparecem na loja, destaque e defina a categoria visual.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Buscar produto..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y max-h-[420px] overflow-y-auto">
            {filteredProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Nenhum produto encontrado. Cadastre produtos na aba Estoque.
              </p>
            ) : (
              filteredProducts.map(prod => (
                <div
                  key={prod.id}
                  className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {prod.image_url ? (
                      <img
                        src={resolveMediaUrl(prod.image_url)}
                        alt={prod.name}
                        className="h-11 w-11 rounded-md object-cover border shrink-0"
                      />
                    ) : (
                      <div className="h-11 w-11 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground shrink-0">
                        Img
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">
                        {prod.name}{' '}
                        {(prod.size_or_variant || prod.color) && (
                          <span className="text-xs text-muted-foreground">
                            ({[prod.size_or_variant, prod.color].filter(Boolean).join(' / ')})
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {formatCurrency(prod.sale_price)}
                        </span>
                        {prod.promotional_price && prod.promotional_price > 0 && prod.promotional_price < prod.sale_price && (
                          <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-0 text-[10px]">
                            Promo: {formatCurrency(prod.promotional_price)}
                          </Badge>
                        )}
                        {prod.variant_group_key && (
                          <Badge variant="outline" className="text-[10px]">
                            Grupo: {prod.variant_group_key}
                          </Badge>
                        )}
                        <span>• Estoque: {prod.current_stock}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {categories.length > 0 && (
                      <Select
                        value={prod.store_category_id || '__none__'}
                        onValueChange={val =>
                          updateProductField(prod, {
                            store_category_id: val === '__none__' ? null : val,
                          })
                        }
                        disabled={busyProdId === prod.id}
                      >
                        <SelectTrigger className="h-8 w-40 text-xs">
                          <SelectValue placeholder="Categoria visual" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Sem categoria visual</SelectItem>
                          {categories.map(c => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 text-xs"
                      disabled={busyProdId === prod.id}
                      onClick={() => {
                        setEditingProd(prod);
                        setEditPromoPrice(Number(prod.promotional_price || 0));
                        setEditVariantKey(prod.variant_group_key || '');
                      }}
                    >
                      <Tag className="h-3.5 w-3.5" />
                      Promo / Grupo
                    </Button>

                    <Button
                      size="sm"
                      variant={prod.store_featured ? 'default' : 'outline'}
                      className="h-8 gap-1 text-xs"
                      disabled={busyProdId === prod.id}
                      onClick={() =>
                        updateProductField(prod, { store_featured: !prod.store_featured })
                      }
                    >
                      <Star className="h-3.5 w-3.5" />
                      Destaque
                    </Button>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Visível</span>
                      <Switch
                        checked={prod.show_in_store !== false}
                        disabled={busyProdId === prod.id}
                        onCheckedChange={checked =>
                          updateProductField(prod, { show_in_store: checked })
                        }
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Adicionais / Embalagens (Estilo iFood) & 3. Cupons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Gift className="h-4 w-4 text-primary" />
                Adicionais & Embalagens
              </CardTitle>
              <CardDescription>
                Ex: Caixa presente, cartão com dedicatória, amostra de perfume ou extras.
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setOgOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Novo Grupo
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {optionGroups.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Nenhum grupo de adicionais cadastrado.
              </p>
            ) : (
              optionGroups.map(og => (
                <div key={og.id} className="p-3 rounded-lg border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{og.name}</span>
                      {og.is_required && <Badge variant="secondary" className="text-[10px]">Obrigatório</Badge>}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={async () => {
                        await storeAdminApi.deleteOptionGroup(clientId, og.id);
                        await onRefresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(og.options || []).map((o, i) => (
                      <Badge key={i} variant="outline" className="text-xs font-normal">
                        {o.name} {o.price_delta > 0 ? `(+${formatCurrency(o.price_delta)})` : '(Grátis)'}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Percent className="h-4 w-4 text-primary" />
                Cupons de Desconto
              </CardTitle>
              <CardDescription>Aumente a conversão com cupons de primeira compra ou frete grátis.</CardDescription>
            </div>
            <Button size="sm" onClick={() => setCpOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Novo Cupom
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {coupons.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Nenhum cupom ativo no momento.
              </p>
            ) : (
              coupons.map(cp => (
                <div
                  key={cp.id}
                  className="p-3 rounded-lg border flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge className="font-mono">{cp.code}</Badge>
                      <span className="text-sm font-medium">
                        {cp.discount_type === 'percent' && `${cp.discount_value}% OFF`}
                        {cp.discount_type === 'fixed' && `${formatCurrency(cp.discount_value)} OFF`}
                        {cp.discount_type === 'free_shipping' && 'Frete Grátis'}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Pedido mín: {formatCurrency(cp.min_order_amount)} • Usos: {cp.current_uses}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive"
                    onClick={async () => {
                      await storeAdminApi.deleteCoupon(clientId, cp.id);
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog: Novo Grupo de Adicionais */}
      <Dialog open={ogOpen} onOpenChange={setOgOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Novo Grupo de Adicionais</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Nome do Grupo *</Label>
              <Input
                value={ogName}
                onChange={e => setOgName(e.target.value)}
                placeholder="Ex: Embalagem para Presente"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição (Opcional)</Label>
              <Input
                value={ogDesc}
                onChange={e => setOgDesc(e.target.value)}
                placeholder="Deixe seu pedido ainda mais especial"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-2.5">
              <Label className="text-xs">Seleção Obrigatória?</Label>
              <Switch checked={ogRequired} onCheckedChange={setOgRequired} />
            </div>
            <div className="space-y-1.5">
              <Label>Máximo de opções selecionáveis</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={ogMax}
                onChange={e => setOgMax(e.target.value)}
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label>Opções</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setOgOptions(prev => [...prev, { name: '', price_delta: 0 }])}
                >
                  + Opção
                </Button>
              </div>
              {ogOptions.map((opt, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-7"
                    placeholder="Nome da opção"
                    value={opt.name}
                    onChange={e =>
                      setOgOptions(prev =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                      )
                    }
                  />
                  <div className="col-span-4">
                    <MoneyInput
                      value={opt.price_delta}
                      onValueChange={val =>
                        setOgOptions(prev =>
                          prev.map((item, i) => (i === idx ? { ...item, price_delta: val } : item)),
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="col-span-1 h-8 w-8 text-destructive"
                    onClick={() => setOgOptions(prev => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOgOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateOptionGroup} disabled={savingOg}>
              {savingOg ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar Grupo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Novo Cupom */}
      <Dialog open={cpOpen} onOpenChange={setCpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Novo Cupom de Desconto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Código do Cupom *</Label>
              <Input
                value={cpCode}
                onChange={e => setCpCode(e.target.value.toUpperCase())}
                placeholder="BEMVINDO10"
                className="font-mono uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo de Desconto</Label>
              <Select
                value={cpType}
                onValueChange={v => setCpType(v as StoreCoupon['discount_type'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Porcentagem (%)</SelectItem>
                  <SelectItem value="fixed">Valor Fixo (R$)</SelectItem>
                  <SelectItem value="free_shipping">Frete Grátis</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cpType !== 'free_shipping' && (
              <div className="space-y-1.5">
                <Label>{cpType === 'percent' ? 'Percentual (%)' : 'Valor do Desconto (R$)'}</Label>
                {cpType === 'percent' ? (
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={cpValue}
                    onChange={e => setCpValue(Number(e.target.value))}
                  />
                ) : (
                  <MoneyInput value={cpValue} onValueChange={setCpValue} />
                )}
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Pedido Mínimo (R$)</Label>
              <MoneyInput value={cpMin} onValueChange={setCpMin} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCpOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateCoupon} disabled={savingCp}>
              {savingCp ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Criar Cupom'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Preço Promocional & Agrupador de Variação */}
      <Dialog open={!!editingProd} onOpenChange={open => !open && setEditingProd(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Promoção & Agrupamento na Vitrine</DialogTitle>
          </DialogHeader>
          {editingProd && (
            <div className="space-y-4 py-1">
              <div className="text-xs text-muted-foreground">
                <p className="font-semibold text-foreground text-sm">{editingProd.name}</p>
                <p>Preço normal: {formatCurrency(editingProd.sale_price)}</p>
              </div>
              <div className="space-y-1.5">
                <Label>Preço Promocional "Por" (R$ — deixe 0 para remover)</Label>
                <MoneyInput value={editPromoPrice} onValueChange={setEditPromoPrice} />
              </div>
              <div className="space-y-1.5">
                <Label>Chave de Agrupamento (Opcional)</Label>
                <Input
                  value={editVariantKey}
                  onChange={e => setEditVariantKey(e.target.value)}
                  placeholder="Ex: perfume-intense ou vestido-linho"
                />
                <p className="text-[11px] text-muted-foreground">
                  Produtos com a mesma chave aparecem juntos em um único card com seletor de tamanho/cor/volume.
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProd(null)}>Cancelar</Button>
            <Button
              disabled={savingEditProd || !editingProd}
              onClick={async () => {
                if (!editingProd) return;
                try {
                  setSavingEditProd(true);
                  await updateProductField(editingProd, {
                    promotional_price: editPromoPrice > 0 ? editPromoPrice : null,
                    variant_group_key: editVariantKey.trim() || null,
                  });
                  toast({ title: 'Produto atualizado na vitrine!' });
                  setEditingProd(null);
                } finally {
                  setSavingEditProd(false);
                }
              }}
            >
              {savingEditProd ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
