import type { Metadata, Viewport } from 'next';
import { Inter, Manrope } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { QueryProvider } from '@/components/providers/query-provider';
import { AuthProvider } from '@/components/providers/auth-provider';
import { ToastProvider } from '@/components/providers/toast-provider';
import { BrandProvider } from '@/components/providers/brand-provider';
import { JsonLd } from '@/components/features/seo/json-ld';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';
import '@/styles/tokens.css';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return {
    metadataBase: new URL(brand.url),
    applicationName: brand.name,
    title: {
      default: `Cheap Mobile Data, Airtime & Bills | ${brand.name}`,
      template: `%s | ${brand.name}`,
    },
    description: `Buy cheap mobile data and airtime for MTN, Airtel, Glo and 9mobile. Pay bills in naira from one ${brand.name} wallet.`,
    manifest: '/manifest.json',
    icons: {
      icon: '/brand/zenvtu-mark.png',
      apple: '/apple-icon.png',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: brand.name,
    },
    formatDetection: {
      telephone: false,
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0F6E5C' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0F0E' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const brand = getBrand();
  return (
    <html
      lang="en-NG"
      className={`${inter.variable} ${manrope.variable}`}
      suppressHydrationWarning
    >
      <body>
        <BrandProvider brand={brand}>
          <JsonLd data={organizationJsonLd(brand)} />
          <JsonLd data={websiteJsonLd(brand)} />
          <ThemeProvider>
            <QueryProvider>
              <AuthProvider>
                <ToastProvider>
                  {children}
                </ToastProvider>
              </AuthProvider>
            </QueryProvider>
          </ThemeProvider>
        </BrandProvider>
      </body>
    </html>
  );
}
