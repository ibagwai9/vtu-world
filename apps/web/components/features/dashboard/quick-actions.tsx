/**
 * QuickActions — grid of primary service shortcuts on the dashboard
 * xs: 4-column grid (tighter icons)
 * lg+: same grid, larger touch targets
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { Phone, Wifi, Tv2, Zap, GraduationCap, ArrowRightLeft } from 'lucide-react';

import { cn } from '@/lib/utils';

interface Action {
  label: string;
  href: string;
  icon: React.ElementType;
  color: string; // CSS var for icon background tint
}

const ACTIONS: Action[] = [
  { label: 'Airtime',      href: '/dashboard/airtime',      icon: Phone,           color: 'var(--color-primary)' },
  { label: 'Data',         href: '/dashboard/data',          icon: Wifi,            color: 'var(--color-info)' },
  { label: 'Cable TV',     href: '/dashboard/cable-tv',      icon: Tv2,             color: 'var(--color-warning)' },
  { label: 'Electricity',  href: '/dashboard/electricity',   icon: Zap,             color: 'var(--color-accent)' },
  { label: 'Education',    href: '/education',     icon: GraduationCap,   color: 'var(--color-success)' },
  { label: 'Transactions', href: '/transactions',  icon: ArrowRightLeft,  color: 'var(--color-muted)' },
];

export function QuickActions() {
  return (
    <section aria-label="Quick actions">
      <h2 className="sr-only">Quick actions</h2>
      <div className="grid grid-cols-4 gap-3 lg:grid-cols-6">
        {ACTIONS.map(({ label, href, icon: Icon, color }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex flex-col items-center gap-2 rounded-[var(--radius-md)] p-3',
              'bg-[var(--color-surface)] border border-[var(--color-border)]',
              'transition-all duration-[var(--duration-fast)]',
              'hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5',
              'active:scale-95 focus-visible:outline-[var(--focus-ring-width)]',
              'focus-visible:outline-[var(--focus-ring-color)]',
              'focus-visible:outline-offset-[var(--focus-ring-offset)]'
            )}
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)]"
              style={{
                background: `color-mix(in srgb, ${color} 15%, transparent)`,
              }}
              aria-hidden="true"
            >
              <Icon
                className="h-5 w-5"
                style={{ color }}
                aria-hidden="true"
              />
            </span>
            <span className="text-center text-[var(--font-size-xs)] font-medium text-[var(--color-text-sub)] leading-tight">
              {label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
