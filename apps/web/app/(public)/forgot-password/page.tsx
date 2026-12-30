import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/features/auth/forgot-password-form';
import { pageMetadata } from '@/lib/seo/site';

export const metadata: Metadata = pageMetadata({
  title: 'Reset Your ZenVTU Password',
  description: 'Forgot your ZenVTU password? Enter your phone number and we will send a code to reset it.',
  path: '/forgot-password',
});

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
