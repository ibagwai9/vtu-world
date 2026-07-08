import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] p-6">
      <div className="text-center">
        <h1 className="font-display text-6xl font-bold text-[var(--color-primary)]">404</h1>
        <p className="mt-2 text-lg text-[var(--color-text)]">Page not found</p>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-[var(--radius-button)] bg-[var(--color-primary)] px-6 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
