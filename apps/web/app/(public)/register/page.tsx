import type { Metadata } from 'next';
import { RegisterForm } from '@/components/features/auth/register-form';
import { pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Create a Free ${brand.name} Account`,
    description: `Create a free ${brand.name} account and buy cheap mobile data and airtime in naira.`,
    path: '/register',
  });
}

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
