import Image from 'next/image';
import Link from 'next/link';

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
            {/* Logo placeholder — replaced by theme asset */}
            <div
              className="h-20 w-20 rounded-[var(--radius-lg)] flex items-center justify-center"
              style={{ background: 'rgba(255,255,255,0.15)' }}
            >
              <span className="font-display text-3xl font-bold text-white">V</span>
            </div>
          </div>
          <h2 className="font-display text-3xl font-bold text-white mb-4">
            Nigeria's fastest VTU platform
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
          <Link href="/" className="flex items-center gap-2" aria-label="VTU Platform home">
            <div
              className="h-10 w-10 rounded-[var(--radius-sm)] flex items-center justify-center"
              style={{ background: 'var(--color-primary)' }}
            >
              <span className="font-display text-lg font-bold text-white">V</span>
            </div>
            <span className="font-display text-xl font-bold text-[var(--color-text)]">
              VTU Platform
            </span>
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
