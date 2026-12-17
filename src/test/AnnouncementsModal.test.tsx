import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AnnouncementLoginModal } from '@/components/announcements/AnnouncementLoginModal';
import { AdminAnnouncements } from '@/components/admin/AdminAnnouncements';
import {
  announcementsApi,
  adminAnnouncementsApi,
  PlatformAnnouncement,
} from '@/services/announcementsApi';

vi.mock('@/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

const sampleAnnouncements: PlatformAnnouncement[] = [
  {
    id: 'ann-1',
    title: 'Nova Loja Online v2.6',
    subtitle: 'Agora com frete automático',
    body: 'Frete por raio no mapa\nEnvio nacional via Correios',
    type: 'update',
    layout: 'hero_modal',
    badgeText: 'NOVO v2.6',
    imageUrl: '/uploads/announcements/banner.webp',
    galleryUrls: [],
    slides: [],
    ctaLabel: 'Abrir Loja Online',
    ctaAction: 'view:store',
    targetSegments: ['all'],
    frequency: 'until_dismissed',
    priority: 10,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    viewsCount: 12,
    clicksCount: 5,
    dismissedCount: 2,
  },
  {
    id: 'ann-2',
    title: 'Tour de Novidades',
    subtitle: null,
    body: null,
    type: 'feature',
    layout: 'carousel',
    badgeText: 'NOVIDADES',
    imageUrl: null,
    galleryUrls: [],
    slides: [
      {
        title: 'Slide 1 - Parcelamento',
        description: 'Parcele em até 12x no cartão.',
        imageUrl: '/uploads/announcements/s1.webp',
      },
      {
        title: 'Slide 2 - Recebimentos',
        description: 'Acompanhe parcelas mês a mês.',
        imageUrl: '/uploads/announcements/s2.webp',
      },
    ],
    ctaLabel: null,
    ctaAction: null,
    targetSegments: ['all'],
    frequency: 'once',
    priority: 5,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

describe('Modais e Avisos no Login + Painel Admin', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(announcementsApi, 'track').mockResolvedValue(undefined);
    vi.spyOn(adminAnnouncementsApi, 'list').mockResolvedValue(sampleAnnouncements);
  });

  it('exibe modal Hero com imagem, registra view e navega ao clicar no CTA', async () => {
    const onNavigate = vi.fn();
    const onCloseAll = vi.fn();
    const onDismissOne = vi.fn();

    render(
      <AnnouncementLoginModal
        announcements={sampleAnnouncements}
        onCloseAll={onCloseAll}
        onDismissOne={onDismissOne}
        onNavigateView={onNavigate}
      />,
    );

    expect(screen.getAllByText('Nova Loja Online v2.6').length).toBeGreaterThan(0);
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.getByText('Frete por raio no mapa')).toBeInTheDocument();

    const img = screen.getByAltText('Nova Loja Online v2.6') as HTMLImageElement;
    expect(img.src).toContain('/uploads/announcements/banner.webp');

    await waitFor(() => {
      expect(announcementsApi.track).toHaveBeenCalledWith('ann-1', 'view');
    });

    fireEvent.click(screen.getByRole('button', { name: /Abrir Loja Online/i }));
    expect(announcementsApi.track).toHaveBeenCalledWith('ann-1', 'click');
    expect(onNavigate).toHaveBeenCalledWith('store');
    expect(onCloseAll).toHaveBeenCalled();
  });

  it('exibe modal Carrossel com múltiplos slides e permite avançar', () => {
    render(
      <AnnouncementLoginModal
        announcements={[sampleAnnouncements[1]]}
        onCloseAll={vi.fn()}
        onDismissOne={vi.fn()}
      />,
    );

    expect(screen.getByText('Slide 1 - Parcelamento')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Slide 2' }));
    expect(screen.getByText('Slide 2 - Recebimentos')).toBeInTheDocument();
  });

  it('AdminAnnouncements lista avisos com métricas e abre editor com preview ao vivo', async () => {
    render(<AdminAnnouncements />);

    expect(await screen.findByText('Nova Loja Online v2.6')).toBeInTheDocument();
    expect(screen.getByText('12 views')).toBeInTheDocument();
    expect(screen.getByText('5 cliques')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Novo Aviso/i }));
    expect(await screen.findByText(/Pré-visualização em Tempo Real/i)).toBeInTheDocument();
  });
});
