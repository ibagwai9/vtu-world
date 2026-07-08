import type { Metadata } from 'next';
import { DataPurchaseForm } from '@/components/features/purchases/data-purchase-form';

export const metadata: Metadata = { title: 'Buy Data' };

export default function DataPage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Buy Data</h1>
      <DataPurchaseForm />
    </div>
  );
}
