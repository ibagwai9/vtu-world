import type { Metadata } from 'next';
import { TransactionDetailView } from '@/components/features/transactions/transaction-detail-view';

export const metadata: Metadata = { title: 'Transaction' };

export default function TransactionDetailPage({ params }: { params: { id: string } }) {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <TransactionDetailView transactionId={params.id} />
    </div>
  );
}
