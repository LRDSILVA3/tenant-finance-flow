import { api, AUTH_TOKEN_STORAGE_KEY, getBackendOrigin } from './api';

export type AnnouncementType = 'update' | 'offer' | 'alert' | 'feature';
export type AnnouncementLayout = 'hero_modal' | 'carousel' | 'offer_modal';
export type AnnouncementFrequency =
  | 'once'
  | 'once_per_day'
  | 'until_dismissed'
  | 'always_on_login';

export interface AnnouncementSlide {
  title: string;
  description?: string;
  imageUrl?: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  subtitle?: string | null;
  body?: string | null;
  type: AnnouncementType;
  layout: AnnouncementLayout;
  badgeText?: string | null;
  imageUrl?: string | null;
  galleryUrls: string[];
  slides: AnnouncementSlide[];
  ctaLabel?: string | null;
  ctaAction?: string | null;
  targetSegments: string[];
  frequency: AnnouncementFrequency;
  priority: number;
  startsAt: string;
  endsAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  viewsCount?: number;
  clicksCount?: number;
  dismissedCount?: number;
}

export interface AnnouncementPayload {
  title: string;
  subtitle?: string | null;
  body?: string | null;
  type: AnnouncementType;
  layout: AnnouncementLayout;
  badgeText?: string | null;
  imageUrl?: string | null;
  galleryUrls?: string[];
  slides?: AnnouncementSlide[];
  ctaLabel?: string | null;
  ctaAction?: string | null;
  targetSegments?: string[];
  frequency: AnnouncementFrequency;
  priority?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  publishLive?: boolean;
}

export function resolveAnnouncementImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const origin = getBackendOrigin();
  if (!origin) return url;
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const announcementsApi = {
  async listPending(segment?: string): Promise<PlatformAnnouncement[]> {
    const query = segment ? `?segment=${encodeURIComponent(segment)}` : '';
    const res = await api.get<{ announcements: PlatformAnnouncement[] }>(
      `/api/announcements/pending${query}`,
      { skipTenantHeader: true },
    );
    return res.announcements || [];
  },

  async track(id: string, event: 'view' | 'click' | 'dismiss'): Promise<void> {
    await api.post(`/api/announcements/${id}/track`, { event }, { skipTenantHeader: true });
  },
};

export const adminAnnouncementsApi = {
  async list(): Promise<PlatformAnnouncement[]> {
    const res = await api.get<{ announcements: PlatformAnnouncement[] }>(
      '/api/admin/announcements',
      { skipTenantHeader: true },
    );
    return res.announcements || [];
  },

  async create(payload: AnnouncementPayload): Promise<PlatformAnnouncement> {
    const res = await api.post<{ announcement: PlatformAnnouncement }>(
      '/api/admin/announcements',
      payload,
      { skipTenantHeader: true },
    );
    return res.announcement;
  },

  async update(id: string, payload: Partial<AnnouncementPayload>): Promise<PlatformAnnouncement> {
    const res = await api.put<{ announcement: PlatformAnnouncement }>(
      `/api/admin/announcements/${id}`,
      payload,
      { skipTenantHeader: true },
    );
    return res.announcement;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/api/admin/announcements/${id}`, { skipTenantHeader: true });
  },

  async broadcast(id: string): Promise<void> {
    await api.post(`/api/admin/announcements/${id}/broadcast`, {}, { skipTenantHeader: true });
  },

  async uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
    const origin = getBackendOrigin();
    const res = await fetch(`${origin}/api/admin/announcements/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || 'Falha ao enviar imagem.');
    }
    const data = await res.json();
    return data.url;
  },
};
