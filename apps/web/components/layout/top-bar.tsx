'use client';

import Link from 'next/link';
import { Bell, Sun, Moon, Menu } from 'lucide-react';
import { useTheme } from '@/lib/hooks/use-theme';
import { cn } from '@/lib/utils';

/**
 * TopBar
 *
 * xs–md: Show logo + notification bell + hamburger (for drawer).
 * lg+:   Show page title area + search + notification bell + theme toggle + profile.
 */
export function TopBar() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <header
      className="sticky top-0 z-[var(--z-raised)] flex items-center justify-between gap-4 bg-[var(--color-surface)]/95 backdrop-blur-sm border-b border-[var(--color-border)] px-4 lg:px-6"
      style={{ height: 'var(--layout-topbar-height)' }}
    >
      {/* Left: mobile logo / desktop breadcrumb placeholder */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile logo — hidden on desktop where sidebar shows it */}
        <Link
          href="/dashboard"
          className="flex items-center gap-2 lg:hidden"
          aria-label="VTU Platform home"
        >
          <div
            className="h-8 w-8 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--color-primary)' }}
            aria-hidden="true"
          >
            <span className="font-display text-sm font-bold text-white">V</span>
          </div>
          <span className="font-display font-bold text-[var(--color-text)]">VTU Platform</span>
        </Link>

        {/* Desktop: breadcrumb / page title injected by page via slot or context */}
        <div id="topbar-title" className="hidden lg:block" aria-live="polite" />
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-1 shrink-0">
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className={cn(
            'touch-target rounded-[var(--radius-sm)]',
            'text-[var(--color-muted)] hover:text-[var(--color-text)]',
            'hover:bg-[var(--color-surface-2)] transition-colors duration-[var(--duration-fast)]',
          )}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>

        {/* Notifications */}
        <Link
          href="/notifications"
          className={cn(
            'touch-target relative rounded-[var(--radius-sm)]',
            'text-[var(--color-muted)] hover:text-[var(--color-text)]',
            'hover:bg-[var(--color-surface-2)] transition-colors duration-[var(--duration-fast)]',
          )}
          aria-label="Notifications"
        >
          <Bell size={18} aria-hidden="true" />
          {/* Unread badge — count driven by notification store */}
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--color-danger)]"
            aria-label="Unread notifications"
          />
        </Link>

        {/* Mobile menu (hamburger) — opens secondary drawer */}
        <button
          className={cn(
            'lg:hidden touch-target rounded-[var(--radius-sm)]',
            'text-[var(--color-muted)] hover:text-[var(--color-text)]',
            'hover:bg-[var(--color-surface-2)] transition-colors duration-[var(--duration-fast)]',
          )}
          aria-label="Open menu"
          aria-haspopup="true"
          // TODO: connect to drawer state store
        >
          <Menu size={20} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
