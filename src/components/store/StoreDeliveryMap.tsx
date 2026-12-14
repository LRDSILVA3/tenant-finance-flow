import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DeliveryRadiusTier, storeAdminApi } from '@/services/storeApi';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';

interface StoreDeliveryMapProps {
  clientId: string;
  lat: number | null;
  lng: number | null;
  cep?: string | null;
  address?: string | null;
  maxRadiusKm: number;
  pricingMode: 'fixed' | 'per_km' | 'tiers';
  tiers?: DeliveryRadiusTier[];
  onLocationChange: (lat: number, lng: number, resolvedAddress?: string) => void;
}

const DEFAULT_CENTER: [number, number] = [-23.55052, -46.633308]; // São Paulo fallback

const TIER_COLORS = ['#16a34a', '#2563eb', '#f59e0b', '#dc2626', '#7c3aed'];

export const StoreDeliveryMap: React.FC<StoreDeliveryMapProps> = ({
  clientId,
  lat,
  lng,
  cep,
  address,
  maxRadiusKm,
  pricingMode,
  tiers = [],
  onLocationChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circlesLayerRef = useRef<L.LayerGroup | null>(null);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);

  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  const activeLat = hasCoords ? (lat as number) : DEFAULT_CENTER[0];
  const activeLng = hasCoords ? (lng as number) : DEFAULT_CENTER[1];

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [activeLat, activeLng],
      zoom: hasCoords ? 13 : 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'previna-store-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#EA1D2C;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:700;">★</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([activeLat, activeLng], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onLocationChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onLocationChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    const circlesGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    markerRef.current = marker;
    circlesLayerRef.current = circlesGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circlesLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update marker position & radius circles whenever coords, radius, or tiers change
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circles = circlesLayerRef.current;
    if (!map || !marker || !circles) return;

    marker.setLatLng([activeLat, activeLng]);
    circles.clearLayers();

    if (pricingMode === 'tiers' && tiers.length > 0) {
      const sorted = [...tiers]
        .filter(t => Number(t.max_km) > 0)
        .sort((a, b) => Number(b.max_km) - Number(a.max_km));

      sorted.forEach((tier, idx) => {
        const color = TIER_COLORS[idx % TIER_COLORS.length];
        const circle = L.circle([activeLat, activeLng], {
          radius: Number(tier.max_km) * 1000,
          color,
          fillColor: color,
          fillOpacity: 0.08,
          weight: 2,
        });
        circle.bindTooltip(
          `Até ${tier.max_km} km — ${Number(tier.fee) === 0 ? 'Grátis' : formatCurrency(Number(tier.fee))}`,
          { sticky: true },
        );
        circle.addTo(circles);
      });
    } else if (maxRadiusKm > 0) {
      const circle = L.circle([activeLat, activeLng], {
        radius: maxRadiusKm * 1000,
        color: '#EA1D2C',
        fillColor: '#EA1D2C',
        fillOpacity: 0.1,
        weight: 2,
      });
      circle.bindTooltip(`Raio de atendimento: ${maxRadiusKm} km`, { sticky: true });
      circle.addTo(circles);
    }

    const layers = circles.getLayers();
    if (layers.length > 0 && hasCoords) {
      const firstCircle = layers[0] as L.Circle;
      try {
        map.fitBounds(firstCircle.getBounds(), { padding: [20, 20], maxZoom: 14 });
      } catch {
        map.setView([activeLat, activeLng], 13);
      }
    } else {
      map.setView([activeLat, activeLng], hasCoords ? 13 : 11);
    }
  }, [activeLat, activeLng, hasCoords, maxRadiusKm, pricingMode, tiers]);

  const handleSearchAddress = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchText).trim();
    const cleanCep = (cep || '').replace(/\D/g, '');
    if (!q && !cleanCep && !address) {
      toast({
        title: 'Informe um endereço ou CEP',
        description: 'Digite o endereço da loja para posicionar o pino no mapa.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setSearching(true);
      const res = await storeAdminApi.geocodeAddress(clientId, {
        query: q || address || undefined,
        zipCode: cleanCep || undefined,
      });
      onLocationChange(Number(res.lat.toFixed(6)), Number(res.lng.toFixed(6)), res.displayName);
      toast({
        title: 'Localização encontrada!',
        description: res.displayName || `${res.lat.toFixed(4)}, ${res.lng.toFixed(4)}`,
      });
    } catch (err) {
      toast({
        title: 'Endereço não localizado',
        description: err instanceof Error ? err.message : 'Arraste o pino vermelho no mapa manualmente.',
        variant: 'destructive',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      toast({
        title: 'GPS indisponível',
        description: 'Seu navegador não suporta geolocalização.',
        variant: 'destructive',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        onLocationChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
        );
        toast({ title: 'Posição GPS aplicada no mapa!' });
      },
      () => {
        toast({
          title: 'Permissão negada',
          description: 'Arraste o pino no mapa ou busque pelo CEP/endereço.',
          variant: 'destructive',
        });
      },
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchAddress();
              }
            }}
            placeholder="Buscar endereço da loja no mapa (ex: Av. Paulista, 1000, São Paulo)..."
            className="pl-8 h-9 text-xs"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={searching}
          onClick={() => handleSearchAddress()}
          className="gap-1.5 h-9"
        >
          {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
          Posicionar Loja
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleUseBrowserGps}
          className="gap-1.5 h-9"
          title="Usar minha localização atual"
        >
          <Crosshair className="h-3.5 w-3.5" />
          GPS
        </Button>
      </div>

      <div
        ref={containerRef}
        className="w-full h-64 sm:h-72 rounded-lg border overflow-hidden z-0 relative bg-muted"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          {hasCoords
            ? `📍 Coordenadas da loja: ${activeLat.toFixed(5)}, ${activeLng.toFixed(5)} (clique no mapa ou arraste a estrela para ajustar)`
            : '⚠️ Loja ainda sem pino fixado — busque o endereço acima ou clique no mapa para ativar cálculo por distância.'}
        </span>
      </div>
    </div>
  );
};
