export type BrandKey = 'zenvtu' | 'elitevtu';

export interface Brand {
  key: BrandKey;
  /** Wordmark and page title name shown to users. */
  name: string;
  /** Public domain without www. */
  domain: string;
  /** Canonical origin, e.g. https://zenvtu.com */
  url: string;
  /** SMS sender ID. */
  senderId: string;
  /** Domain used for generated customer email addresses. */
  emailDomain: string;
  alternateName: string;
  description: string;
  ogAlt: string;
}

export const BRANDS: Record<BrandKey, Brand> = {
  zenvtu: {
    key: 'zenvtu',
    name: 'ZenVTU',
    domain: 'zenvtu.com',
    url: 'https://zenvtu.com',
    senderId: 'ZenVTU',
    emailDomain: 'zenvtu.com',
    alternateName: 'ZenVTU Nigeria',
    description:
      'ZenVTU is a Nigerian wallet for cheap mobile data, airtime, electricity and cable TV payments. Powered by Elite Edutech Systems.',
    ogAlt: 'ZenVTU — cheap mobile data, airtime and bills in Nigeria',
  },
  elitevtu: {
    key: 'elitevtu',
    name: 'EliteVTU',
    domain: 'elitevtu.com.ng',
    url: 'https://elitevtu.com.ng',
    senderId: 'EliteVTU',
    emailDomain: 'elitevtu.com.ng',
    alternateName: 'EliteVTU Nigeria',
    description:
      'EliteVTU is a Nigerian wallet for cheap mobile data, airtime, electricity and cable TV payments. Powered by Elite Edutech Systems.',
    ogAlt: 'EliteVTU — cheap mobile data, airtime and bills in Nigeria',
  },
};

export const DEFAULT_BRAND = BRANDS.zenvtu;

/** Pick the brand from a Host header value (may include a port). */
export function brandFromHost(host?: string | null): Brand {
  const clean = (host ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
  if (
    clean === 'elitevtu.com.ng' ||
    clean === 'www.elitevtu.com.ng' ||
    clean.endsWith('.elitevtu.com.ng')
  ) {
    return BRANDS.elitevtu;
  }
  return BRANDS.zenvtu;
}
