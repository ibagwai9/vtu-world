import { headers } from 'next/headers';
import { brandFromHost } from '@/lib/brand';

export const dynamic = 'force-dynamic';

export function GET() {
  const h = headers();
  const brand = brandFromHost(h.get('x-forwarded-host') ?? h.get('host'));

  return Response.json({
    name: brand.name,
    short_name: brand.name,
    description: `Buy airtime, data, pay bills instantly on ${brand.name}`,
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F9F8',
    theme_color: '#0F6E5C',
    orientation: 'portrait',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
    categories: ['finance', 'utilities'],
    lang: 'en',
  });
}
