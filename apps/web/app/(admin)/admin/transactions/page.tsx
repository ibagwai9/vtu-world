import type { Metadata } from 'next';
import { AdminTransactionsContent } from '@/components/features/admin/admin-transactions-content';

export const metadata: Metadata = { title: 'Transactions — Admin' };

export default function AdminTransactionsPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Transactions</h1>
      <AdminTransactionsContent />
    </div>
  );
}
