import type { Metadata } from 'next';
import { AdminProductsContent } from '@/components/features/admin/admin-products-content';

export const metadata: Metadata = { title: 'Data Plans & Pricing — Admin' };

export default function AdminProductsPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Data Plans &amp; Pricing
      </h1>
      <AdminProductsContent />
    </div>
  );
}
