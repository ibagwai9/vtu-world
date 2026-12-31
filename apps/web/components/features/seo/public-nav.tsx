import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { getBrand } from '@/lib/brand-server';

const LINKS = [
  { label: 'Data prices', href: '/data' },
  { label: 'All prices', href: '/prices' },
  { label: 'Airtime', href: '/airtime' },
  { label: 'Electricity', href: '/electricity' },
  { label: 'Cable TV', href: '/cable-tv' },
];

export function PublicNav() {
  const brand = getBrand();
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_88%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 lg:px-8">
        <Link href="/" aria-label={`${brand.name} home`} className="rounded-[var(--radius-sm)]">
          <Logo size="md" />
        </Link>

        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center gap-5 overflow-x-auto pb-1 lg:order-none lg:w-auto lg:overflow-visible lg:pb-0"
        >
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-[length:var(--font-size-sm)] font-medium text-[var(--color-text-sub)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary)]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-[var(--radius-button)] px-3 text-[length:var(--font-size-sm)] font-medium text-[var(--color-primary)] transition-colors duration-[var(--duration-fast)] hover:bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-10 items-center rounded-[var(--radius-button)] bg-[var(--color-primary)] px-4 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
