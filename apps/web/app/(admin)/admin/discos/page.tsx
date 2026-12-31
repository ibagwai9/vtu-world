import type { Metadata } from 'next';
import { AdminDiscosContent } from '@/components/features/admin/admin-discos-content';

export const metadata: Metadata = { title: 'DISCOs — Admin' };

export default function AdminDiscosPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Electricity DISCOs
      </h1>
      <AdminDiscosContent />
    </div>
  );
}
