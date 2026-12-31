export interface ApiBrand {
  key: 'zenvtu' | 'elitevtu';
  name: string;
  domain: string;
  url: string;
  senderId: string;
  emailDomain: string;
}

export const ZENVTU_BRAND: ApiBrand = {
  key: 'zenvtu',
  name: 'ZenVTU',
  domain: 'zenvtu.com',
  url: 'https://zenvtu.com',
  senderId: 'ZenVTU',
  emailDomain: 'zenvtu.com',
};

export const ELITEVTU_BRAND: ApiBrand = {
  key: 'elitevtu',
  name: 'EliteVTU',
  domain: 'elitevtu.com.ng',
  url: 'https://elitevtu.com.ng',
  senderId: 'EliteVTU',
  emailDomain: 'elitevtu.com.ng',
};

type RequestLike = { headers?: Record<string, unknown> } | undefined;

function headerValue(req: RequestLike, name: string): string | undefined {
  const raw = req?.headers?.[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : undefined;
}

function toHost(value?: string): string {
  if (!value) return '';
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    // Not a URL (plain host header)
  }
  return value
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .split('/')[0]
    .replace(/:\d+$/, '');
}

function isEliteHost(host: string): boolean {
  return host === 'elitevtu.com.ng' || host.endsWith('.elitevtu.com.ng');
}

function isZenHost(host: string): boolean {
  return host === 'zenvtu.com' || host.endsWith('.zenvtu.com');
}

/**
 * Pick the brand from the request. Checks Origin/Referer first (browser calls
 * to the API), then the Host header. Defaults to ZenVTU.
 */
export function brandFromRequest(req: RequestLike): ApiBrand {
  for (const value of [headerValue(req, 'origin'), headerValue(req, 'referer')]) {
    const host = toHost(value);
    if (isEliteHost(host)) return ELITEVTU_BRAND;
    if (isZenHost(host)) return ZENVTU_BRAND;
  }
  const host = toHost(headerValue(req, 'x-forwarded-host') ?? headerValue(req, 'host'));
  if (isEliteHost(host)) return ELITEVTU_BRAND;
  return ZENVTU_BRAND;
}
