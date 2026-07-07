import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Forgot Password' };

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
      {/* TODO: ForgotPasswordForm */}
    </section>
  );
}
