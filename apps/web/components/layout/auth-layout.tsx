import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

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
            <Logo size="xl" onDark iconOnly />
          </div>
          <h2 className="font-display text-3xl font-bold text-white mb-4">
            Nigeria&apos;s fastest VTU platform
          </h2>
          <p className="text-white/70 text-base leading-relaxed">
            Airtime, data, electricity, cable TV and more — top up in seconds, any time.
          </p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-center py-8 lg:hidden">
          <Link href="/" aria-label="VTU Platform home">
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
            © {new Date().getFullYear()} VTU Platform. All rights reserved.
          </p>
        </footer>
      </div>
    </div>
  );
}
