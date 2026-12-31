import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { PublicNav } from '@/components/features/seo/public-nav';
import { PublicFooter } from '@/components/features/seo/public-footer';
import { Breadcrumbs } from '@/components/features/seo/breadcrumbs';
import { JsonLd } from '@/components/features/seo/json-ld';
import { PlansTable } from '@/components/features/seo/plans-table';
import {
  CATALOG_SNAPSHOT,
  NETWORKS,
  bundleItemListJsonLd,
  filterBundles,
  formatNaira,
  getBundles,
} from '@/lib/seo/catalog';
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

const PATH = '/prices';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Mobile Data Prices in Nigeria: Full List | ${brand.name}`,
    description: `See all ${brand.name} data bundle prices in naira for MTN, Airtel, Glo and 9mobile. Compare size, validity and price, then buy from your wallet.`,
    path: PATH,
  });
}

type PageProps = {
  searchParams: { q?: string | string[] };
};

export default function PricesPage({ searchParams }: PageProps) {
  const brand = getBrand();
  const rawQuery = Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q;
  const query = (rawQuery ?? '').trim().slice(0, 80);
  const allBundles = getBundles();
  const filtered = filterBundles(allBundles, query);
  const hasQuery = query.length > 0;

  const grouped = NETWORKS.map((network) => ({
    network,
    bundles: filtered.filter((bundle) => bundle.network === network.slug),
  })).filter((group) => group.bundles.length > 0);

  const cheapest = [...filtered].sort((a, b) => a.priceKobo - b.priceKobo)[0];
  const snapshotDate = new Date(`${CATALOG_SNAPSHOT}T00:00:00Z`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Data prices', path: '/data' },
      { name: 'All bundle prices', path: PATH },
    ]),
    bundleItemListJsonLd(
      `${brand.name} mobile data bundle prices in naira`,
      filtered,
      absoluteUrl(PATH, brand),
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
          <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-8 lg:px-8 lg:pb-14 lg:pt-12">
            <Breadcrumbs
              items={[
                { name: 'Home', path: '/' },
                { name: 'Data prices', path: '/data' },
                { name: 'All bundle prices', path: PATH },
              ]}
            />
            <h1 className="mt-6 max-w-3xl font-display text-[length:clamp(2rem,5vw,3.25rem)] font-bold leading-[1.06] text-[var(--color-text)]">
              Mobile data prices in Nigeria
            </h1>
            <p className="mt-5 max-w-2xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
              Every active data bundle on {brand.name} for MTN, Airtel, Glo and 9mobile, with the price
              in naira, data size and validity. Prices are from the {brand.name} catalogue and were last
              updated on {snapshotDate}.
            </p>

            <form
              action={PATH}
              method="get"
              role="search"
              className="mt-8 flex w-full max-w-xl flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="price-search" className="sr-only">
                Search data bundles by network, size or plan name
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="price-search"
                  name="q"
                  type="search"
                  defaultValue={query}
                  placeholder="Search MTN 1GB, Glo 5GB, Airtel gifting..."
                  className="h-12 w-full rounded-[var(--radius-input)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] pl-9 pr-3 text-[length:var(--font-size-sm)] text-[var(--color-text)] placeholder:text-[var(--color-muted-2)] focus:border-[var(--color-primary)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-primary)] px-6 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter] hover:brightness-110"
              >
                Search prices
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              <span>
                {hasQuery
                  ? `${filtered.length} result${filtered.length === 1 ? '' : 's'} for “${query}”`
                  : `${allBundles.length} active bundles`}
              </span>
              {cheapest ? (
                <span>
                  Lowest price:{' '}
                  <strong className="text-[var(--color-text)]">{formatNaira(cheapest.priceKobo)}</strong>
                </span>
              ) : null}
              {hasQuery ? (
                <Link
                  href={PATH}
                  className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline"
                >
                  Clear search
                </Link>
              ) : null}
            </div>

            <nav aria-label="Jump to network" className="mt-5 flex flex-wrap gap-3 text-[length:var(--font-size-sm)]">
              {NETWORKS.map((network) => {
                const count = getBundles(network.slug).length;
                return (
                  <a
                    key={network.slug}
                    href={`#${network.slug}`}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 font-medium text-[var(--color-primary)] transition-colors hover:border-[var(--color-primary)]"
                  >
                    {network.name} ({count})
                  </a>
                );
              })}
            </nav>
          </div>
        </section>

        <section className="py-10 lg:py-14">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            {grouped.length === 0 ? (
              <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                <p className="font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                  No bundle matches “{query}”.
                </p>
                <p className="mt-2 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                  Try another network name or data size, like “1GB” or “MTN”.
                </p>
                <Link
                  href={PATH}
                  className="mt-5 inline-flex h-11 items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-primary)] px-5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)]"
                >
                  Show all prices
                </Link>
              </div>
            ) : (
              <div className="space-y-12">
                {grouped.map(({ network, bundles }) => (
                  <div key={network.slug} id={network.slug} className="scroll-mt-24">
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                      <h2 className="font-display text-[length:clamp(1.5rem,3vw,2rem)] font-bold leading-[1.15] text-[var(--color-text)]">
                        {network.name} data prices
                      </h2>
                      <Link
                        href={`/data/${network.slug}`}
                        className="text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline"
                      >
                        Open {network.name} data page
                      </Link>
                    </div>
                    <PlansTable
                      bundles={bundles}
                      caption={`${network.name} — ${bundles.length} bundle${bundles.length === 1 ? '' : 's'}, prices in naira`}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-primary)] px-6 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
              >
                Create free account
              </Link>
              <Link
                href="/data"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 text-[length:var(--font-size-sm)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                Cheap data by network
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
