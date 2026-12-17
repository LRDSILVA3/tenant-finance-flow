import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Tag,
  AlertTriangle,
  Rocket,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  X,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  PlatformAnnouncement,
  AnnouncementType,
  resolveAnnouncementImageUrl,
  announcementsApi,
} from '@/services/announcementsApi';
import { cn } from '@/lib/utils';

const TYPE_META: Record<
  AnnouncementType,
  { label: string; icon: React.ReactNode; badgeClass: string; accentGradient: string }
> = {
  update: {
    label: 'Atualização',
    icon: <Sparkles className="h-3.5 w-3.5" />,
    badgeClass: 'bg-blue-600 text-white border-0',
    accentGradient: 'from-blue-600/20 via-indigo-600/10 to-transparent',
  },
  offer: {
    label: 'Oferta Especial',
    icon: <Tag className="h-3.5 w-3.5" />,
    badgeClass: 'bg-emerald-600 text-white border-0',
    accentGradient: 'from-emerald-600/25 via-teal-600/10 to-transparent',
  },
  feature: {
    label: 'Novidade',
    icon: <Rocket className="h-3.5 w-3.5" />,
    badgeClass: 'bg-violet-600 text-white border-0',
    accentGradient: 'from-violet-600/20 via-purple-600/10 to-transparent',
  },
  alert: {
    label: 'Comunicado',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    badgeClass: 'bg-amber-600 text-white border-0',
    accentGradient: 'from-amber-500/20 via-orange-500/10 to-transparent',
  },
};

interface AnnouncementPreviewBodyProps {
  announcement: Partial<PlatformAnnouncement>;
  onCtaClick?: () => void;
  onDismiss?: () => void;
  onRemindLater?: () => void;
  queueLabel?: string;
}

export const AnnouncementPreviewBody: React.FC<AnnouncementPreviewBodyProps> = ({
  announcement,
  onCtaClick,
  onDismiss,
  onRemindLater,
  queueLabel,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const type = announcement.type || 'update';
  const layout = announcement.layout || 'hero_modal';
  const meta = TYPE_META[type] || TYPE_META.update;

  const slides =
    layout === 'carousel' && announcement.slides && announcement.slides.length > 0
      ? announcement.slides
      : null;

  useEffect(() => {
    setSlideIdx(0);
  }, [announcement.id, slides?.length]);

  const activeSlide = slides ? slides[Math.min(slideIdx, slides.length - 1)] : null;
  const activeImage = resolveAnnouncementImageUrl(
    activeSlide?.imageUrl || announcement.imageUrl,
  );
  const activeTitle = activeSlide?.title || announcement.title || 'Novidade na Plataforma';
  const activeDescription =
    activeSlide?.description || announcement.body || announcement.subtitle || '';

  const bulletLines = (announcement.body || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col overflow-hidden rounded-lg bg-background">
      {/* HERO / COVER IMAGE */}
      {layout === 'offer_modal' ? (
        <div className={cn('relative px-6 pt-6 pb-4 bg-gradient-to-br', meta.accentGradient)}>
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            {activeImage && (
              <div className="w-full sm:w-44 h-36 rounded-xl overflow-hidden border shadow-md shrink-0 bg-muted">
                <img
                  src={activeImage}
                  alt={activeTitle}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <Badge className={cn('gap-1 text-[11px] font-semibold', meta.badgeClass)}>
                  {meta.icon}
                  {announcement.badgeText || meta.label}
                </Badge>
                {announcement.endsAt && (
                  <Badge variant="outline" className="text-[11px] gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Até {new Date(announcement.endsAt).toLocaleDateString('pt-BR')}
                  </Badge>
                )}
              </div>
              <h3 className="text-xl font-bold tracking-tight leading-snug">{activeTitle}</h3>
              {announcement.subtitle && (
                <p className="text-sm text-muted-foreground">{announcement.subtitle}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {activeImage ? (
            <div className="relative w-full h-48 sm:h-56 bg-muted overflow-hidden">
              <img
                src={activeImage}
                alt={activeTitle}
                className="w-full h-full object-cover transition-all duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <Badge className={cn('gap-1 text-[11px] font-semibold shadow', meta.badgeClass)}>
                  {meta.icon}
                  {announcement.badgeText || meta.label}
                </Badge>
                {queueLabel && (
                  <Badge variant="secondary" className="text-[10px] bg-black/60 text-white border-0">
                    {queueLabel}
                  </Badge>
                )}
              </div>
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <h3 className="text-lg sm:text-xl font-bold leading-tight drop-shadow">
                  {activeTitle}
                </h3>
                {!slides && announcement.subtitle && (
                  <p className="text-xs sm:text-sm text-white/85 mt-0.5 line-clamp-2">
                    {announcement.subtitle}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className={cn('px-6 pt-6 pb-4 bg-gradient-to-br border-b', meta.accentGradient)}>
              <div className="flex items-center gap-2 mb-2">
                <Badge className={cn('gap-1 text-[11px] font-semibold', meta.badgeClass)}>
                  {meta.icon}
                  {announcement.badgeText || meta.label}
                </Badge>
                {queueLabel && (
                  <Badge variant="outline" className="text-[10px]">
                    {queueLabel}
                  </Badge>
                )}
              </div>
              <h3 className="text-xl font-bold tracking-tight">{activeTitle}</h3>
              {!slides && announcement.subtitle && (
                <p className="text-sm text-muted-foreground mt-1">{announcement.subtitle}</p>
              )}
            </div>
          )}
        </>
      )}

      {/* BODY */}
      <div className="p-5 sm:p-6 space-y-4">
        {slides ? (
          <div className="space-y-3">
            {activeDescription && (
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                {activeDescription}
              </p>
            )}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={cn(
                      'h-2 rounded-full transition-all',
                      idx === slideIdx ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30',
                    )}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5"
                  disabled={slideIdx >= slides.length - 1}
                  onClick={() => setSlideIdx((p) => Math.min(slides.length - 1, p + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          bulletLines.length > 0 && (
            <div className="space-y-2 text-sm text-muted-foreground">
              {bulletLines.length > 1 ? (
                <ul className="space-y-1.5">
                  {bulletLines.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{line.replace(/^[-•*]\s*/, '')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="leading-relaxed whitespace-pre-line">{bulletLines[0]}</p>
              )}
            </div>
          )
        )}

        {/* FOOTER ACTIONS */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t">
          <div className="flex items-center gap-2 justify-center sm:justify-start">
            {onRemindLater && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={onRemindLater}
              >
                Lembrar depois
              </Button>
            )}
            {onDismiss && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={onDismiss}
              >
                Não mostrar mais
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 justify-end">
            {announcement.ctaLabel && onCtaClick ? (
              <Button type="button" size="sm" className="gap-1.5 w-full sm:w-auto" onClick={onCtaClick}>
                {announcement.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              onDismiss && (
                <Button type="button" size="sm" className="w-full sm:w-auto" onClick={onDismiss}>
                  Entendi
                </Button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface AnnouncementLoginModalProps {
  announcements: PlatformAnnouncement[];
  onCloseAll: () => void;
  onDismissOne: (id: string) => void;
  onNavigateView?: (view: string) => void;
}

export const AnnouncementLoginModal: React.FC<AnnouncementLoginModalProps> = ({
  announcements,
  onCloseAll,
  onDismissOne,
  onNavigateView,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const safeIndex = Math.min(currentIndex, Math.max(0, announcements.length - 1));
  const current = announcements[safeIndex];
  const open = Boolean(current);

  useEffect(() => {
    if (current?.id) {
      announcementsApi.track(current.id, 'view').catch(() => {});
    }
  }, [current?.id]);

  if (!current) return null;

  const advanceOrClose = () => {
    if (currentIndex + 1 < announcements.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      onCloseAll();
    }
  };

  const handleDismiss = () => {
    announcementsApi.track(current.id, 'dismiss').catch(() => {});
    onDismissOne(current.id);
    if (currentIndex >= announcements.length - 1) {
      setCurrentIndex(0);
    }
  };

  const handleCtaClick = () => {
    announcementsApi.track(current.id, 'click').catch(() => {});
    const action = (current.ctaAction || '').trim();
    if (action.startsWith('view:') && onNavigateView) {
      onNavigateView(action.replace(/^view:/, ''));
      onCloseAll();
      return;
    }
    if (action.startsWith('http://') || action.startsWith('https://')) {
      window.open(action, '_blank', 'noopener,noreferrer');
    }
    advanceOrClose();
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && advanceOrClose()}>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden gap-0">
        <DialogTitle className="sr-only">{current.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {current.subtitle || 'Comunicado da plataforma'}
        </DialogDescription>
        <button
          type="button"
          aria-label="Fechar aviso"
          onClick={advanceOrClose}
          className="absolute right-3 top-3 z-20 rounded-full bg-black/50 text-white p-1.5 hover:bg-black/70 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <AnnouncementPreviewBody
          announcement={current}
          queueLabel={
            announcements.length > 1
              ? `${currentIndex + 1} de ${announcements.length}`
              : undefined
          }
          onCtaClick={current.ctaLabel ? handleCtaClick : undefined}
          onRemindLater={advanceOrClose}
          onDismiss={handleDismiss}
        />
      </DialogContent>
    </Dialog>
  );
};
