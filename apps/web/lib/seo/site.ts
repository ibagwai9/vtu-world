import type { Metadata } from 'next';
import { getBrand } from '@/lib/brand-server';
import type { Brand } from '@/lib/brand';

export const SITE_LOCALE = 'en_NG';
export const OG_IMAGE_PATH = '/brand/og-image.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const LOGO_PATH = '/brand/zenvtu-mark.png';

/** Real timestamp of the last content/catalogue deploy. */
export const SITE_LAST_MODIFIED = new Date();

export function absoluteUrl(path: string, brand: Brand = getBrand()): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${brand.url}${path.startsWith('/') ? path : `/${path}`}`;
}

interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}

export function pageMetadata({
  title,
  description,
  path,
  noIndex = false,
}: PageMetaInput): Metadata {
  const brand = getBrand();
  const url = absoluteUrl(path, brand);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: brand.name,
      locale: SITE_LOCALE,
      url,
      title,
      description,
      images: [
        {
          url: OG_IMAGE_PATH,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          alt: brand.ogAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

export function organizationJsonLd(brand: Brand = getBrand()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${brand.url}/#organization`,
    name: brand.name,
    alternateName: brand.alternateName,
    url: brand.url,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl(LOGO_PATH, brand),
      width: 256,
      height: 256,
    },
    image: absoluteUrl(OG_IMAGE_PATH, brand),
    description: brand.description,
    parentOrganization: {
      '@type': 'Organization',
      name: 'Elite Edutech Systems',
    },
    areaServed: {
      '@type': 'Country',
      name: 'Nigeria',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      url: `${brand.url}/register`,
      availableLanguage: ['en'],
    },
  };
}

export function websiteJsonLd(brand: Brand = getBrand()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${brand.url}/#website`,
    name: brand.name,
    url: brand.url,
    inLanguage: 'en-NG',
    publisher: { '@id': `${brand.url}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${brand.url}/prices?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(items: BreadcrumbItem[], brand: Brand = getBrand()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, brand),
    })),
  };
}

export interface FaqItem {
  q: string;
  a: string;
}

export function faqJsonLd(faqs: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}
