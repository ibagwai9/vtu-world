import type { Metadata } from 'next';
import { OtpForm } from '@/components/features/auth/otp-form';
import { pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Verify Your Phone Number | ${brand.name}`,
    description: `Enter the 6-digit code sent to your phone to verify your ${brand.name} account.`,
    path: '/otp',
    noIndex: true,
  });
}

export default function OtpPage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--color-text)]">
          Verify your number
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Enter the 6-digit code sent to your phone
        </p>
      </div>
      <OtpForm />
    </section>
  );
}
