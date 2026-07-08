import type { Metadata } from 'next';
import { TransactionList } from '@/components/features/transactions/transaction-list';

export const metadata: Metadata = { title: 'Transactions' };

export default function TransactionsPage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Transactions</h1>
      <TransactionList />
    </div>
  );
}
