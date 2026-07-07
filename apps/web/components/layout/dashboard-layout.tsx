'use client';

import { Sidebar } from './sidebar';
import { BottomNav } from './bottom-nav';
import { TopBar } from './top-bar';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/**
 * DashboardLayout
 *
 * xs/sm/md (< 768px): TopBar + BottomNav. Sidebar hidden.
 * lg+ (≥ 768px):      Sidebar (collapsible rail) + TopBar. BottomNav hidden.
 */
export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="flex min-h-screen bg-[var(--color-bg)]">
      {/* Desktop sidebar — hidden on mobile */}
      <aside className="hidden lg:flex">
        <Sidebar />
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar />

        <main
          id="main-content"
          className="flex-1 overflow-y-auto"
          style={{
            // Bottom padding accounts for mobile bottom nav + safe area
            paddingBottom: 'calc(var(--layout-bottom-nav-height) + env(safe-area-inset-bottom))',
          }}
        >
          {/* Desktop: remove bottom nav padding */}
          <div className="lg:!pb-0 h-full">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav — hidden on desktop */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[var(--z-drawer)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <BottomNav />
      </nav>
    </div>
  );
}
