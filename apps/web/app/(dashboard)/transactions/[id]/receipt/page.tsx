import type { Metadata } from 'next';
import { ReceiptView } from '@/components/features/transactions/receipt-view';

export const metadata: Metadata = { title: 'Transaction Receipt' };

export default function TransactionReceiptPage({ params }: { params: { id: string } }) {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <ReceiptView transactionId={params.id} />
    </div>
  );
}
