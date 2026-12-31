import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { FaqList } from '@/components/features/seo/faq-list';
import { JsonLd } from '@/components/features/seo/json-ld';
import { NETWORKS } from '@/lib/seo/catalog';
import { breadcrumbJsonLd, faqJsonLd, pageMetadata, type FaqItem } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

const PATH = '/airtime';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Buy Airtime Online in Nigeria | ${brand.name}`,
    description: `Buy MTN, Airtel, Glo and 9mobile airtime on ${brand.name}. Choose any amount in naira, pay from your wallet and get a receipt for every top up.`,
    path: PATH,
  });
}

function getFaqs(brandName: string): FaqItem[] {
  return [
    {
      q: `How much is airtime on ${brandName}?`,
      a: `You choose the amount you want to send. The amount is shown in naira before you confirm. ${brandName} does not use fixed airtime plans.`,
    },
    {
      q: 'Can I buy airtime for MTN, Airtel, Glo and 9mobile?',
      a: `Yes. ${brandName} supports airtime top up for MTN, Airtel, Glo and 9mobile. Payment is in naira from your ${brandName} wallet.`,
    },
    {
      q: `How do I buy airtime on ${brandName}?`,
      a: 'Create a free account, fund your wallet with Paystack, open Airtime, choose the network, enter the phone number and amount, then confirm with your PIN. Your receipt is saved in your account.',
    },
    {
      q: 'Do I need a PIN to buy airtime?',
      a: 'Yes. Every purchase asks for your transaction PIN before it is sent to the network.',
    },
    {
      q: `How do I fund my ${brandName} wallet?`,
      a: 'Open Wallet and choose Fund Wallet. Paystack accepts card and bank payments. You can add from ₦100 up to ₦1,000,000 per top up.',
    },
  ];
}

export default function AirtimePage() {
  const brand = getBrand();
  const FAQS = getFaqs(brand.name);
  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Airtime top up', path: PATH },
    ]),
    faqJsonLd(FAQS),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      {jsonLd.map((item, index) => (
        <JsonLd key={index} data={item} />
      ))}
      <PublicNav />

      <main id="main-content" className="flex-1">
        <section className="border-b border-[var(--color-border)]">
          <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-8 lg:px-8 lg:pb-16 lg:pt-12">
            <Breadcrumbs
              items={[
                { name: 'Home', path: '/' },
                { name: 'Airtime top up', path: PATH },
              ]}
            />
            <p className="mt-6 text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
              Airtime
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Buy airtime online in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Top up MTN, Airtel, Glo and 9mobile from one {brand.name} wallet. You choose the amount,
              see the price in naira, confirm with your PIN and get a receipt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-primary)] px-6 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
              >
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/data"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 text-[length:var(--font-size-sm)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                See cheap data prices
              </Link>
            </div>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-2 lg:px-8">
            <div>
              <h2 className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]">
                Airtime prices
              </h2>
              <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                Airtime has no fixed bundles. You pick the amount you want to send. The amount is
                shown in naira before you confirm, and that amount is paid from your {brand.name}
                wallet.
              </p>
              <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Networks supported
                </p>
                <ul className="mt-4 grid grid-cols-2 gap-3">
                  {NETWORKS.map((network) => (
                    <li key={network.slug} className="flex items-center gap-2 text-[length:var(--font-size-base)] font-medium text-[var(--color-text)]">
                      <Check className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                      {network.name}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                  Payment is in naira (NGN). Wallet funding is handled by Paystack.
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]">
                How to buy airtime on {brand.name}
              </h2>
              <ol className="mt-6 space-y-4">
                {[
                  `Create a free ${brand.name} account with your Nigerian phone number.`,
                  'Fund your wallet with Paystack. Add from ₦100 up to ₦1,000,000.',
                  'Open Airtime, choose MTN, Airtel, Glo or 9mobile, then enter the phone number and amount.',
                  'Check the amount in naira and confirm with your PIN. Your receipt is saved in your account.',
                ].map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] font-display text-[length:var(--font-size-sm)] font-bold text-[var(--color-text-on-primary)]">
                      {index + 1}
                    </span>
                    <p className="text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                Need mobile internet too?{' '}
                <Link href="/data" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                  Compare cheap data prices
                </Link>{' '}
                for all four networks.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <FaqList faqs={FAQS} heading="Airtime questions" headingId="airtime-faq-heading" />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
