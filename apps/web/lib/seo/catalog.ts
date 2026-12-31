import { BUNDLES, CATALOG_SNAPSHOT, type CatalogBundle } from './catalog-data';

export type { CatalogBundle };
export { CATALOG_SNAPSHOT };

export type NetworkSlug = 'mtn' | 'airtel' | 'glo' | '9mobile';

export interface NetworkInfo {
  slug: NetworkSlug;
  name: string;
  longName: string;
}

export const NETWORKS: NetworkInfo[] = [
  { slug: 'mtn', name: 'MTN', longName: 'MTN Nigeria' },
  { slug: 'airtel', name: 'Airtel', longName: 'Airtel Nigeria' },
  { slug: 'glo', name: 'Glo', longName: 'Globacom' },
  { slug: '9mobile', name: '9mobile', longName: '9mobile Nigeria' },
];

export const CATEGORY_LABELS: Record<CatalogBundle['category'], string> = {
  SME: 'SME',
  GIFTING: 'Gifting',
  CORPORATE_GIFTING: 'Corporate Gifting',
};

export function isNetworkSlug(value: string): value is NetworkSlug {
  return NETWORKS.some((network) => network.slug === value);
}

export function getNetwork(slug: string): NetworkInfo | undefined {
  return NETWORKS.find((network) => network.slug === slug);
}

export function getBundles(network?: NetworkSlug): CatalogBundle[] {
  if (!network) return BUNDLES;
  return BUNDLES.filter((bundle) => bundle.network === network);
}

export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kobo / 100);
}

/** Parse a size label such as 1.5GB or 200MB into megabytes. */
export function parseSizeMb(size: string | null): number | null {
  if (!size) return null;
  const match = /([\d.]+)\s*(GB|MB)/i.exec(size);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return match[2].toUpperCase() === 'GB' ? value * 1024 : value;
}

/** Price per GB in kobo, or null when the bundle has no data size. */
export function pricePerGbKobo(bundle: CatalogBundle): number | null {
  const sizeMb = parseSizeMb(bundle.dataSize);
  if (!sizeMb) return null;
  return Math.round(bundle.priceKobo / (sizeMb / 1024));
}

export function getCheapestBundle(bundles: CatalogBundle[]): CatalogBundle | undefined {
  return [...bundles].sort((a, b) => a.priceKobo - b.priceKobo)[0];
}

export function getCheapestPerGb(
  bundles: CatalogBundle[],
  options: { minSizeMb?: number; maxSizeMb?: number } = {},
): { bundle: CatalogBundle; perGbKobo: number } | undefined {
  const { minSizeMb = 0, maxSizeMb = Number.POSITIVE_INFINITY } = options;
  return bundles
    .map((bundle) => {
      const sizeMb = parseSizeMb(bundle.dataSize);
      const perGbKobo = pricePerGbKobo(bundle);
      if (!sizeMb || perGbKobo === null || sizeMb < minSizeMb || sizeMb > maxSizeMb) return null;
      return { bundle, perGbKobo };
    })
    .filter((item): item is { bundle: CatalogBundle; perGbKobo: number } => item !== null)
    .sort((a, b) => a.perGbKobo - b.perGbKobo)[0];
}

/** Cheapest bundle that has a specific size, e.g. 1GB (matches 1GB and 1.0GB). */
export function getCheapestAtSize(
  bundles: CatalogBundle[],
  sizeMb: number,
): CatalogBundle | undefined {
  return bundles
    .filter((bundle) => {
      const bundleSize = parseSizeMb(bundle.dataSize);
      return bundleSize !== null && Math.abs(bundleSize - sizeMb) < 1;
    })
    .sort((a, b) => a.priceKobo - b.priceKobo)[0];
}

export function filterBundles(bundles: CatalogBundle[], query: string): CatalogBundle[] {
  const term = query.trim().toLowerCase();
  if (!term) return bundles;
  const terms = term.split(/\s+/).filter(Boolean);
  return bundles.filter((bundle) => {
    const haystack = [
      bundle.network,
      getNetwork(bundle.network)?.name ?? '',
      bundle.name,
      bundle.dataSize ?? '',
      bundle.validity ?? '',
      CATEGORY_LABELS[bundle.category],
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((word) => haystack.includes(word));
  });
}

/** Schema.org ItemList of Products with Offer prices for tables that show prices. */
export function bundleItemListJsonLd(
  name: string,
  bundles: CatalogBundle[],
  pageUrl: string,
  sellerId = 'https://zenvtu.com/#organization',
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: bundles.length,
    itemListElement: bundles.map((bundle, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: `${getNetwork(bundle.network)?.name ?? bundle.network} ${bundle.name}`,
        category: 'Mobile data bundle',
        brand: {
          '@type': 'Brand',
          name: getNetwork(bundle.network)?.name ?? bundle.network,
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'NGN',
          price: (bundle.priceKobo / 100).toFixed(2),
          availability: 'https://schema.org/InStock',
          url: pageUrl,
          seller: { '@id': sellerId },
        },
      },
    })),
  };
}

export function singleProductJsonLd(
  bundle: CatalogBundle,
  pageUrl: string,
  sellerId = 'https://zenvtu.com/#organization',
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${getNetwork(bundle.network)?.name ?? bundle.network} ${bundle.name}`,
    category: 'Mobile data bundle',
    brand: {
      '@type': 'Brand',
      name: getNetwork(bundle.network)?.name ?? bundle.network,
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'NGN',
      price: (bundle.priceKobo / 100).toFixed(2),
      availability: 'https://schema.org/InStock',
      url: pageUrl,
      seller: { '@id': sellerId },
    },
  };
}
