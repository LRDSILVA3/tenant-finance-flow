const DEFAULT_PLATFORM_HOSTS = [
  'localhost',
  '127.0.0.1',
  'previna.newfeel.com.br',
  'previna.com.br',
  'app.previna.com.br',
];

function getPlatformHosts(): string[] {
  const configured = (import.meta.env.VITE_PLATFORM_DOMAINS || '')
    .split(',')
    .map((h: string) => h.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_PLATFORM_HOSTS, ...configured]));
}

/**
 * Returns true when the current hostname belongs to a merchant's custom white-label domain
 * (e.g. `loja.atelieraura.com.br`), rather than the SaaS platform host or local IP.
 */
export function isCustomStoreDomain(hostname?: string): boolean {
  const raw = (
    hostname !== undefined
      ? hostname
      : typeof window !== 'undefined'
        ? window.location.hostname
        : ''
  )
    .toLowerCase()
    .trim();

  if (!raw) return false;
  // Local IPv4 addresses (e.g. 192.168.1.13) are never custom domains
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(raw)) return false;

  const platformHosts = getPlatformHosts();
  if (platformHosts.includes(raw)) return false;

  return raw.includes('.');
}

export function getCnameTargetHost(): string {
  const configured = (import.meta.env.VITE_CUSTOM_DOMAIN_CNAME_TARGET || '').trim();
  if (configured) return configured;
  if (typeof window !== 'undefined' && !/^(localhost|127\.|192\.168\.)/.test(window.location.hostname)) {
    return window.location.hostname;
  }
  return 'previna.newfeel.com.br';
}
