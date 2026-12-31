import type { Metadata } from 'next';
import { AdminOverviewContent } from '@/components/features/admin/admin-overview-content';

export const metadata: Metadata = { title: 'Overview — Admin' };

export default function AdminAnalyticsPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Overview</h1>
      <AdminOverviewContent />
    </div>
  );
}
