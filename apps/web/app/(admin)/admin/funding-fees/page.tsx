import type { Metadata } from 'next';
import { AdminFundingFeesContent } from '@/components/features/admin/admin-funding-fees-content';

export const metadata: Metadata = { title: 'Funding & Fees — Admin' };

export default function AdminFundingFeesPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Wallet Funding &amp; Fees
      </h1>
      <AdminFundingFeesContent />
    </div>
  );
}
