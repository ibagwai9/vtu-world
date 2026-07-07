import type { Metadata } from 'next';
import { RegisterForm } from '@/components/features/auth/register-form';

export const metadata: Metadata = { title: 'Create Account' };

export default function RegisterPage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--color-text)]">
          Create your account
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Join thousands buying airtime and data instantly
        </p>
      </div>
      <RegisterForm />
    </section>
  );
}
