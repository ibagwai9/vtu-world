'use client';

/**
 * LandingNav — public site header
 * xs (360px): logo + hamburger, menu opens as a full-width dropdown panel
 * lg (768px+): logo + inline section links + auth actions
 * Uses CSS variable tokens only.
 */

import * as React from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { useBrand } from '@/components/providers/brand-provider';

const LINKS = [
  { label: 'Data prices', href: '/data' },
  { label: 'All prices', href: '/prices' },
  { label: 'Airtime', href: '/airtime' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
];

export function LandingNav() {
  const brand = useBrand();
  const [open, setOpen] = React.useState(false);

  function close() {
    setOpen(false);
  }

  return (
    <header
      className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_86%,transparent)] backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 lg:h-20 lg:px-8">
        <Link
          href="/"
          aria-label={`${brand.name} home`}
          className="rounded-[var(--radius-sm)]"
          onClick={close}
        >
          <Logo size="md" />
        </Link>

        {/* Desktop links */}
        <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[length:var(--font-size-sm)] font-medium text-[var(--color-text-sub)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-[var(--radius-button)] px-4 text-[length:var(--font-size-sm)] font-medium text-[var(--color-primary)] transition-colors duration-[var(--duration-fast)] hover:bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-10 items-center rounded-[var(--radius-button)] bg-[var(--color-primary)] px-5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
          >
            Get started
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:bg-[var(--color-surface-2)] lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div
          id="landing-mobile-menu"
          className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-5 lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={close}
                className="border-b border-[var(--color-border)] py-3 text-[length:var(--font-size-base)] font-medium text-[var(--color-text-sub)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-3">
            <Link
              href="/login"
              onClick={close}
              className="inline-flex h-12 items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[length:var(--font-size-base)] font-medium text-[var(--color-text)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              onClick={close}
              className="inline-flex h-12 items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-primary)] text-[length:var(--font-size-base)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)]"
            >
              Get started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
