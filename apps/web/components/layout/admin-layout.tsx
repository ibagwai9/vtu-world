'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Users,
  Plugs,
  Palette,
  ShieldCheck,
  ScrollText,
  Settings,
  LayoutDashboard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { TopBar } from './top-bar';

const ADMIN_NAV = [
  { label: 'Overview', href: '/admin/analytics', icon: BarChart3 },
  { label: 'Users', href: '/admin/users', icon: Users },
  { label: 'Providers', href: '/admin/providers', icon: Plugs },
  { label: 'Theme Manager', href: '/admin/theme-manager', icon: Palette },
  { label: 'Roles & Perms', href: '/admin/roles-permissions', icon: ShieldCheck },
  { label: 'Audit Logs', href: '/admin/audit-logs', icon: ScrollText },
  { label: 'System Config', href: '/admin/system-config', icon: Settings },
] as const;

/**
 * AdminLayout
 *
 * Role-gated layout for admin route group.
 * Always shows a full sidebar (no bottom nav — admins use desktop).
 * Guard check (redirect to /login if not admin) is handled by middleware.
 */
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-[var(--color-bg)]">
      {/* Admin Sidebar */}
      <aside
        className="flex flex-col h-screen sticky top-0 bg-[var(--color-secondary)] border-r border-[var(--color-border-dark)]"
        style={{ width: 'var(--layout-sidebar-width)', minWidth: 'var(--layout-sidebar-width)' }}
        aria-label="Admin navigation"
      >
        {/* Logo */}
        <div
          className="flex items-center gap-2 px-4 border-b border-white/10 shrink-0"
          style={{ height: 'var(--layout-topbar-height)' }}
        >
          <div
            className="h-7 w-7 rounded-[var(--radius-xs)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--color-accent)' }}
            aria-hidden="true"
          >
            <span className="font-display text-xs font-bold text-[var(--color-secondary)]">V</span>
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">VTU Admin</p>
            <p className="text-[10px] text-white/50">Control Panel</p>
          </div>
        </div>

        {/* Back to app */}
        <div className="px-3 pt-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-colors duration-[var(--duration-fast)]"
          >
            <LayoutDashboard size={14} aria-hidden="true" />
            Back to App
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3" aria-label="Admin navigation">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-white/40">
            Admin
          </p>
          <ul role="list" className="flex flex-col gap-0.5">
            {ADMIN_NAV.map(({ label, href, icon: Icon }) => {
              const isActive = pathname === href || pathname.startsWith(href + '/');
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={cn(
                      'flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium',
                      'transition-colors duration-[var(--duration-fast)]',
                      isActive
                        ? 'bg-[var(--color-accent)] text-[var(--color-secondary)]'
                        : 'text-white/70 hover:bg-white/10 hover:text-white',
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={17} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      {/* Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar />
        <main id="main-content" className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
