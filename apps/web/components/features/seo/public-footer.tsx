import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { getBrand } from '@/lib/brand-server';

const DATA_LINKS = [
  { label: 'Cheap mobile data', href: '/data' },
  { label: 'MTN data prices', href: '/data/mtn' },
  { label: 'Airtel data prices', href: '/data/airtel' },
  { label: 'Glo data prices', href: '/data/glo' },
  { label: '9mobile data prices', href: '/data/9mobile' },
  { label: 'All bundle prices', href: '/prices' },
];

const SERVICE_LINKS = [
  { label: 'Airtime top up', href: '/airtime' },
  { label: 'Electricity bills', href: '/electricity' },
  { label: 'Cable TV', href: '/cable-tv' },
];

const ACCOUNT_LINKS = [
  { label: 'Sign in', href: '/login' },
  { label: 'Create account', href: '/register' },
  { label: 'Forgot password', href: '/forgot-password' },
];

export function PublicFooter() {
  const brand = getBrand();
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 lg:px-8 lg:py-16">
        <div className="grid grid-cols-2 gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
          <div className="col-span-2 lg:col-span-1">
            <Logo size="md" />
            <p className="mt-4 max-w-xs text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
              One wallet for cheap mobile data, airtime and everyday bills. Fast, clear and
              receipt-backed.
            </p>
            <p className="mt-3 text-[length:var(--font-size-xs)] font-medium text-[var(--color-muted-2)]">
              {brand.domain} · Powered by Elite Edutech Systems
            </p>
          </div>

          <div>
            <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
              Data prices
            </h3>
            <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              {DATA_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-[var(--color-primary)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
              Services
            </h3>
            <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              {SERVICE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-[var(--color-primary)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
              Account
            </h3>
            <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-[var(--color-primary)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[var(--color-border)] pt-6 text-[length:var(--font-size-xs)] text-[var(--color-muted)] lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} {brand.name}. All rights reserved. Powered by Elite Edutech Systems.</p>
          <p>Wallet funding secured by Paystack.</p>
        </div>
      </div>
    </footer>
  );
}
