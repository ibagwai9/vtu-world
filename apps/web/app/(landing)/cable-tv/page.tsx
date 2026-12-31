import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { FaqList } from '@/components/features/seo/faq-list';
import { JsonLd } from '@/components/features/seo/json-ld';
import { breadcrumbJsonLd, faqJsonLd, pageMetadata, type FaqItem } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

const PATH = '/cable-tv';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Cable TV Subscription in Nigeria | ${brand.name}`,
    description: `Cable TV subscription is coming soon on ${brand.name}. Renew DSTV, GOtv and StarTimes in naira from your wallet and get a receipt for every payment.`,
    path: PATH,
  });
}

function getFaqs(brandName: string): FaqItem[] {
  return [
    {
      q: `Can I renew cable TV on ${brandName} now?`,
      a: `Not yet. Cable TV subscription is coming soon on ${brandName}. Airtime and mobile data are live now.`,
    },
    {
      q: `Which cable TV providers will ${brandName} support?`,
      a: `${brandName} is planning support for DSTV, GOtv and StarTimes. The list of packages and prices will be shown when the service goes live.`,
    },
    {
      q: `How much will cable TV cost on ${brandName}?`,
      a: `${brandName} has not listed cable TV prices yet because the service is not live. The package price will be shown in naira before you confirm.`,
    },
    {
      q: `How will cable TV renewal work on ${brandName}?`,
      a: 'You will create an account, fund your wallet with Paystack, open Cable TV, enter your smartcard or IUC number, choose a package, then confirm with your PIN and get a receipt.',
    },
  ];
}

export default function CableTvPage() {
  const brand = getBrand();
  const FAQS = getFaqs(brand.name);
  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Cable TV', path: PATH },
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
                { name: 'Cable TV', path: PATH },
              ]}
            />
            <p className="mt-6 text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
              Cable TV
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Cable TV subscription in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Cable TV renewal is coming soon on {brand.name}. This page will list packages, prices in
              naira and the steps to renew DSTV, GOtv and StarTimes from your {brand.name} wallet.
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
                {brand.name} is planning cable TV renewals for DSTV, GOtv and StarTimes. You will pay
                in naira from your {brand.name} wallet, see the package price before you confirm, and
                get a receipt for every payment.
              </p>
              <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                Cable TV prices are not listed on this page yet because the service is not live.
                Package prices will be shown when it goes live.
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
                How cable TV renewal will work
              </h2>
              <ol className="mt-6 space-y-4">
                {[
                  `Create a free ${brand.name} account and fund your wallet with Paystack.`,
                  'Open Cable TV and choose your provider: DSTV, GOtv or StarTimes.',
                  'Enter your smartcard or IUC number and choose a package.',
                  'Check the price in naira, confirm with your PIN and get your receipt.',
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
                These steps will apply when cable TV goes live. They are not active yet.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <FaqList faqs={FAQS} heading="Cable TV questions" headingId="cable-tv-faq-heading" />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
