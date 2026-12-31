import type { Metadata } from 'next';
import { AdminSystemConfigContent } from '@/components/features/admin/admin-system-config-content';

export const metadata: Metadata = { title: 'System Config — Admin' };

export default function AdminSystemConfigPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">System Config</h1>
      <AdminSystemConfigContent />
    </div>
  );
}
