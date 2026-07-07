import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-12">
      <h1 className="font-display text-4xl font-bold text-[var(--color-text)] text-center">
        VTU Platform
      </h1>
      <p className="text-[var(--color-muted)] text-center max-w-xs">
        Buy airtime, data, pay bills and more — instantly.
      </p>
      <div className="flex flex-col w-full max-w-xs gap-3">
        <Button asChild size="lg">
          <Link href="/login">Sign In</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/register">Create Account</Link>
        </Button>
      </div>
    </main>
  );
}
