import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/features/auth/reset-password-form';
import { pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Set a New Password | ${brand.name}`,
    description: `Choose a new password for your ${brand.name} account.`,
    path: '/reset-password',
    noIndex: true,
  });
}

export default function ResetPasswordPage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--color-text)]">
          Set a new password
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Choose a password with at least 8 characters
        </p>
      </div>
      <ResetPasswordForm />
    </section>
  );
}
