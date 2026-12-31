import type { MetadataRoute } from 'next';
import { getBrand } from '@/lib/brand-server';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const brand = getBrand();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard',
          '/api/',
          '/admin',
          '/wallet',
          '/transactions',
          '/notifications',
          '/profile',
          '/settings',
          '/referrals',
          '/otp',
        ],
      },
    ],
    sitemap: `${brand.url}/sitemap.xml`,
    host: brand.url,
  };
}
