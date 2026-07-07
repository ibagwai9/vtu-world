import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Analytics — Admin' };

export default function AdminAnalyticsPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Analytics</h1>
      {/* TODO: RevenueChart, TransactionVolumeChart, UserGrowthChart, StatCards */}
    </div>
  );
}
