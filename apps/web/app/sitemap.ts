import type { MetadataRoute } from 'next';
import { NETWORKS } from '@/lib/seo/catalog';
import { SITE_LAST_MODIFIED, absoluteUrl } from '@/lib/seo/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = SITE_LAST_MODIFIED;

  const staticPages: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'daily', priority: 1 },
    { path: '/data', changeFrequency: 'daily', priority: 0.9 },
    { path: '/prices', changeFrequency: 'daily', priority: 0.8 },
    { path: '/airtime', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/electricity', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/cable-tv', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/login', changeFrequency: 'monthly', priority: 0.3 },
    { path: '/register', changeFrequency: 'monthly', priority: 0.3 },
    { path: '/forgot-password', changeFrequency: 'monthly', priority: 0.2 },
  ];

  return [
    ...staticPages.map((page) => ({
      url: absoluteUrl(page.path),
      lastModified,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    ...NETWORKS.map((network) => ({
      url: absoluteUrl(`/data/${network.slug}`),
      lastModified,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ];
}
