import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { FaqList } from '@/components/features/seo/faq-list';
import { JsonLd } from '@/components/features/seo/json-ld';
import { breadcrumbJsonLd, faqJsonLd, pageMetadata, type FaqItem } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

const PATH = '/electricity';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Pay Electricity Bills Online in Nigeria | ${brand.name}`,
    description: `Electricity bill payment is coming soon on ${brand.name}. Prepaid and postpaid meter top-ups will let you pay in naira and get a token and receipt.`,
    path: PATH,
  });
}

function getFaqs(brandName: string): FaqItem[] {
  return [
    {
      q: `Can I pay my electricity bill on ${brandName} now?`,
      a: `Not yet. Electricity bill payment is coming soon on ${brandName}. Airtime and mobile data are live now.`,
    },
    {
      q: `Which meters will ${brandName} support?`,
      a: `${brandName} is building prepaid and postpaid meter top-ups. When the service goes live, you will enter your meter number and confirm the amount in naira.`,
    },
    {
      q: `How much will electricity cost on ${brandName}?`,
      a: `${brandName} has not listed electricity prices yet because the service is not live. The amount will be shown in naira before you confirm.`,
    },
    {
      q: `How will electricity payment work on ${brandName}?`,
      a: 'You will create an account, fund your wallet with Paystack, open Electricity, enter your meter details, confirm with your PIN and get a receipt. Prepaid tokens will be delivered to you.',
    },
  ];
}

export default function ElectricityPage() {
  const brand = getBrand();
  const FAQS = getFaqs(brand.name);
  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Electricity bills', path: PATH },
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
                { name: 'Electricity bills', path: PATH },
              ]}
            />
            <p className="mt-6 text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
              Electricity
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Pay electricity bills online in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Electricity bill payment is coming soon on {brand.name}. This page will list the steps,
              prices in naira and meter top-ups when the service goes live.
            </p>
            <div className="mt-8 inline-flex items-center rounded-full bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] px-4 py-2 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)]">
              Coming soon
            </div>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-2 lg:px-8">
            <div>
              <h2 className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]">
                What to expect
              </h2>
              <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                {brand.name} is building prepaid and postpaid meter top-ups. When the service is live,
                you will pay in naira from your {brand.name} wallet and get a receipt. Prepaid tokens
                will be delivered to you.
              </p>
              <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                Electricity prices are not listed on this page yet because the service is not
                live. The amount will be shown in naira before you confirm.
              </p>
              <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <p className="text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text)]">
                  Live right now on {brand.name}
                </p>
                <ul className="mt-3 space-y-2 text-[length:var(--font-size-sm)]">
                  <li>
                    <Link href="/data" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                      Cheap mobile data
                    </Link>
                    <span className="text-[var(--color-muted)]"> for MTN, Airtel, Glo and 9mobile.</span>
                  </li>
                  <li>
                    <Link href="/airtime" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                      Airtime top up
                    </Link>
                    <span className="text-[var(--color-muted)]"> for all four networks.</span>
                  </li>
                </ul>
              </div>
            </div>

            <div>
              <h2 className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]">
                How electricity payment will work
              </h2>
              <ol className="mt-6 space-y-4">
                {[
                  `Create a free ${brand.name} account and fund your wallet with Paystack.`,
                  'Open Electricity and choose prepaid or postpaid.',
                  'Enter your meter number and the amount you want to pay in naira.',
                  'Check the price, confirm with your PIN and get your receipt. Prepaid tokens are delivered to you.',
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
              <p className="mt-5 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                These steps will apply when electricity goes live. They are not active yet.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <FaqList faqs={FAQS} heading="Electricity questions" headingId="electricity-faq-heading" />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
