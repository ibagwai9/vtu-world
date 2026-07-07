'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Smartphone,
  Wifi,
  Tv2,
  Zap,
  GraduationCap,
  ArrowLeftRight,
  Wallet,
  Bell,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Share2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Wallet', href: '/wallet', icon: Wallet },
      { label: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Services',
    items: [
      { label: 'Airtime', href: '/airtime', icon: Smartphone },
      { label: 'Data', href: '/data', icon: Wifi },
      { label: 'Cable TV', href: '/cable-tv', icon: Tv2 },
      { label: 'Electricity', href: '/electricity', icon: Zap },
      { label: 'Education', href: '/education', icon: GraduationCap },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'Referrals', href: '/referrals', icon: Share2 },
      { label: 'Notifications', href: '/notifications', icon: Bell },
      { label: 'Profile', href: '/profile', icon: Users },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
] as const;

/**
 * Sidebar
 *
 * Desktop navigation (lg+).
 * Two states: expanded (240px) and rail/collapsed (64px).
 * Width controlled by CSS vars for theme compatibility.
 */
export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const sidebarWidth = collapsed
    ? 'var(--layout-sidebar-rail-width)'
    : 'var(--layout-sidebar-width)';

  return (
    <aside
      className="flex flex-col h-screen bg-[var(--color-surface)] border-r border-[var(--color-border)] sticky top-0 transition-all duration-[var(--duration-normal)] ease-[var(--ease-in-out)]"
      style={{ width: sidebarWidth, minWidth: sidebarWidth }}
      aria-label="Sidebar navigation"
    >
      {/* Logo + collapse toggle */}
      <div
        className={cn(
          'flex items-center border-b border-[var(--color-border)] shrink-0',
          collapsed ? 'justify-center px-0 py-5' : 'justify-between px-4 py-5',
        )}
        style={{ height: 'var(--layout-topbar-height)' }}
      >
        {!collapsed && (
          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            <div
              className="h-8 w-8 shrink-0 rounded-[var(--radius-sm)] flex items-center justify-center"
              style={{ background: 'var(--color-primary)' }}
              aria-hidden="true"
            >
              <span className="font-display text-sm font-bold text-white">V</span>
            </div>
            <span className="font-display font-bold text-[var(--color-text)] truncate">
              VTU Platform
            </span>
          </Link>
        )}

        {collapsed && (
          <Link
            href="/dashboard"
            aria-label="VTU Platform home"
            className="h-8 w-8 rounded-[var(--radius-sm)] flex items-center justify-center"
            style={{ background: 'var(--color-primary)' }}
          >
            <span className="font-display text-sm font-bold text-white">V</span>
          </Link>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            'touch-target rounded-[var(--radius-sm)] text-[var(--color-muted)]',
            'hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]',
            'transition-colors duration-[var(--duration-fast)]',
            collapsed && 'absolute -right-3 top-4 bg-[var(--color-surface)] border border-[var(--color-border)] shadow-sm h-6 w-6 min-h-0 min-w-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-4 px-2" aria-label="Main navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-6">
            {!collapsed && (
              <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted-2)]">
                {section.label}
              </p>
            )}

            <ul role="list" className="flex flex-col gap-0.5">
              {section.items.map(({ label, href, icon: Icon }) => {
                const isActive =
                  pathname === href || (href !== '/dashboard' && pathname.startsWith(href + '/'));

                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className={cn(
                        'flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5',
                        'transition-colors duration-[var(--duration-fast)]',
                        'text-sm font-medium',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)]'
                          : 'text-[var(--color-text-sub)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]',
                      )}
                      aria-current={isActive ? 'page' : undefined}
                      title={collapsed ? label : undefined}
                    >
                      <Icon
                        size={18}
                        strokeWidth={isActive ? 2.5 : 1.75}
                        aria-hidden="true"
                        className="shrink-0"
                      />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* User avatar / sign out at bottom */}
      <div
        className={cn(
          'shrink-0 border-t border-[var(--color-border)] p-3',
          collapsed && 'flex justify-center',
        )}
      >
        {/* TODO: UserAvatarMenu — shows avatar, name, and sign-out */}
        <div
          className={cn(
            'flex items-center gap-3 rounded-[var(--radius-sm)] p-2',
            'hover:bg-[var(--color-surface-2)] cursor-pointer transition-colors duration-[var(--duration-fast)]',
          )}
        >
          <div
            className="h-8 w-8 shrink-0 rounded-full bg-[var(--color-primary)] flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="text-xs font-bold text-white">U</span>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--color-text)] truncate">User Name</p>
              <p className="text-xs text-[var(--color-muted)] truncate">user@example.com</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
