import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { FaqList } from '@/components/features/seo/faq-list';
import { JsonLd } from '@/components/features/seo/json-ld';
import {
  NETWORKS,
  formatNaira,
  getBundles,
  getCheapestAtSize,
  getCheapestBundle,
  getCheapestPerGb,
  singleProductJsonLd,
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

const PATH = '/data';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Cheap Mobile Data in Nigeria: Prices by Network | ${brand.name}`,
    description:
      'See real prices for cheap mobile data on MTN, Airtel, Glo and 9mobile. Compare bundles, validity and price per GB in naira.',
    path: PATH,
  });
}

function planSummary(bundle: CatalogBundle): string {
  const network = NETWORKS.find((n) => n.slug === bundle.network)?.name ?? bundle.network;
  const validity = bundle.validity ? ` for ${bundle.validity}` : '';
  return `${network} ${bundle.name} at ${formatNaira(bundle.priceKobo)}${validity}`;
}

export default function DataHubPage() {
  const brand = getBrand();
  const all = getBundles();
  const overallCheapest = getCheapestBundle(all);
  const overallBestPerGb = getCheapestPerGb(all);
  const overallCheapest1Gb = getCheapestAtSize(all, 1024);

  const networkRows = NETWORKS.map((network) => {
    const bundles = getBundles(network.slug);
    return {
      network,
      count: bundles.length,
      cheapest: getCheapestBundle(bundles),
      cheapest1Gb: getCheapestAtSize(bundles, 1024),
      bestPerGb: getCheapestPerGb(bundles),
    };
  });

  const oneGbList = networkRows
    .map((row) => {
      if (!row.cheapest1Gb) return null;
      return `${row.network.name} 1GB from ${formatNaira(row.cheapest1Gb.priceKobo)} (${row.cheapest1Gb.name}, ${row.cheapest1Gb.validity ?? 'validity not listed'})`;
    })
    .filter(Boolean)
    .join('; ');

  const faqs: FaqItem[] = [
    {
      q: 'What is the cheapest data plan in Nigeria?',
      a: overallCheapest
        ? `On ${brand.name}, the cheapest bundle is ${planSummary(overallCheapest)}. The price per GB is different from the lowest bundle price, so check the size you need.`
        : `${brand.name} lists current data bundle prices in naira on this page.`,
    },
    {
      q: 'Which data bundle has the lowest price per GB?',
      a: overallBestPerGb
        ? `The lowest price per GB on ${brand.name} is ${planSummary(overallBestPerGb.bundle)}, which works out to ${formatNaira(overallBestPerGb.perGbKobo)} per GB. Prices are in naira and come from the live ${brand.name} catalogue.`
        : `${brand.name} lists current data bundle prices in naira on this page.`,
    },
    {
      q: 'How much is 1GB of data on MTN, Airtel, Glo and 9mobile?',
      a: oneGbList
        ? `The cheapest 1GB bundles on ${brand.name} are: ${oneGbList}. Open each network page for every plan and validity.`
        : 'Open each network page for current 1GB prices and validity.',
    },
    {
      q: `How do I buy data on ${brand.name}?`,
      a: `Create a free ${brand.name} account, fund your wallet with Paystack, open Data, pick your network and plan, enter the phone number, then confirm with your PIN. Your receipt is saved in your account.`,
    },
    {
      q: `Does ${brand.name} work with MTN, Airtel, Glo and 9mobile?`,
      a: `Yes. ${brand.name} sells data bundles for MTN, Airtel, Glo and 9mobile. You pay in naira from your ${brand.name} wallet.`,
    },
    {
      q: 'Are the prices on this page in naira?',
      a: `Yes. Every bundle price on ${brand.name} is shown in naira (NGN). The amount you see before you confirm is the amount that leaves your wallet.`,
    },
  ];

  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Data prices', path: PATH },
    ]),
    faqJsonLd(faqs),
    ...(overallBestPerGb
      ? [
          singleProductJsonLd(
            overallBestPerGb.bundle,
            absoluteUrl(PATH, brand),
            `${brand.url}/#organization`,
          ),
        ]
      : []),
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
                { name: 'Data prices', path: PATH },
              ]}
            />
            <p className="mt-6 text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
              Mobile data
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Cheap mobile data in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Compare real {brand.name} data bundle prices for MTN, Airtel, Glo and 9mobile. Prices are
              in naira. Pick the size and validity that fits your budget, then buy from your
              {brand.name} wallet.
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
                href="/prices"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 text-[length:var(--font-size-sm)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                See all bundle prices
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="key-prices" className="py-12 lg:py-16">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <h2
              id="key-prices"
              className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
            >
              Lowest prices at a glance
            </h2>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Lowest price per GB
                </p>
                {overallBestPerGb ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(overallBestPerGb.perGbKobo)}
                      <span className="text-[length:var(--font-size-sm)] font-medium text-[var(--color-muted)]"> / GB</span>
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {planSummary(overallBestPerGb.bundle)}
                    </p>
                  </>
                ) : null}
              </article>

              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Cheapest 1GB bundle
                </p>
                {overallCheapest1Gb ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(overallCheapest1Gb.priceKobo)}
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {planSummary(overallCheapest1Gb)}
                    </p>
                  </>
                ) : null}
              </article>

              <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Cheapest bundle
                </p>
                {overallCheapest ? (
                  <>
                    <p className="mt-3 font-display text-[length:var(--font-size-3xl)] font-bold text-[var(--color-text)]">
                      {formatNaira(overallCheapest.priceKobo)}
                    </p>
                    <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                      {planSummary(overallCheapest)}
                    </p>
                  </>
                ) : null}
              </article>
            </div>
            <p className="mt-4 text-[length:var(--font-size-xs)] text-[var(--color-muted)]">
              Price per GB is the bundle price divided by the data size. The lowest price per GB
              often comes from a large bundle. All prices are in naira and come from the {brand.name}
              product list.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="by-network"
          className="border-y border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16"
        >
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <h2
              id="by-network"
              className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
            >
              Cheapest data bundles by network
            </h2>
            <p className="mt-3 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
              Each network page lists every bundle, its validity and its price in naira.
            </p>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {networkRows.map(({ network, count, cheapest, cheapest1Gb, bestPerGb }) => (
                <article
                  key={network.slug}
                  className="flex flex-col rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg)] p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                      {network.name} data prices
                    </h3>
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] px-2.5 py-1 text-[length:var(--font-size-xs)] font-semibold text-[var(--color-primary)]">
                      {count} plans
                    </span>
                  </div>

                  <dl className="mt-4 space-y-2 text-[length:var(--font-size-sm)]">
                    {cheapest ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[var(--color-muted)]">Cheapest bundle</dt>
                        <dd className="text-right font-semibold text-[var(--color-text)]">
                          {formatNaira(cheapest.priceKobo)} · {cheapest.name}
                        </dd>
                      </div>
                    ) : null}
                    {cheapest1Gb ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[var(--color-muted)]">Cheapest 1GB</dt>
                        <dd className="text-right font-semibold text-[var(--color-text)]">
                          {formatNaira(cheapest1Gb.priceKobo)} · {cheapest1Gb.validity ?? '—'}
                        </dd>
                      </div>
                    ) : null}
                    {bestPerGb ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-[var(--color-muted)]">Lowest price per GB</dt>
                        <dd className="text-right font-semibold text-[var(--color-text)]">
                          {formatNaira(bestPerGb.perGbKobo)} · {bestPerGb.bundle.dataSize}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <Link
                    href={`/data/${network.slug}`}
                    className="mt-6 inline-flex items-center gap-1.5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)] transition-colors hover:text-[var(--color-secondary)]"
                  >
                    See {network.name} data bundles
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="how-to-buy" className="py-12 lg:py-16">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <h2
              id="how-to-buy"
              className="font-display text-[length:clamp(1.625rem,3.5vw,2.25rem)] font-bold leading-[1.12] text-[var(--color-text)]"
            >
              How to buy cheap data on {brand.name}
            </h2>
            <ol className="mt-7 grid gap-6 lg:grid-cols-4">
              {[
                `Create a free ${brand.name} account with your Nigerian phone number.`,
                'Fund your wallet with Paystack. Add from ₦100 up to ₦1,000,000.',
                'Open Data, choose your network and bundle, then enter the phone number.',
                'Confirm with your PIN. Your receipt is saved in your account.',
              ].map((step, index) => (
                <li
                  key={step}
                  className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                >
                  <span className="font-display text-[length:var(--font-size-2xl)] font-bold text-[var(--color-primary)]">
                    0{index + 1}
                  </span>
                  <p className="mt-2 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                    {step}
                  </p>
                </li>
              ))}
            </ol>

            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5">
              {[
                'MTN, Airtel, Glo and 9mobile',
                'Prices in naira',
                'PIN on every purchase',
                'Receipt for every payment',
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-[length:var(--font-size-sm)] text-[var(--color-text-sub)]"
                >
                  <Check className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <p className="mt-6 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              Also compare{' '}
              <Link href="/prices" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                all bundle prices
              </Link>{' '}
              and{' '}
              <Link href="/airtime" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                airtime top up
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-12 lg:py-16">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <FaqList faqs={faqs} heading="Cheap mobile data questions" headingId="data-faq-heading" />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
