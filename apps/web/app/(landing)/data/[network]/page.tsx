import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { FaqList } from '@/components/features/seo/faq-list';
import { JsonLd } from '@/components/features/seo/json-ld';
import { PlansTable } from '@/components/features/seo/plans-table';
import {
  NETWORKS,
  bundleItemListJsonLd,
  formatNaira,
  getBundles,
  getCheapestAtSize,
  getCheapestBundle,
  getCheapestPerGb,
  getNetwork,
  isNetworkSlug,
  type CatalogBundle,
} from '@/lib/seo/catalog';
import {
  absoluteUrl,
  breadcrumbJsonLd,
  faqJsonLd,
  pageMetadata,
  type FaqItem,
} from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

type PageProps = {
  params: { network: string };
};

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }: PageProps): Metadata {
  if (!isNetworkSlug(params.network)) return {};
  const brand = getBrand();
  const network = getNetwork(params.network)!;
  const bundles = getBundles(network.slug);
  const cheapest1Gb = getCheapestAtSize(bundles, 1024);

  return pageMetadata({
    title: `${network.name} Data Prices and Plans in Nigeria | ${brand.name}`,
    description: `Cheap ${network.name} data bundles in Nigeria. See all ${bundles.length} ${network.name} plans, prices in naira, validity and price per GB.${
      cheapest1Gb ? ` 1GB from ${formatNaira(cheapest1Gb.priceKobo)}.` : ''
    } Buy on ${brand.name}.`,
    path: `/data/${network.slug}`,
  });
}

function summary(bundle: CatalogBundle): string {
  const validity = bundle.validity ? ` for ${bundle.validity}` : '';
  return `${bundle.name} at ${formatNaira(bundle.priceKobo)}${validity}`;
}

export default function NetworkDataPage({ params }: PageProps) {
  if (!isNetworkSlug(params.network)) notFound();
  const brand = getBrand();
  const network = getNetwork(params.network)!;
  const bundles = getBundles(network.slug);
  const cheapest = getCheapestBundle(bundles);
  const cheapest1Gb = getCheapestAtSize(bundles, 1024);
  const bestPerGb = getCheapestPerGb(bundles);
  const path = `/data/${network.slug}`;
  const url = absoluteUrl(path, brand);

  const faqs: FaqItem[] = [
    {
      q: `What is the cheapest ${network.name} data plan on ${brand.name}?`,
      a: cheapest
        ? `The cheapest ${network.name} bundle on ${brand.name} is ${summary(cheapest)}. Prices are in naira.`
        : `${brand.name} lists current ${network.name} bundle prices in naira on this page.`,
    },
    {
      q: `How much is 1GB of ${network.name} data?`,
      a: cheapest1Gb
        ? `The cheapest 1GB ${network.name} bundle on ${brand.name} is ${summary(cheapest1Gb)}. Open the full table above to compare other 1GB plans.`
        : `${brand.name} lists current ${network.name} data prices in naira on this page.`,
    },
    {
      q: `Which ${network.name} bundle has the lowest price per GB?`,
      a: bestPerGb
        ? `The lowest price per GB on ${brand.name} for ${network.name} is ${summary(bestPerGb.bundle)}, which works out to ${formatNaira(bestPerGb.perGbKobo)} per GB.`
        : `${brand.name} lists current ${network.name} data prices in naira on this page.`,
    },
    {
      q: `How do I buy ${network.name} data on ${brand.name}?`,
      a: `Create a free ${brand.name} account, fund your wallet with Paystack, open Data, choose ${network.name} and your bundle, enter the phone number, then confirm with your PIN. Your receipt is saved in your account.`,
    },
    {
      q: `Can I buy data for other networks on ${brand.name}?`,
      a: `Yes. ${brand.name} sells data bundles for MTN, Airtel, Glo and 9mobile, and you pay in naira from your ${brand.name} wallet.`,
    },
  ];

  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Data prices', path: '/data' },
      { name: `${network.name} data`, path },
    ]),
    faqJsonLd(faqs),
    bundleItemListJsonLd(
      `${network.name} data bundles and prices in naira`,
      bundles,
      url,
      `${brand.url}/#organization`,
    ),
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
                { name: 'Data prices', path: '/data' },
                { name: `${network.name} data`, path },
              ]}
            />
            <p className="mt-6 text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
              {network.longName}
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Cheap {network.name} data prices in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Compare all {bundles.length} active {network.name} data bundles on {brand.name}. Every
              price is in naira. Pick a size and validity, buy from your {brand.name} wallet and get a
              receipt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-primary)] px-6 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
              >
                Buy {network.name} data
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/prices"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 text-[length:var(--font-size-sm)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                Compare all networks
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="network-highlights" className="py-12 lg:py-16">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <h2
              id="network-highlights"
              className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
            >
              {network.name} price highlights
            </h2>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Lowest price per GB
                </p>
                {bestPerGb ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(bestPerGb.perGbKobo)}
                      <span className="text-[length:var(--font-size-sm)] font-medium text-[var(--color-muted)]"> / GB</span>
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {summary(bestPerGb.bundle)}
                    </p>
                  </>
                ) : null}
              </article>

              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Cheapest 1GB
                </p>
                {cheapest1Gb ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(cheapest1Gb.priceKobo)}
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {summary(cheapest1Gb)}
                    </p>
                  </>
                ) : null}
              </article>

              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Cheapest {network.name} bundle
                </p>
                {cheapest ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(cheapest.priceKobo)}
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {summary(cheapest)}
                    </p>
                  </>
                ) : null}
              </article>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="all-plans"
          className="border-y border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16"
        >
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <h2
              id="all-plans"
              className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
            >
              All {network.name} data bundles and prices
            </h2>
            <p className="mt-3 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
              Prices are in naira (NGN). Sorted from the lowest price to the highest. The data size
              and validity are shown for every bundle.
            </p>
            <div className="mt-7">
              <PlansTable
                bundles={bundles}
                caption={`${network.name} mobile data bundles — ${bundles.length} plans`}
              />
            </div>
            <p className="mt-4 text-[length:var(--font-size-xs)] text-[var(--color-muted)]">
              Price per GB is the bundle price divided by the data size. Prices come from the
              {brand.name} product list.
            </p>
          </div>
        </section>

        <section aria-labelledby="buy-steps" className="py-12 lg:py-16">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-2 lg:px-8">
            <div>
              <h2
                id="buy-steps"
                className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
              >
                How to buy {network.name} data on {brand.name}
              </h2>
              <ol className="mt-6 space-y-4">
                {[
                  `Create a free ${brand.name} account with your Nigerian phone number.`,
                  `Fund your wallet with Paystack, then open Data and choose ${network.name}.`,
                  'Pick a bundle, enter the phone number and check the price in naira.',
                  'Confirm with your PIN. The receipt appears in your account.',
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
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                {['Pay in naira', 'PIN on every purchase', 'Receipt for every payment'].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-[length:var(--font-size-sm)] text-[var(--color-text-sub)]">
                    <Check className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:p-8">
              <h2 className="font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                Other networks and pages
              </h2>
              <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)]">
                <li>
                  <Link href="/data" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                    Cheap mobile data in Nigeria
                  </Link>
                  <span className="text-[var(--color-muted)]"> — compare all four networks.</span>
                </li>
                {NETWORKS.filter((item) => item.slug !== network.slug).map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/data/${item.slug}`}
                      className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline"
                    >
                      {item.name} data prices
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/prices" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                    All data bundle prices
                  </Link>
                </li>
                <li>
                  <Link href="/airtime" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                    Airtime top up
                  </Link>
                </li>
              </ul>
              <p className="mt-5 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                {brand.name} works with MTN, Airtel, Glo and 9mobile. Prices are in naira.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <FaqList
              faqs={faqs}
              heading={`${network.name} data questions`}
              headingId="network-faq-heading"
            />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
