import React, { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Megaphone,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Eye,
  MousePointerClick,
  Radio,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  Layers,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  adminAnnouncementsApi,
  AnnouncementFrequency,
  AnnouncementLayout,
  AnnouncementPayload,
  AnnouncementSlide,
  AnnouncementType,
  PlatformAnnouncement,
  resolveAnnouncementImageUrl,
} from '@/services/announcementsApi';
import { AnnouncementPreviewBody } from '@/components/announcements/AnnouncementLoginModal';

const SEGMENT_OPTIONS = [
  { id: 'all', label: 'Todos os Clientes' },
  { id: 'retail', label: 'Varejo / Loja' },
  { id: 'food', label: 'Alimentação / Delivery' },
  { id: 'repair', label: 'Oficina / Assistência' },
  { id: 'services', label: 'Serviços / Agenda' },
  { id: 'b2b', label: 'Atacado / B2B' },
];

const CTA_PRESETS = [
  { value: 'none', label: 'Apenas fechar (sem redirecionamento)' },
  { value: 'view:store', label: 'Abrir Loja Online' },
  { value: 'view:pos', label: 'Abrir PDV Modo Loja' },
  { value: 'view:orders', label: 'Abrir Pedidos' },
  { value: 'view:inventory', label: 'Abrir Estoque' },
  { value: 'view:settings', label: 'Abrir Configurações / Planos' },
  { value: 'custom_url', label: 'URL Externa (https://...)' },
];

const emptyForm = (): AnnouncementPayload => ({
  title: '',
  subtitle: '',
  body: '',
  type: 'update',
  layout: 'hero_modal',
  badgeText: 'NOVIDADE',
  imageUrl: '',
  galleryUrls: [],
  slides: [
    { title: '', description: '', imageUrl: '' },
    { title: '', description: '', imageUrl: '' },
  ],
  ctaLabel: 'Conferir agora',
  ctaAction: '',
  targetSegments: ['all'],
  frequency: 'until_dismissed',
  priority: 10,
  startsAt: new Date().toISOString().slice(0, 16),
  endsAt: '',
  isActive: true,
  publishLive: false,
});

export const AdminAnnouncements: React.FC = () => {
  const [items, setItems] = useState<PlatformAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AnnouncementPayload>(emptyForm());
  const [ctaPreset, setCtaPreset] = useState<string>('none');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<PlatformAnnouncement | null>(null);

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await adminAnnouncementsApi.list();
      setItems(list);
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar avisos',
        description: err?.message || 'Verifique a conexão com o backend.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setCtaPreset('none');
    setDialogOpen(true);
  };

  const openEdit = (item: PlatformAnnouncement) => {
    setEditingId(item.id);
    const action = item.ctaAction || '';
    const matchedPreset = CTA_PRESETS.find((p) => p.value === action);
    setCtaPreset(
      action
        ? matchedPreset
          ? matchedPreset.value
          : 'custom_url'
        : 'none',
    );
    setForm({
      title: item.title,
      subtitle: item.subtitle || '',
      body: item.body || '',
      type: item.type,
      layout: item.layout,
      badgeText: item.badgeText || '',
      imageUrl: item.imageUrl || '',
      galleryUrls: item.galleryUrls || [],
      slides:
        item.slides && item.slides.length > 0
          ? item.slides
          : [{ title: '', description: '', imageUrl: '' }],
      ctaLabel: item.ctaLabel || '',
      ctaAction: action,
      targetSegments:
        item.targetSegments && item.targetSegments.length > 0 ? item.targetSegments : ['all'],
      frequency: item.frequency,
      priority: item.priority,
      startsAt: item.startsAt ? new Date(item.startsAt).toISOString().slice(0, 16) : '',
      endsAt: item.endsAt ? new Date(item.endsAt).toISOString().slice(0, 16) : '',
      isActive: item.isActive,
      publishLive: false,
    });
    setDialogOpen(true);
  };

  const handleUploadFile = async (file: File, target: 'cover' | number) => {
    const key = typeof target === 'number' ? `slide-${target}` : 'cover';
    setUploadingKey(key);
    try {
      const url = await adminAnnouncementsApi.uploadImage(file);
      if (target === 'cover') {
        setForm((prev) => ({ ...prev, imageUrl: url }));
      } else {
        setForm((prev) => {
          const nextSlides = [...(prev.slides || [])];
          nextSlides[target] = { ...(nextSlides[target] || { title: '' }), imageUrl: url };
          return { ...prev, slides: nextSlides };
        });
      }
      toast({ title: 'Imagem enviada com sucesso!' });
    } catch (err: any) {
      toast({
        title: 'Erro no upload',
        description: err?.message || 'Não foi possível enviar a imagem.',
        variant: 'destructive',
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const toggleSegment = (segId: string, checked: boolean) => {
    setForm((prev) => {
      if (segId === 'all') {
        return { ...prev, targetSegments: checked ? ['all'] : [] };
      }
      const withoutAll = (prev.targetSegments || []).filter((s) => s !== 'all');
      const next = checked
        ? Array.from(new Set([...withoutAll, segId]))
        : withoutAll.filter((s) => s !== segId);
      return { ...prev, targetSegments: next.length > 0 ? next : ['all'] };
    });
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe o título principal do modal.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const cleanedSlides: AnnouncementSlide[] =
        form.layout === 'carousel'
          ? (form.slides || []).filter((s) => s.title?.trim() || s.imageUrl?.trim())
          : [];

      const payload: AnnouncementPayload = {
        ...form,
        slides: cleanedSlides,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        ctaAction: ctaPreset === 'none' ? null : form.ctaAction || null,
      };

      if (editingId) {
        await adminAnnouncementsApi.update(editingId, payload);
        toast({ title: 'Aviso atualizado com sucesso!' });
      } else {
        await adminAnnouncementsApi.create(payload);
        toast({
          title: payload.publishLive
            ? 'Aviso criado e disparado ao vivo!'
            : 'Aviso criado com sucesso!',
        });
      }

      setDialogOpen(false);
      await loadList();
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar aviso',
        description: err?.message || 'Falha ao salvar comunicado.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: PlatformAnnouncement) => {
    if (!confirm(`Excluir o aviso "${item.title}"?`)) return;
    try {
      await adminAnnouncementsApi.remove(item.id);
      toast({ title: 'Aviso removido.' });
      await loadList();
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message,
        variant: 'destructive',
      });
    }
  };

  const handleBroadcastNow = async (item: PlatformAnnouncement) => {
    try {
      await adminAnnouncementsApi.broadcast(item.id);
      toast({
        title: 'Aviso disparado ao vivo!',
        description: 'Todos os usuários conectados receberam o modal agora.',
      });
    } catch (err: any) {
      toast({
        title: 'Erro ao disparar',
        description: err?.message,
        variant: 'destructive',
      });
    }
  };

  const handleToggleActive = async (item: PlatformAnnouncement, nextActive: boolean) => {
    try {
      await adminAnnouncementsApi.update(item.id, { isActive: nextActive });
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, isActive: nextActive } : row)),
      );
      toast({ title: nextActive ? 'Aviso ativado.' : 'Aviso pausado.' });
    } catch (err: any) {
      toast({
        title: 'Erro ao alterar status',
        description: err?.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              Modais de Atualização, Ofertas & Avisos no Login
            </CardTitle>
            <CardDescription>
              Crie comunicados visuais com imagens e carrossel exibidos automaticamente aos usuários ao entrar no sistema ou ao vivo.
            </CardDescription>
          </div>
          <Button onClick={openCreate} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" />
            Novo Aviso / Modal
          </Button>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 flex items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Carregando avisos...
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center border rounded-lg border-dashed space-y-3">
              <Sparkles className="h-10 w-10 text-muted-foreground/50 mx-auto" />
              <div>
                <p className="font-semibold">Nenhum aviso cadastrado ainda</p>
                <p className="text-sm text-muted-foreground">
                  Crie seu primeiro modal de novidade ou oferta com imagem de capa.
                </p>
              </div>
              <Button variant="outline" onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" />
                Criar Primeiro Aviso
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map((item) => {
                const thumb = resolveAnnouncementImageUrl(
                  item.imageUrl || item.slides?.[0]?.imageUrl,
                );
                const isExpired = Boolean(item.endsAt && new Date(item.endsAt) < new Date());
                return (
                  <Card key={item.id} className="overflow-hidden border flex flex-col">
                    <div className="flex gap-3 p-4">
                      <div className="w-24 h-20 rounded-md overflow-hidden bg-muted border shrink-0 flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-muted-foreground/50" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant={item.isActive && !isExpired ? 'default' : 'secondary'}>
                              {isExpired ? 'Expirado' : item.isActive ? 'Ativo' : 'Pausado'}
                            </Badge>
                            <Badge variant="outline" className="text-[10px]">
                              {item.layout === 'carousel'
                                ? 'Carrossel'
                                : item.layout === 'offer_modal'
                                  ? 'Oferta'
                                  : 'Hero'}
                            </Badge>
                          </div>
                          <Switch
                            checked={item.isActive}
                            onCheckedChange={(checked) => handleToggleActive(item, checked)}
                          />
                        </div>
                        <h4 className="font-semibold text-sm line-clamp-1" title={item.title}>
                          {item.title}
                        </h4>
                        {item.subtitle && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {item.subtitle}
                          </p>
                        )}
                        <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                          <span className="flex items-center gap-1">
                            <Eye className="h-3.5 w-3.5" />
                            {item.viewsCount || 0} views
                          </span>
                          <span className="flex items-center gap-1">
                            <MousePointerClick className="h-3.5 w-3.5" />
                            {item.clicksCount || 0} cliques
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 bg-muted/30 border-t flex items-center justify-between gap-2 mt-auto">
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs gap-1"
                          onClick={() => setPreviewItem(item)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs gap-1 text-emerald-600 hover:text-emerald-700"
                          onClick={() => handleBroadcastNow(item)}
                        >
                          <Radio className="h-3.5 w-3.5" />
                          Enviar Agora
                        </Button>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(item)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* EDITOR MODAL */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] flex flex-col p-0 overflow-hidden sm:max-w-4xl">
          <DialogHeader className="px-6 pt-6 pb-3 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              {editingId ? 'Editar Aviso / Modal' : 'Novo Aviso / Modal com Imagem'}
            </DialogTitle>
            <DialogDescription>
              Configure textos, imagens, segmentação e veja o preview exato de como aparecerá no login.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* FORMULÁRIO */}
              <div className="lg:col-span-7 space-y-4">
                <Tabs defaultValue="content" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="content">1. Conteúdo</TabsTrigger>
                    <TabsTrigger value="media">2. Imagens</TabsTrigger>
                    <TabsTrigger value="rules">3. Regras</TabsTrigger>
                  </TabsList>

                  <TabsContent value="content" className="space-y-4 pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Tipo do Comunicado</Label>
                        <Select
                          value={form.type}
                          onValueChange={(val: AnnouncementType) =>
                            setForm((prev) => ({ ...prev, type: val }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="update">Atualização do Sistema</SelectItem>
                            <SelectItem value="offer">Oferta / Promoção</SelectItem>
                            <SelectItem value="feature">Nova Funcionalidade</SelectItem>
                            <SelectItem value="alert">Comunicado Importante</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Formato Visual</Label>
                        <Select
                          value={form.layout}
                          onValueChange={(val: AnnouncementLayout) =>
                            setForm((prev) => ({ ...prev, layout: val }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hero_modal">Modal Hero (Capa Grande)</SelectItem>
                            <SelectItem value="carousel">Carrossel (Múltiplos Slides)</SelectItem>
                            <SelectItem value="offer_modal">Modal Oferta (Destaque Lateral)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2 space-y-1.5">
                        <Label>Título Principal *</Label>
                        <Input
                          value={form.title}
                          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="Ex: Nova Loja Online com Frete Automático!"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Selo / Badge</Label>
                        <Input
                          value={form.badgeText || ''}
                          onChange={(e) => setForm((p) => ({ ...p, badgeText: e.target.value }))}
                          placeholder="Ex: NOVO v2.6"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Subtítulo</Label>
                      <Input
                        value={form.subtitle || ''}
                        onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                        placeholder="Resumo curto exibido abaixo do título"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Descrição / Lista de Novidades (1 item por linha)</Label>
                      <Textarea
                        rows={4}
                        value={form.body || ''}
                        onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
                        placeholder={'Parcelamento em até 12x no Cartão\nCálculo de frete por raio no mapa\nEnvio nacional via Correios'}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Texto do Botão (CTA)</Label>
                        <Input
                          value={form.ctaLabel || ''}
                          onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                          placeholder="Ex: Experimentar Agora"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Ação ao Clicar</Label>
                        <Select
                          value={ctaPreset}
                          onValueChange={(val) => {
                            setCtaPreset(val);
                            setForm((p) => ({
                              ...p,
                              ctaAction: val === 'none' ? '' : val === 'custom_url' ? 'https://' : val,
                            }));
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CTA_PRESETS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {ctaPreset === 'custom_url' && (
                      <div className="space-y-1.5">
                        <Label>URL de Destino</Label>
                        <Input
                          value={form.ctaAction || ''}
                          onChange={(e) => setForm((p) => ({ ...p, ctaAction: e.target.value }))}
                          placeholder="https://..."
                        />
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="media" className="space-y-4 pt-3">
                    <div className="space-y-2 border rounded-lg p-4">
                      <Label className="font-semibold">Imagem Principal / Banner de Capa</Label>
                      <div className="flex gap-2">
                        <Input
                          value={form.imageUrl || ''}
                          onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                          placeholder="Cole uma URL ou envie um arquivo ao lado"
                        />
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadFile(f, 'cover');
                              e.target.value = '';
                            }}
                          />
                          <Button type="button" variant="outline" className="gap-1.5" asChild>
                            <span>
                              {uploadingKey === 'cover' ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Upload className="h-4 w-4" />
                              )}
                              Enviar
                            </span>
                          </Button>
                        </label>
                      </div>
                    </div>

                    {form.layout === 'carousel' && (
                      <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
                        <div className="flex items-center justify-between">
                          <Label className="font-semibold flex items-center gap-1.5">
                            <Layers className="h-4 w-4 text-primary" />
                            Slides do Carrossel
                          </Label>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                slides: [
                                  ...(p.slides || []),
                                  { title: '', description: '', imageUrl: '' },
                                ],
                              }))
                            }
                          >
                            + Adicionar Slide
                          </Button>
                        </div>

                        {(form.slides || []).map((slide, idx) => (
                          <div key={idx} className="p-3 border rounded-md bg-background space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-muted-foreground">
                                Slide {idx + 1}
                              </span>
                              {(form.slides || []).length > 1 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-xs text-destructive"
                                  onClick={() =>
                                    setForm((p) => ({
                                      ...p,
                                      slides: (p.slides || []).filter((_, i) => i !== idx),
                                    }))
                                  }
                                >
                                  Remover
                                </Button>
                              )}
                            </div>
                            <Input
                              placeholder="Título do slide"
                              value={slide.title}
                              onChange={(e) =>
                                setForm((p) => {
                                  const next = [...(p.slides || [])];
                                  next[idx] = { ...next[idx], title: e.target.value };
                                  return { ...p, slides: next };
                                })
                              }
                            />
                            <Textarea
                              rows={2}
                              placeholder="Descrição do slide"
                              value={slide.description || ''}
                              onChange={(e) =>
                                setForm((p) => {
                                  const next = [...(p.slides || [])];
                                  next[idx] = { ...next[idx], description: e.target.value };
                                  return { ...p, slides: next };
                                })
                              }
                            />
                            <div className="flex gap-2">
                              <Input
                                placeholder="URL da imagem do slide"
                                value={slide.imageUrl || ''}
                                onChange={(e) =>
                                  setForm((p) => {
                                    const next = [...(p.slides || [])];
                                    next[idx] = { ...next[idx], imageUrl: e.target.value };
                                    return { ...p, slides: next };
                                  })
                                }
                              />
                              <label className="cursor-pointer">
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleUploadFile(f, idx);
                                    e.target.value = '';
                                  }}
                                />
                                <Button type="button" size="sm" variant="outline" asChild>
                                  <span>
                                    {uploadingKey === `slide-${idx}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Upload className="h-3.5 w-3.5" />
                                    )}
                                  </span>
                                </Button>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="rules" className="space-y-4 pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Frequência de Exibição</Label>
                        <Select
                          value={form.frequency}
                          onValueChange={(val: AnnouncementFrequency) =>
                            setForm((p) => ({ ...p, frequency: val }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="once">Mostrar apenas 1 vez</SelectItem>
                            <SelectItem value="once_per_day">1x por dia até dispensar</SelectItem>
                            <SelectItem value="until_dismissed">
                              Até clicar em &quot;Não mostrar mais&quot;
                            </SelectItem>
                            <SelectItem value="always_on_login">Sempre no login</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Prioridade (maior aparece antes)</Label>
                        <Input
                          type="number"
                          value={form.priority ?? 10}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, priority: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Início da Campanha</Label>
                        <Input
                          type="datetime-local"
                          value={form.startsAt || ''}
                          onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Término (Opcional)</Label>
                        <Input
                          type="datetime-local"
                          value={form.endsAt || ''}
                          onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-2 border rounded-lg p-3">
                      <Label className="font-semibold">Segmentos de Negócio Alvo</Label>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {SEGMENT_OPTIONS.map((seg) => {
                          const checked = (form.targetSegments || ['all']).includes(seg.id);
                          return (
                            <label
                              key={seg.id}
                              className="flex items-center gap-2 text-sm cursor-pointer"
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(c) => toggleSegment(seg.id, Boolean(c))}
                              />
                              <span>{seg.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border rounded-lg p-3">
                      <div>
                        <p className="text-sm font-medium">Aviso Ativo</p>
                        <p className="text-xs text-muted-foreground">
                          Exibir automaticamente dentro do período configurado
                        </p>
                      </div>
                      <Switch
                        checked={form.isActive}
                        onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                      />
                    </div>

                    <div className="flex items-center justify-between border rounded-lg p-3 bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900">
                      <div>
                        <p className="text-sm font-medium flex items-center gap-1.5">
                          <Radio className="h-4 w-4 text-emerald-600" />
                          Disparar Ao Vivo ao Salvar
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Envia via WebSocket para quem já estiver conectado agora
                        </p>
                      </div>
                      <Switch
                        checked={Boolean(form.publishLive)}
                        onCheckedChange={(checked) =>
                          setForm((p) => ({ ...p, publishLive: checked }))
                        }
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>

              {/* PREVIEW AO VIVO */}
              <div className="lg:col-span-5 space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  Pré-visualização em Tempo Real
                </Label>
                <div className="border rounded-xl shadow-lg overflow-hidden bg-background">
                  <AnnouncementPreviewBody
                    announcement={form}
                    onCtaClick={() => {}}
                    onRemindLater={() => {}}
                    onDismiss={() => {}}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/20">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? 'Salvar Alterações' : 'Publicar Aviso'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE PREVIEW STANDALONE */}
      <Dialog open={Boolean(previewItem)} onOpenChange={(o) => !o && setPreviewItem(null)}>
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden gap-0">
          <DialogTitle className="sr-only">{previewItem?.title || 'Preview'}</DialogTitle>
          <DialogDescription className="sr-only">Pré-visualização do aviso</DialogDescription>
          {previewItem && (
            <AnnouncementPreviewBody
              announcement={previewItem}
              onCtaClick={() => setPreviewItem(null)}
              onRemindLater={() => setPreviewItem(null)}
              onDismiss={() => setPreviewItem(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
