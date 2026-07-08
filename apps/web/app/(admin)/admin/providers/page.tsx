import type { Metadata } from 'next';
import { AdminProvidersContent } from '@/components/features/admin/admin-providers-content';

export const metadata: Metadata = { title: 'Providers — Admin' };

export default function AdminProvidersPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Providers</h1>
      <AdminProvidersContent />
    </div>
  );
}
