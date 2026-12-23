import type { Metadata } from 'next';
import { BulkDataClient } from '@/components/features/bulk-data/bulk-data-client';

export const metadata: Metadata = { title: 'Bulk Data' };

export default function BulkDataPage() {
  return (
    <div className="flex min-w-0 flex-col gap-5 px-4 pt-6 pb-24 lg:px-6 lg:pb-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Bulk Mobile Data</h1>
        <p className="text-sm text-[var(--color-text-sub)]">
          Upload one Excel or CSV file of phone numbers. Each number is checked, priced and bought
          one by one.
        </p>
      </div>
      <BulkDataClient />
    </div>
  );
}
