import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/features/auth/forgot-password-form';
import { pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Reset Your ${brand.name} Password`,
    description: `Forgot your ${brand.name} password? Enter your phone number and we will send a code to reset it.`,
    path: '/forgot-password',
  });
}

export default function ForgotPasswordPage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--color-text)]">
          Reset password
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Enter your phone number to receive a reset code
        </p>
      </div>
      <ForgotPasswordForm />
    </section>
  );
}
