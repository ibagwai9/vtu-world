import type { Metadata } from 'next';
import { LoginForm } from '@/components/features/auth/login-form';
import { pageMetadata } from '@/lib/seo/site';

export const metadata: Metadata = pageMetadata({
  title: 'Sign In to Your ZenVTU Account',
  description: 'Sign in to ZenVTU to buy cheap mobile data and airtime for MTN, Airtel, Glo and 9mobile.',
  path: '/login',
});

export default function LoginPage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--color-text)]">Welcome back</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Sign in to your account</p>
      </div>
      <LoginForm />
    </section>
  );
}
