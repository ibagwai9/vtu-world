import Link from 'next/link';
import {
  Wifi,
  Phone,
  Zap,
  Tv2,
  ArrowRight,
  ShieldCheck,
  Clock,
  BadgePercent,
} from 'lucide-react';
import { Logo } from '@/components/ui/logo';

const services = [
  { icon: Phone,   label: 'Airtime',     desc: 'All networks, instant top-up' },
  { icon: Wifi,    label: 'Data',        desc: 'Cheapest data bundles' },
  { icon: Zap,     label: 'Electricity', desc: 'Prepaid & postpaid tokens' },
  { icon: Tv2,     label: 'Cable TV',    desc: 'DSTV, GOtv, Startimes' },
];

const perks = [
  { icon: ShieldCheck, label: 'Secure',       desc: 'Bank-grade encryption on every transaction' },
  { icon: Clock,       label: 'Instant',      desc: 'Transactions complete in under 5 seconds' },
  { icon: BadgePercent,label: 'Best rates',   desc: 'No hidden charges, always fair pricing' },
];

export default function LandingPage() {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--color-bg)', color: 'var(--color-text)' }}
    >
      {/* ── Nav ─────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-5 py-4"
        style={{
          background: 'rgba(247,249,248,0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Logo size="sm" />
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="px-4 py-2 rounded-[var(--radius-button)] text-sm font-medium transition-colors"
            style={{ color: 'var(--color-primary)' }}
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="px-4 py-2 rounded-[var(--radius-button)] text-sm font-medium transition-all"
            style={{
              background: 'var(--color-primary)',
              color: 'var(--color-text-on-primary)',
              boxShadow: 'var(--shadow-primary)',
            }}
          >
            Get started
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {/* ── Hero ────────────────────────────────────────────── */}
        <section className="flex flex-col items-center text-center px-5 pt-16 pb-12 lg:pt-24 lg:pb-20">
          {/* Pill badge */}
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6"
            style={{
              background: 'rgba(15, 110, 92, 0.1)',
              color: 'var(--color-primary)',
              border: '1px solid rgba(15, 110, 92, 0.2)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: 'var(--color-primary)' }}
            />
            Nigeria&apos;s smartest VTU platform
          </div>

          <h1
            className="text-4xl lg:text-5xl font-bold leading-tight tracking-tight mb-4 max-w-lg"
            style={{ fontFamily: 'var(--font-family-display)', color: 'var(--color-text)' }}
          >
            Top up anything,{' '}
            <span style={{ color: 'var(--color-primary)' }}>instantly</span>
          </h1>

          <p
            className="text-base lg:text-lg max-w-sm mb-8"
            style={{ color: 'var(--color-muted)', lineHeight: '1.6' }}
          >
            Airtime, data, electricity, cable TV — all in one place.
            Fast, reliable, always the best rates.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs sm:max-w-none sm:w-auto">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-[var(--radius-button)] font-semibold text-base transition-all active:scale-[0.97]"
              style={{
                background: 'var(--color-primary)',
                color: 'var(--color-text-on-primary)',
                boxShadow: 'var(--shadow-primary)',
              }}
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center h-12 px-7 rounded-[var(--radius-button)] font-medium text-base transition-all border active:scale-[0.97]"
              style={{
                color: 'var(--color-text)',
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
              }}
            >
              Sign in
            </Link>
          </div>
        </section>

        {/* ── Services grid ───────────────────────────────────── */}
        <section className="px-5 pb-12 lg:pb-16">
          <div className="max-w-lg mx-auto">
            <p
              className="text-center text-xs font-medium tracking-wider uppercase mb-6"
              style={{ color: 'var(--color-muted)' }}
            >
              Everything you need
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {services.map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="flex flex-col gap-3 p-4 rounded-[var(--radius-card)] transition-shadow hover:shadow-md"
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div
                    className="h-10 w-10 rounded-[var(--radius-md)] flex items-center justify-center"
                    style={{ background: 'rgba(15, 110, 92, 0.08)' }}
                  >
                    <Icon className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm" style={{ color: 'var(--color-text)' }}>
                      {label}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Perks strip ─────────────────────────────────────── */}
        <section
          className="px-5 py-10 lg:py-12"
          style={{ background: 'var(--color-surface)', borderTop: '1px solid var(--color-border)' }}
        >
          <div className="max-w-lg mx-auto flex flex-col lg:flex-row gap-6 lg:gap-8">
            {perks.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3 flex-1">
                <div
                  className="h-8 w-8 rounded-[var(--radius-sm)] flex-shrink-0 flex items-center justify-center mt-0.5"
                  style={{ background: 'rgba(15, 110, 92, 0.1)' }}
                >
                  <Icon className="h-4 w-4" style={{ color: 'var(--color-primary)' }} />
                </div>
                <div>
                  <p className="font-semibold text-sm" style={{ color: 'var(--color-text)' }}>
                    {label}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA ─────────────────────────────────────────────── */}
        <section className="px-5 py-12 lg:py-16 flex flex-col items-center text-center">
          <h2
            className="text-2xl lg:text-3xl font-bold mb-3"
            style={{ fontFamily: 'var(--font-family-display)', color: 'var(--color-text)' }}
          >
            Ready to top up?
          </h2>
          <p className="text-sm mb-6" style={{ color: 'var(--color-muted)' }}>
            Join thousands of Nigerians already saving time and money.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 h-12 px-8 rounded-[var(--radius-button)] font-semibold text-base transition-all active:scale-[0.97]"
            style={{
              background: 'var(--color-accent)',
              color: 'var(--color-text-on-accent)',
              boxShadow: 'var(--shadow-accent)',
            }}
          >
            Get started for free
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer
        className="px-5 py-6 text-center text-xs"
        style={{
          color: 'var(--color-muted)',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        © {new Date().getFullYear()} VTU Platform · All rights reserved
      </footer>
    </div>
  );
}
