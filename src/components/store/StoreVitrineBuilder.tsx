import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { toast } from '@/hooks/use-toast';
import {
  storeAdminApi,
  StoreBanner,
  StoreCategory,
  StoreSection,
  StoreProduct,
  uploadStoreAsset,
  resolveMediaUrl,
} from '@/services/storeApi';
import {
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Plus,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';

interface StoreVitrineBuilderProps {
  clientId: string;
  banners: StoreBanner[];
  categories: StoreCategory[];
  sections: StoreSection[];
  products: StoreProduct[];
  onRefresh: () => Promise<void>;
}

const LAYOUT_LABELS: Record<string, string> = {
  horizontal_carousel: 'Carrossel Horizontal (Estilo iFood)',
  grid_2col: 'Grade 2 Colunas (Estilo Moda/Perfume)',
  highlight_banner: 'Destaque em Card Grande',
};

const SOURCE_LABELS: Record<string, string> = {
  featured: 'Produtos em Destaque',
  on_sale: 'Em Promoção (Preço De/Por)',
  newest: 'Novidades (Mais Recentes)',
  category: 'Categoria Específica',
  manual: 'Seleção Manual de Produtos',
};

export const StoreVitrineBuilder: React.FC<StoreVitrineBuilderProps> = ({
  clientId,
  banners,
  categories,
  sections,
  products,
  onRefresh,
}) => {
  // Banner Dialog
  const [bannerOpen, setBannerOpen] = useState(false);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Ver ofertas');
  const [bannerImage, setBannerImage] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);

  // Category Dialog
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catImage, setCatImage] = useState('');
  const [uploadingCat, setUploadingCat] = useState(false);
  const [savingCat, setSavingCat] = useState(false);

  // Section Dialog
  const [secOpen, setSecOpen] = useState(false);
  const [secTitle, setSecTitle] = useState('');
  const [secSubtitle, setSecSubtitle] = useState('');
  const [secLayout, setSecLayout] = useState<StoreSection['layout_type']>('horizontal_carousel');
  const [secSource, setSecSource] = useState<StoreSection['source_type']>('featured');
  const [secCategoryId, setSecCategoryId] = useState<string>('');
  const [secProductIds, setSecProductIds] = useState<string[]>([]);
  const [savingSec, setSavingSec] = useState(false);

  const handleBannerUpload = async (file?: File) => {
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await uploadStoreAsset(file, clientId, 1600, 720);
      if (res.publicUrl) setBannerImage(res.publicUrl);
      else toast({ title: 'Erro ao enviar banner', description: res.error, variant: 'destructive' });
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleCatUpload = async (file?: File) => {
    if (!file) return;
    setUploadingCat(true);
    try {
      const res = await uploadStoreAsset(file, clientId, 400, 400);
      if (res.publicUrl) setCatImage(res.publicUrl);
      else toast({ title: 'Erro ao enviar ícone', description: res.error, variant: 'destructive' });
    } finally {
      setUploadingCat(false);
    }
  };

  const handleCreateBanner = async () => {
    if (!bannerImage.trim()) {
      toast({ title: 'Envie uma imagem para o banner', variant: 'destructive' });
      return;
    }
    try {
      setSavingBanner(true);
      await storeAdminApi.createBanner(clientId, {
        title: bannerTitle || null,
        subtitle: bannerSubtitle || null,
        cta_label: bannerCta || null,
        image_url: bannerImage,
        link_type: 'none',
        sort_order: banners.length,
        is_active: true,
      });
      setBannerOpen(false);
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerImage('');
      await onRefresh();
      toast({ title: 'Banner adicionado!' });
    } catch (err) {
      toast({
        title: 'Erro ao criar banner',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSavingBanner(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!catName.trim()) {
      toast({ title: 'Informe o nome da categoria', variant: 'destructive' });
      return;
    }
    try {
      setSavingCat(true);
      await storeAdminApi.createCategory(clientId, {
        name: catName.trim(),
        icon_or_image_url: catImage || null,
        sort_order: categories.length,
        is_active: true,
      });
      setCatOpen(false);
      setCatName('');
      setCatImage('');
      await onRefresh();
      toast({ title: 'Categoria criada!' });
    } catch (err) {
      toast({
        title: 'Erro ao criar categoria',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSavingCat(false);
    }
  };

  const handleCreateSection = async () => {
    if (!secTitle.trim()) {
      toast({ title: 'Informe o título da seção', variant: 'destructive' });
      return;
    }
    try {
      setSavingSec(true);
      await storeAdminApi.createSection(clientId, {
        title: secTitle.trim(),
        subtitle: secSubtitle.trim() || null,
        layout_type: secLayout,
        source_type: secSource,
        category_id: secSource === 'category' && secCategoryId ? secCategoryId : null,
        product_ids: secSource === 'manual' ? secProductIds : [],
        sort_order: sections.length,
        is_active: true,
      });
      setSecOpen(false);
      setSecTitle('');
      setSecSubtitle('');
      setSecProductIds([]);
      await onRefresh();
      toast({ title: 'Seção criada na vitrine!' });
    } catch (err) {
      toast({
        title: 'Erro ao criar seção',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setSavingSec(false);
    }
  };

  const toggleManualProduct = (id: string) => {
    setSecProductIds(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      {/* 1. Banners Carousel */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-primary" />
              Banners Promocionais (Carrossel do Topo)
            </CardTitle>
            <CardDescription>Coleções, liquidações, frete grátis e lançamentos.</CardDescription>
          </div>
          <Button size="sm" onClick={() => setBannerOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Novo Banner
          </Button>
        </CardHeader>
        <CardContent>
          {banners.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhum banner cadastrado. Adicione banners horizontais para destacar campanhas.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {banners.map(b => (
                <div key={b.id} className="rounded-lg border overflow-hidden bg-background flex flex-col">
                  <div className="relative h-32 bg-muted">
                    <img
                      src={resolveMediaUrl(b.image_url)}
                      alt={b.title || 'Banner'}
                      className="w-full h-full object-cover"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="h-7 w-7 absolute top-2 right-2"
                      onClick={async () => {
                        await storeAdminApi.deleteBanner(clientId, b.id);
                        await onRefresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="p-2.5 text-xs">
                    <p className="font-semibold truncate">{b.title || 'Banner sem título'}</p>
                    {b.subtitle && <p className="text-muted-foreground truncate">{b.subtitle}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Visual Categories */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Tag className="h-4 w-4 text-primary" />
              Categorias Visuais (Atalhos Estilo iFood)
            </CardTitle>
            <CardDescription>Ex: Vestidos, Perfumes Árabes, Kits Presente, Masculino.</CardDescription>
          </div>
          <Button size="sm" onClick={() => setCatOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Nova Categoria
          </Button>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhuma categoria visual criada ainda.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {categories.map(cat => (
                <div
                  key={cat.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-full border bg-background"
                >
                  {cat.icon_or_image_url ? (
                    <img
                      src={resolveMediaUrl(cat.icon_or_image_url)}
                      alt={cat.name}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <div className="h-7 w-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                      {cat.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-medium">{cat.name}</span>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive ml-1"
                    onClick={async () => {
                      await storeAdminApi.deleteCategory(clientId, cat.id);
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Dynamic Home Sections */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-primary" />
              Seções Dinâmicas da Home
            </CardTitle>
            <CardDescription>
              Monte prateleiras personalizadas: "Mais Vendidos", "Lançamentos", "Ofertas da Semana".
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setSecOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Nova Seção
          </Button>
        </CardHeader>
        <CardContent>
          {sections.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhuma seção criada. Sem seções customizadas, a vitrine exibirá todo o catálogo automaticamente.
            </p>
          ) : (
            <div className="space-y-2.5">
              {sections.map(sec => (
                <div
                  key={sec.id}
                  className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{sec.title}</span>
                      <Badge variant="secondary" className="text-[11px]">
                        {LAYOUT_LABELS[sec.layout_type] || sec.layout_type}
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {SOURCE_LABELS[sec.source_type] || sec.source_type}
                      </Badge>
                    </div>
                    {sec.subtitle && <p className="text-xs text-muted-foreground mt-0.5">{sec.subtitle}</p>}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive self-end sm:self-auto"
                    onClick={async () => {
                      await storeAdminApi.deleteSection(clientId, sec.id);
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: Novo Banner */}
      <Dialog open={bannerOpen} onOpenChange={setBannerOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Novo Banner da Vitrine</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Imagem do Banner (16:7 recomendado) *</Label>
              {bannerImage && (
                <img
                  src={resolveMediaUrl(bannerImage)}
                  alt="Preview"
                  className="w-full h-32 object-cover rounded-md border"
                />
              )}
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => handleBannerUpload(e.target.files?.[0])}
                  />
                  <Button type="button" variant="outline" size="sm" asChild disabled={uploadingBanner}>
                    <span className="gap-1.5">
                      {uploadingBanner ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Enviar Imagem
                    </span>
                  </Button>
                </label>
                <Input
                  placeholder="Ou cole a URL da imagem..."
                  value={bannerImage}
                  onChange={e => setBannerImage(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Título (Opcional)</Label>
              <Input
                value={bannerTitle}
                onChange={e => setBannerTitle(e.target.value)}
                placeholder="Ex: Coleção Outono/Inverno"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Subtítulo (Opcional)</Label>
              <Input
                value={bannerSubtitle}
                onChange={e => setBannerSubtitle(e.target.value)}
                placeholder="Até 30% OFF + Frete Grátis"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Texto do Botão (CTA)</Label>
              <Input
                value={bannerCta}
                onChange={e => setBannerCta(e.target.value)}
                placeholder="Ver coleção"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBannerOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateBanner} disabled={savingBanner}>
              {savingBanner ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Adicionar Banner'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Nova Categoria */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova Categoria Visual</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Nome da Categoria *</Label>
              <Input
                value={catName}
                onChange={e => setCatName(e.target.value)}
                placeholder="Ex: Perfumes Importados"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Foto / Ícone Redondo (Opcional)</Label>
              <div className="flex items-center gap-3">
                {catImage && (
                  <img
                    src={resolveMediaUrl(catImage)}
                    alt="Cat"
                    className="h-10 w-10 rounded-full object-cover border"
                  />
                )}
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => handleCatUpload(e.target.files?.[0])}
                  />
                  <Button type="button" variant="outline" size="sm" asChild disabled={uploadingCat}>
                    <span className="gap-1.5">
                      {uploadingCat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Enviar Foto
                    </span>
                  </Button>
                </label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateCategory} disabled={savingCat}>
              {savingCat ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Nova Seção */}
      <Dialog open={secOpen} onOpenChange={setSecOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Nova Seção da Home</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Título da Seção *</Label>
              <Input
                value={secTitle}
                onChange={e => setSecTitle(e.target.value)}
                placeholder="Ex: Mais Vendidos da Semana"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Subtítulo (Opcional)</Label>
              <Input
                value={secSubtitle}
                onChange={e => setSecSubtitle(e.target.value)}
                placeholder="Os queridinhos dos nossos clientes"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Layout</Label>
              <Select
                value={secLayout}
                onValueChange={v => setSecLayout(v as StoreSection['layout_type'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="horizontal_carousel">Carrossel Horizontal (Estilo iFood)</SelectItem>
                  <SelectItem value="grid_2col">Grade 2 Colunas (Moda/Perfume)</SelectItem>
                  <SelectItem value="highlight_banner">Destaque Grande</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Origem dos Produtos</Label>
              <Select
                value={secSource}
                onValueChange={v => setSecSource(v as StoreSection['source_type'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="featured">Produtos em Destaque</SelectItem>
                  <SelectItem value="on_sale">Produtos em Promoção</SelectItem>
                  <SelectItem value="newest">Novidades</SelectItem>
                  <SelectItem value="category">Por Categoria Visual</SelectItem>
                  <SelectItem value="manual">Seleção Manual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {secSource === 'category' && (
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select value={secCategoryId} onValueChange={setSecCategoryId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {secSource === 'manual' && (
              <div className="space-y-1.5">
                <Label>Escolha os Produtos ({secProductIds.length} selecionados)</Label>
                <div className="max-h-40 overflow-y-auto border rounded-md p-2 space-y-1">
                  {products.map(p => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-xs p-1 rounded hover:bg-muted cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={secProductIds.includes(p.id)}
                        onChange={() => toggleManualProduct(p.id)}
                      />
                      <span className="truncate">{p.name}</span>
                      {p.size_or_variant && (
                        <span className="text-muted-foreground">({p.size_or_variant})</span>
                      )}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSecOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateSection} disabled={savingSec}>
              {savingSec ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Criar Seção'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
