'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell, Sun, Moon, Menu,
  User, Settings, LogOut, ChevronDown, ShieldCheck,
} from 'lucide-react';
import { useTheme } from '@/lib/hooks/use-theme';
import { useAuthStore } from '@/lib/stores/auth.store';
import { apiClient, getOrCreateDeviceId } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/ui/logo';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';

/**
 * TopBar
 *
 * xs–md: Show logo + notification bell + hamburger (for drawer).
 * lg+:   Show page title area + notification bell + theme toggle + profile dropdown.
 *
 * Profile dropdown (top-right):
 *   - Shows user's phone / email initial as avatar
 *   - Links: My Profile, Settings
 *   - If user has admin role → Admin Panel link
 *   - Separator → Log out
 */
export function TopBar() {
  const { isDark, toggleTheme } = useTheme();
  const router = useRouter();

  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  // ── Logout ──────────────────────────────────────────────────────────────
  async function handleLogout() {
    try {
      // Tell the server to revoke the refresh token (httpOnly cookie).
      // Fire-and-forget — we clear local state regardless of server response.
      await apiClient.post('/auth/logout', { deviceId: getOrCreateDeviceId() });
    } catch {
      // Ignore network errors — local state is cleared either way
    } finally {
      apiClient.forgetSession();
      clearAuth();
      // Clear any session data
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('vtu:user');
      }
      router.replace('/login');
    }
  }

  // ── Avatar initials ──────────────────────────────────────────────────────
  const initials = (() => {
    if (!user) return '?';
    if (user.email) return user.email[0]?.toUpperCase() ?? '?';
    // Phone: use the digit before the last 4 as initial
    const digits = user.phone.replace(/\D/g, '');
    return digits.slice(-4, -3) || digits[0] || '?';
  })();

  const displayName = user?.email ?? user?.phone ?? 'Account';

  // Detect admin role — UserProfile.roles doesn't exist yet but we guard safely
  const isAdmin = (user as unknown as { roles?: string[] })?.roles?.some(
    (r) => ['super_admin', 'support', 'finance'].includes(r),
  ) ?? false;

  // ── Avatar trigger ───────────────────────────────────────────────────────
  const avatarTrigger = (
    <div
      className={cn(
        'flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1',
        'hover:bg-[var(--color-surface-2)] transition-colors duration-[var(--duration-fast)]',
        'select-none',
      )}
      aria-label="Account menu"
    >
      {/* Avatar circle */}
      <span
        className={cn(
          'flex items-center justify-center',
          'size-8 rounded-full shrink-0',
          'bg-[var(--color-primary)] text-white',
          'text-sm font-semibold leading-none',
        )}
        aria-hidden="true"
      >
        {initials}
      </span>

      {/* Name — desktop only */}
      <span className="hidden lg:block text-sm font-medium text-[var(--color-text)] max-w-[8rem] truncate">
        {displayName}
      </span>

      <ChevronDown
        size={14}
        className="hidden lg:block text-[var(--color-muted)] shrink-0"
        aria-hidden="true"
      />
    </div>
  );

  return (
    <header
      className="sticky top-0 z-[var(--z-raised)] flex items-center justify-between gap-4 bg-[var(--color-surface)]/95 backdrop-blur-sm border-b border-[var(--color-border)] px-4 lg:px-6"
      style={{ height: 'var(--layout-topbar-height)' }}
    >
      {/* ── Left: mobile logo / desktop breadcrumb slot ────────────────────── */}
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 lg:hidden"
          aria-label="VTU Platform home"
        >
          <Logo size="sm" />
        </Link>

        {/* Desktop breadcrumb / page title injected by pages via portal */}
        <div id="topbar-title" className="hidden lg:block" aria-live="polite" />
      </div>

      {/* ── Right: actions ─────────────────────────────────────────────────── */}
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
          {isDark
            ? <Sun size={18} aria-hidden="true" />
            : <Moon size={18} aria-hidden="true" />}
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
          {/* Unread dot — connect to notification store in Phase 2 */}
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--color-danger)]"
            aria-hidden="true"
          />
        </Link>

        {/* Mobile hamburger */}
        <button
          className={cn(
            'lg:hidden touch-target rounded-[var(--radius-sm)]',
            'text-[var(--color-muted)] hover:text-[var(--color-text)]',
            'hover:bg-[var(--color-surface-2)] transition-colors duration-[var(--duration-fast)]',
          )}
          aria-label="Open menu"
          aria-haspopup="true"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        {/* Profile dropdown */}
        <DropdownMenu trigger={avatarTrigger} align="end">
          {/* Header: name + phone */}
          <div className="px-3 py-2 border-b border-[var(--color-border)]">
            <p className="text-sm font-semibold text-[var(--color-text)] truncate max-w-[12rem]">
              {user?.email ?? user?.phone ?? 'My Account'}
            </p>
            {user?.email && (
              <p className="text-xs text-[var(--color-muted)] truncate max-w-[12rem] mt-0.5">
                {user.phone}
              </p>
            )}
          </div>

          <DropdownMenuLabel>Account</DropdownMenuLabel>

          <DropdownMenuItem icon={<User size={14} />} href="/profile">
            My Profile
          </DropdownMenuItem>

          <DropdownMenuItem icon={<Settings size={14} />} href="/settings">
            Settings
          </DropdownMenuItem>

          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Admin</DropdownMenuLabel>
              <DropdownMenuItem icon={<ShieldCheck size={14} />} href="/admin">
                Admin Panel
              </DropdownMenuItem>
            </>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            icon={<LogOut size={14} />}
            variant="danger"
            onClick={handleLogout}
          >
            Log out
          </DropdownMenuItem>
        </DropdownMenu>
      </div>
    </header>
  );
}
