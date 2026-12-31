import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  Phone,
  Wifi,
  Zap,
  Tv2,
  GraduationCap,
  Wallet,
  ArrowRight,
  Check,
  ChevronDown,
  BookOpenCheck,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react';
import { LandingNav } from '@/components/features/landing/landing-nav';
import { Logo } from '@/components/ui/logo';
import { JsonLd } from '@/components/features/seo/json-ld';
import { NETWORKS, formatNaira, getBundles, getCheapestBundle } from '@/lib/seo/catalog';
import { faqJsonLd, pageMetadata } from '@/lib/seo/site';
import { getBrand } from '@/lib/brand-server';

export function generateMetadata(): Metadata {
  const brand = getBrand();
  return pageMetadata({
    title: `Cheap Mobile Data, Airtime & Bills | ${brand.name}`,
    description: `Buy cheap mobile data and airtime for MTN, Airtel, Glo and 9mobile. Pay bills in naira from one ${brand.name} wallet, with a receipt for every payment.`,
    path: '/',
  });
}

const SERVICES = [
  {
    icon: Phone,
    title: 'Airtime',
    desc: 'Top up MTN, Airtel, Glo and 9mobile instantly. Choose a quick amount or enter your own.',
    status: 'Available now',
    live: true,
  },
  {
    icon: Wifi,
    title: 'Mobile Data',
    desc: 'Pick a data plan for any network and send it to any Nigerian number in seconds.',
    status: 'Available now',
    live: true,
  },
  {
    icon: Wallet,
    title: 'Wallet & Receipts',
    desc: 'Fund your wallet with Paystack, keep a record of every payment, and download receipts.',
    status: 'Included',
    live: true,
  },
  {
    icon: Zap,
    title: 'Electricity',
    desc: 'Prepaid and postpaid meter top-ups, with tokens delivered to you.',
    status: 'Coming soon',
    live: false,
  },
  {
    icon: Tv2,
    title: 'Cable TV',
    desc: 'Renew DSTV, GOtv and StarTimes subscriptions without leaving home.',
    status: 'Coming soon',
    live: false,
  },
  {
    icon: GraduationCap,
    title: 'Education',
    desc: 'Buy exam pins for WAEC, NECO and JAMB when results season comes.',
    status: 'Coming soon',
    live: false,
  },
];

function getSteps(brandName: string) {
  return [
    {
      n: '01',
      title: 'Create your account',
      desc: 'Sign up with your Nigerian phone number and enter the 6-digit code we send to you.',
    },
    {
      n: '02',
      title: 'Fund your wallet',
      desc: `Add money from ₦100 up to ₦1,000,000 through Paystack. It lands in your ${brandName} wallet.`,
    },
    {
      n: '03',
      title: 'Top up in seconds',
      desc: 'Pick a service, enter the details, confirm with your PIN and get your receipt.',
    },
  ];
}

const REASONS = [
  {
    icon: Phone,
    title: 'All networks, one place',
    desc: 'MTN, Airtel, Glo and 9mobile airtime and data from the same account.',
  },
  {
    icon: ReceiptText,
    title: 'Proof for every payment',
    desc: 'Every purchase opens a transaction page with a receipt you can download.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by design',
    desc: 'Phone verification, session rotation and a PIN on every purchase.',
  },
  {
    icon: BookOpenCheck,
    title: 'Clear, upfront pricing',
    desc: 'You see the exact amount before you confirm. No surprise charges at checkout.',
  },
];

function getFaqs(brandName: string) {
  return [
    {
      q: `What can I buy on ${brandName}?`,
      a: 'Airtime and mobile data for MTN, Airtel, Glo and 9mobile are live now. Electricity, cable TV and exam pins are on the way.',
    },
    {
      q: 'How do I fund my wallet?',
      a: `From your dashboard, open Wallet and choose Fund Wallet. Paystack accepts card and bank payments. The minimum is ₦100 and the maximum is ₦1,000,000 per top-up. The money goes straight into your ${brandName} wallet.`,
    },
    {
      q: 'Do I need a PIN to buy?',
      a: 'Yes. Every purchase asks for your transaction PIN before it is sent to the provider.',
    },
    {
      q: 'How do I know my payment went through?',
      a: 'Every purchase opens a transaction page. You can also download a receipt there. If a provider fails to deliver, your wallet is refunded automatically.',
    },
    {
      q: 'Do I need to install an app?',
      a: `No. ${brandName} runs in your phone browser. You can also add it to your home screen so it opens like an app.`,
    },
    {
      q: 'I forgot my password. What now?',
      a: 'Use the Forgot password link on the sign-in page. We will send you a code to reset it.',
    },
  ];
}

export default function LandingPage() {
  const brand = getBrand();
  const steps = getSteps(brand.name);
  const faqs = getFaqs(brand.name);
  const networkPrices = NETWORKS.map((network) => ({
    network,
    cheapest: getCheapestBundle(getBundles(network.slug)),
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <JsonLd data={faqJsonLd(faqs)} />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[var(--z-toast)] focus:rounded-[var(--radius-button)] focus:bg-[var(--color-primary)] focus:px-4 focus:py-2 focus:text-[length:var(--font-size-sm)] focus:font-semibold focus:text-[var(--color-text-on-primary)]"
      >
        Skip to content
      </a>

      <LandingNav />

      <main id="main" className="flex-1">
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section
          aria-labelledby="hero-heading"
          className="relative overflow-hidden border-b border-[var(--color-border)]"
          style={{
            background:
              'radial-gradient(1100px 520px at 85% -10%, color-mix(in srgb, var(--color-primary) 12%, transparent), transparent 65%), var(--color-bg)',
          }}
        >
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-16 pt-12 xl:grid-cols-[1.02fr_0.98fr] xl:gap-16 lg:px-8 lg:pb-24 lg:pt-20">
            {/* Copy */}
            <div className="flex flex-col items-start">
              <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--color-primary)_22%,transparent)] bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)] px-3.5 py-1.5 text-[length:var(--font-size-xs)] font-semibold text-[var(--color-primary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" aria-hidden="true" />
                One wallet for every top-up
              </span>

              <h1
                id="hero-heading"
                className="mt-5 font-display text-[length:clamp(2.25rem,6vw,3.75rem)] font-bold leading-[1.05] tracking-[var(--letter-spacing-tight)] text-[var(--color-text)]"
              >
                Cheap mobile data, airtime and bills —{' '}
                <span className="text-[var(--color-primary)]">sorted in seconds.</span>
              </h1>

              <p className="mt-5 max-w-xl text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
                {brand.name} is one wallet for cheap mobile data, airtime, electricity, cable TV and exam
                pins. Fund it once, then pay in a few taps — with a receipt for every naira.
              </p>

              <div className="mt-8 flex w-full flex-col gap-3 lg:flex-row lg:w-auto">
                <Link
                  href="/register"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-primary)] px-7 text-[length:var(--font-size-base)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-7 text-[length:var(--font-size-base)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  Sign in
                </Link>
              </div>

              <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5">
                {['Instant transactions', 'PIN-protected purchases', 'Receipt for every payment'].map(
                  (item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-[length:var(--font-size-sm)] text-[var(--color-text-sub)]"
                    >
                      <Check className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
            </div>

            {/* Hero visual */}
            <div className="relative mx-auto w-full max-w-[560px]">
              <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-xl)]">
                <Image
                  src="/images/hero-phone.jpg"
                  alt={`A phone showing the four ${brand.name} service icons: airtime, mobile data, electricity and cable TV`}
                  width={1184}
                  height={880}
                  priority
                  sizes="(min-width: 1024px) 560px, (min-width: 768px) 640px, 100vw"
                  className="h-auto w-full object-contain"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── Networks strip ───────────────────────────────────── */}
        <section aria-label="Supported networks" className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-6 px-5 py-8 lg:grid-cols-[1fr_420px] lg:gap-10 lg:px-8 lg:py-10">
            <div className="text-center lg:text-left">
              <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)]">
                Works with the networks you already use
              </p>
              <p className="mt-2 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)]">
                MTN, Airtel, Glo and 9mobile airtime and data. Fund your wallet with Paystack.
              </p>
            </div>
            <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-[var(--radius-lg)] lg:mx-0">
              <Image
                src="/images/networks.jpg"
                alt="MTN, Airtel, Glo and 9mobile network tiles"
                width={1392}
                height={752}
                sizes="(min-width: 1024px) 420px, 420px, 100vw"
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </section>

        {/* ── Cheap data by network ────────────────────────────── */}
        <section id="data-prices" aria-labelledby="data-prices-heading" className="scroll-mt-20 py-16 lg:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                  Cheap mobile data
                </p>
                <h2
                  id="data-prices-heading"
                  className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text)]"
                >
                  Data prices for MTN, Airtel, Glo and 9mobile.
                </h2>
                <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
                  Compare real bundle prices in naira. Start from the cheapest plan on each network,
                  then open the network page for every size and validity.
                </p>
              </div>
              <Link
                href="/data"
                className="inline-flex shrink-0 items-center gap-1.5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)] transition-colors hover:text-[var(--color-secondary)]"
              >
                Compare all cheap data plans
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {networkPrices.map(({ network, cheapest }) => (
                <article
                  key={network.slug}
                  className="flex flex-col rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
                >
                  <h3 className="font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                    {network.name} data
                  </h3>
                  {cheapest ? (
                    <>
                      <p className="mt-3 font-display text-[length:var(--font-size-2xl)] font-bold text-[var(--color-primary)]">
                        {formatNaira(cheapest.priceKobo)}
                      </p>
                      <p className="mt-1 flex-1 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                        {cheapest.name}
                        {cheapest.validity ? ` · ${cheapest.validity}` : ''}
                      </p>
                    </>
                  ) : null}
                  <Link
                    href={`/data/${network.slug}`}
                    className="mt-5 inline-flex items-center gap-1.5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)] transition-colors hover:text-[var(--color-secondary)]"
                  >
                    See {network.name} data prices
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>

            <p className="mt-6 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              Prices are in naira. See the{' '}
              <Link href="/prices" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">
                full list of mobile data prices
              </Link>{' '}
              for every bundle.
            </p>
          </div>
        </section>

        {/* ── Services ─────────────────────────────────────────── */}
        <section id="services" aria-labelledby="services-heading" className="scroll-mt-20 py-16 lg:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                What you can do
              </p>
              <h2
                id="services-heading"
                className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text)]"
              >
                One wallet for everything you top up.
              </h2>
              <p className="mt-4 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
                Start with airtime and data today. The rest of your monthly bills are on the way.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:mt-12 lg:grid-cols-3">
              {SERVICES.map(({ icon: Icon, title, desc, status, live }) => (
                <article
                  key={title}
                  className="flex flex-col rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] transition-[box-shadow,transform,border-color] duration-[var(--duration-normal)] ease-[var(--ease-out)] hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--color-primary)_35%,var(--color-border))] hover:shadow-[var(--shadow-lg)] lg:p-7"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)]">
                      <Icon className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                    </span>
                    <span
                      className={
                        live
                          ? 'rounded-full bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wide)] text-[var(--color-success)]'
                          : 'rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wide)] text-[var(--color-muted)]'
                      }
                    >
                      {status}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                    {title}
                  </h3>
                  <p className="mt-2 flex-1 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                    {desc}
                  </p>

                  {live ? (
                    <Link
                      href="/register"
                      className="mt-6 inline-flex items-center gap-1.5 text-[length:var(--font-size-sm)] font-semibold text-[var(--color-primary)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-secondary)]"
                    >
                      Get started
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="mt-6 inline-flex items-center gap-1.5 text-[length:var(--font-size-sm)] font-medium text-[var(--color-muted-2)]">
                      On the way
                    </span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Dark feature band ────────────────────────────────── */}
        <section
          aria-labelledby="ledger-heading"
          className="relative overflow-hidden text-[var(--color-text-on-primary)]"
          style={{
            background: 'linear-gradient(135deg, var(--color-secondary) 0%, var(--color-primary) 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute -right-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-[color-mix(in_srgb,var(--color-accent)_22%,transparent)] blur-3xl"
            aria-hidden="true"
          />
          <div className="relative mx-auto w-full max-w-6xl px-5 py-16 lg:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <div>
                <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-accent)]">
                  Built on a real ledger
                </p>
                <h2
                  id="ledger-heading"
                  className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text-on-primary)]"
                >
                  Your money should never be a mystery.
                </h2>
                <p className="mt-4 max-w-md text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[color-mix(in_srgb,var(--color-text-on-primary)_75%,transparent)] lg:text-[length:var(--font-size-lg)]">
                  Every naira that enters or leaves your {brand.name} wallet is written to a ledger, tied to
                  a transaction and shown on your receipt.
                </p>
              </div>

              <div className="flex flex-col divide-y divide-[color-mix(in_srgb,var(--color-text-on-primary)_15%,transparent)]">
                {[
                  {
                    icon: BookOpenCheck,
                    title: 'Ledger-backed wallet',
                    desc: 'Each payment records a matching entry, so your balance and your history always agree.',
                  },
                  {
                    icon: LockKeyhole,
                    title: 'PIN on every purchase',
                    desc: 'Your transaction PIN is required before any top-up leaves your wallet.',
                  },
                  {
                    icon: ReceiptText,
                    title: 'Refunds when providers fail',
                    desc: 'If a provider cannot complete a purchase, the transaction is marked failed and your wallet is refunded.',
                  },
                ].map(({ icon: Icon, title, desc }, i) => (
                  <div key={title} className="flex gap-5 py-6 first:pt-0 last:pb-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[color-mix(in_srgb,var(--color-text-on-primary)_10%,transparent)]">
                      <Icon className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[color-mix(in_srgb,var(--color-text-on-primary)_45%,transparent)]">
                        0{i + 1}
                      </p>
                      <h3 className="mt-1 font-display text-[length:var(--font-size-lg)] font-bold text-[var(--color-text-on-primary)]">
                        {title}
                      </h3>
                      <p className="mt-1.5 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[color-mix(in_srgb,var(--color-text-on-primary)_70%,transparent)]">
                        {desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────── */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="scroll-mt-20 border-b border-[var(--color-border)] bg-[var(--color-surface)] py-16 lg:py-24"
        >
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                How it works
              </p>
              <h2
                id="how-heading"
                className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text)]"
              >
                From sign-up to top-up in three steps.
              </h2>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-8 lg:mt-14 lg:grid-cols-3 lg:gap-10">
              {steps.map((step) => (
                <li
                  key={step.n}
                  className="relative border-t-2 border-[var(--color-border)] pt-6 lg:border-t-0 lg:pt-0"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-display text-[length:var(--font-size-4xl)] font-bold leading-none text-[var(--color-primary)] lg:text-[length:3.5rem]">
                      {step.n}
                    </span>
                    <span className="hidden h-px flex-1 bg-[var(--color-border)] lg:block" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-[length:var(--font-size-xl)] font-bold text-[var(--color-text)]">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-sm text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                    {step.desc}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-10 lg:mt-12">
              <Link
                href="/register"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-primary)] px-7 text-[length:var(--font-size-base)] font-semibold text-[var(--color-text-on-primary)] shadow-[var(--shadow-primary)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-110 active:scale-[0.97]"
              >
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── Why ZenVTU ───────────────────────────────────────── */}
        <section id="why" aria-labelledby="why-heading" className="scroll-mt-20 py-16 lg:py-24">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 xl:grid-cols-2 xl:gap-16 lg:px-8">
            <div>
              <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                Why {brand.name}
              </p>
              <h2
                id="why-heading"
                className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text)]"
              >
                Built for how Nigeria tops up every day.
              </h2>
              <p className="mt-4 max-w-lg text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)] lg:text-[length:var(--font-size-lg)]">
                No long forms. No hidden fees. No guessing whether a payment worked. Just a wallet,
                a PIN and a receipt you can check.
              </p>

              <ul className="mt-8 grid gap-5 xl:grid-cols-2">
                {REASONS.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)]">
                      <Icon className="h-[18px] w-[18px] text-[var(--color-primary)]" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-[length:var(--font-size-base)] font-bold text-[var(--color-text)]">
                        {title}
                      </h3>
                      <p className="mt-1 text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                        {desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Receipt illustration */}
            <div className="relative mx-auto w-full max-w-[480px]">
              <div
                className="relative overflow-hidden rounded-[var(--radius-xl)] p-6 sm:p-10"
                style={{
                  background:
                    'radial-gradient(520px 300px at 15% 0%, color-mix(in srgb, var(--color-primary) 16%, transparent), transparent 70%), var(--color-surface-2)',
                }}
              >
                <div className="mb-6 flex items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full shadow-[var(--shadow-lg)] sm:h-24 sm:w-24">
                    <Image
                      src="/images/naira-coin.jpg"
                      alt="Green coin with the Nigerian naira sign"
                      width={1024}
                      height={1024}
                      sizes="96px"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="font-display text-[length:var(--font-size-lg)] font-bold text-[var(--color-text)]">
                      Every naira accounted for
                    </p>
                    <p className="mt-1 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                      One wallet. One clear record.
                    </p>
                  </div>
                </div>

                <div className="rotate-[-2deg] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-lg)]">
                  <div className="flex items-center justify-between">
                    <Logo size="sm" />
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[var(--letter-spacing-wide)] text-[var(--color-success)]">
                      Completed
                    </span>
                  </div>

                  <div className="mt-6 space-y-3 border-y border-dashed border-[var(--color-border-strong)] py-5 text-[length:var(--font-size-sm)]">
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--color-muted)]">Service</span>
                      <span className="font-semibold text-[var(--color-text)]">Mobile data</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--color-muted)]">Network</span>
                      <span className="font-semibold text-[var(--color-text)]">MTN</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--color-muted)]">Paid from</span>
                      <span className="font-semibold text-[var(--color-text)]">{brand.name} wallet</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--color-muted)]">Amount</span>
                      <span className="font-display text-[length:var(--font-size-lg)] font-bold text-[var(--color-text)]">
                        ₦1,000.00
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 text-[length:var(--font-size-xs)] font-medium text-[var(--color-primary)]">
                    <BookOpenCheck className="h-4 w-4" />
                    Recorded in your ledger
                  </div>
                </div>

                <div className="absolute bottom-3 right-4 flex rotate-[3deg] items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-[var(--shadow-lg)] sm:bottom-5 sm:right-8">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-accent)_22%,transparent)]">
                    <ReceiptText className="h-3.5 w-3.5 text-[var(--color-text-on-accent)]" />
                  </span>
                  <span className="text-[length:var(--font-size-xs)] font-semibold text-[var(--color-text)]">
                    Receipt ready
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────── */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="scroll-mt-20 border-t border-[var(--color-border)] bg-[var(--color-surface)] py-16 lg:py-24"
        >
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
            <div className="text-center">
              <p className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-primary)]">
                Questions
              </p>
              <h2
                id="faq-heading"
                className="mt-3 font-display text-[length:clamp(1.875rem,4vw,2.75rem)] font-bold leading-[1.1] text-[var(--color-text)]"
              >
                Answers before you sign up.
              </h2>
            </div>

            <div className="mt-10 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
              {faqs.map(({ q, a }) => (
                <details key={q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-display text-[length:var(--font-size-base)] font-bold text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary)] lg:text-[length:var(--font-size-lg)] [&::-webkit-details-marker]:hidden">
                    {q}
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-[var(--color-primary)] transition-transform duration-[var(--duration-normal)] group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="max-w-2xl pb-5 text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                    {a}
                  </p>
                </details>
              ))}
            </div>

            <p className="mt-8 text-center text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
              Still have a question?{' '}
              <Link
                href="/register"
                className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline"
              >
                Create an account
              </Link>{' '}
              and see it for yourself.
            </p>
          </div>
        </section>

        {/* ── Final CTA ────────────────────────────────────────── */}
        <section
          aria-labelledby="cta-heading"
          className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <Image
            src="/images/banner-waves.jpg"
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-surface)_70%,transparent)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-16 text-center lg:px-8 lg:py-24">
            <h2
              id="cta-heading"
              className="font-display text-[length:clamp(1.875rem,4.5vw,3rem)] font-bold leading-[1.08] text-[var(--color-text)]"
            >
              Ready to top up?
            </h2>
            <p className="mt-4 max-w-lg text-[length:var(--font-size-base)] leading-[var(--line-height-loose)] text-[var(--color-text-sub)] lg:text-[length:var(--font-size-lg)]">
              Create a free {brand.name} account, fund your wallet and make your first top-up in minutes.
            </p>
            <div className="mt-8 flex w-full flex-col gap-3 lg:w-auto lg:flex-row">
              <Link
                href="/register"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-accent)] px-7 text-[length:var(--font-size-base)] font-semibold text-[var(--color-text-on-accent)] shadow-[var(--shadow-accent)] transition-[filter,transform] duration-[var(--duration-fast)] hover:brightness-105 active:scale-[0.97]"
              >
                Get started free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[52px] items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-7 text-[length:var(--font-size-base)] font-medium text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto w-full max-w-6xl px-5 py-12 lg:px-8 lg:py-16">
          <div className="grid grid-cols-2 gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
            <div className="col-span-2 lg:col-span-1">
              <Logo size="md" />
              <p className="mt-4 max-w-xs text-[length:var(--font-size-sm)] leading-[var(--line-height-loose)] text-[var(--color-muted)]">
                One wallet for airtime, data and everyday bills. Fast, clear and receipt-backed.
              </p>
              <p className="mt-3 text-[length:var(--font-size-xs)] font-medium text-[var(--color-muted-2)]">
                {brand.domain}
              </p>
            </div>

            <div>
              <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
                Services
              </h3>
              <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                <li><Link href="/data" className="transition-colors hover:text-[var(--color-primary)]">Cheap mobile data</Link></li>
                <li><Link href="/data/mtn" className="transition-colors hover:text-[var(--color-primary)]">MTN data prices</Link></li>
                <li><Link href="/data/airtel" className="transition-colors hover:text-[var(--color-primary)]">Airtel data prices</Link></li>
                <li><Link href="/data/glo" className="transition-colors hover:text-[var(--color-primary)]">Glo data prices</Link></li>
                <li><Link href="/data/9mobile" className="transition-colors hover:text-[var(--color-primary)]">9mobile data prices</Link></li>
                <li><Link href="/airtime" className="transition-colors hover:text-[var(--color-primary)]">Airtime top up</Link></li>
                <li><Link href="/prices" className="transition-colors hover:text-[var(--color-primary)]">All bundle prices</Link></li>
                <li><Link href="/electricity" className="transition-colors hover:text-[var(--color-primary)]">Electricity</Link></li>
                <li><Link href="/cable-tv" className="transition-colors hover:text-[var(--color-primary)]">Cable TV</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
                Account
              </h3>
              <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                <li><Link href="/login" className="transition-colors hover:text-[var(--color-primary)]">Sign in</Link></li>
                <li><Link href="/register" className="transition-colors hover:text-[var(--color-primary)]">Create account</Link></li>
                <li><Link href="/forgot-password" className="transition-colors hover:text-[var(--color-primary)]">Forgot password</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[length:var(--font-size-xs)] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-text)]">
                Learn more
              </h3>
              <ul className="mt-4 space-y-3 text-[length:var(--font-size-sm)] text-[var(--color-muted)]">
                <li><a href="#how-it-works" className="transition-colors hover:text-[var(--color-primary)]">How it works</a></li>
                <li><a href="#why" className="transition-colors hover:text-[var(--color-primary)]">Why {brand.name}</a></li>
                <li><a href="#data-prices" className="transition-colors hover:text-[var(--color-primary)]">Data prices by network</a></li>
                <li><a href="#faq" className="transition-colors hover:text-[var(--color-primary)]">FAQ</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-[var(--color-border)] pt-6 text-[length:var(--font-size-xs)] text-[var(--color-muted)] lg:flex-row lg:items-center lg:justify-between">
            <p>© {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
            <p>Wallet funding secured by Paystack.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
