import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { getBrand } from '@/lib/brand-server';

interface AuthLayoutProps {
  children: React.ReactNode;
}

/**
 * AuthLayout
 *
 * xs/sm/md: Full-screen single column, logo top, form centered.
 * lg+:      Two columns — decorative panel left, form right.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  const brand = getBrand();
  return (
    <div className="flex min-h-screen bg-[var(--color-bg)]">
      {/* Left decorative panel — desktop only */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center p-12"
        style={{
          background:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-secondary) 100%)',
        }}
        aria-hidden="true"
      >
        <div className="max-w-sm text-center">
          <div className="mb-8 flex justify-center">
            <Logo size="xl" onDark />
          </div>
          <h2 className="font-display text-3xl font-bold text-white mb-4">
            Airtime, data and bills in one wallet
          </h2>
          <p className="text-white/70 text-base leading-relaxed">
            Top up in seconds, any time. Powered by Elite Edutech Systems.
          </p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-center py-8 lg:hidden">
          <Link href="/" aria-label={`${brand.name} home`}>
            <Logo size="md" />
          </Link>
        </header>

        {/* Form area */}
        <main
          id="main-content"
          className="flex flex-1 items-center justify-center px-4 pb-12 lg:px-12 lg:pb-0"
        >
          <div className="w-full max-w-sm">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="py-6 text-center">
          <p className="text-xs text-[var(--color-muted)]">
            © {new Date().getFullYear()} {brand.name}. Powered by Elite Edutech Systems.
          </p>
        </footer>
      </div>
    </div>
  );
}
