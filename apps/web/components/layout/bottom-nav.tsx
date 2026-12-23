'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Grid3x3,
  ArrowLeftRight,
  Wallet,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  {
    label: 'Home',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Services',
    href: '/dashboard/airtime',
    icon: Grid3x3,
    // Services tab opens a service selector sheet in the full implementation
  },
  {
    label: 'History',
    href: '/transactions',
    icon: ArrowLeftRight,
  },
  {
    label: 'Wallet',
    href: '/wallet',
    icon: Wallet,
  },
  {
    label: 'Profile',
    href: '/profile',
    icon: User,
  },
] as const;

/**
 * BottomNav
 *
 * Mobile-only navigation bar (xs–md breakpoints).
 * Hidden on lg+ in favor of the Sidebar.
 * Height: var(--layout-bottom-nav-height) = 64px.
 * Minimum touch target per item: 44×44px.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <div
      className="flex items-center justify-around bg-[var(--color-surface)] border-t border-[var(--color-border)]"
      style={{
        height: 'var(--layout-bottom-nav-height)',
        boxShadow: '0 -4px 16px rgba(0,0,0,0.06)',
      }}
      role="navigation"
      aria-label="Main navigation"
    >
      {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(href + '/');

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex flex-col items-center justify-center gap-1 flex-1 touch-target',
              'transition-colors duration-[var(--duration-fast)]',
              isActive
                ? 'text-[var(--color-primary)]'
                : 'text-[var(--color-muted)] hover:text-[var(--color-text-sub)]',
            )}
            aria-current={isActive ? 'page' : undefined}
            aria-label={label}
          >
            <div className="relative">
              <Icon
                size={22}
                strokeWidth={isActive ? 2.5 : 1.75}
                aria-hidden="true"
              />
              {/* Active indicator dot */}
              {isActive && (
                <span
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-[var(--color-primary)]"
                  aria-hidden="true"
                />
              )}
            </div>
            <span
              className={cn(
                'text-[10px] font-medium leading-none',
                isActive ? 'font-semibold' : '',
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
