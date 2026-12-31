import type { Metadata } from 'next';
import { AdminRolesContent } from '@/components/features/admin/admin-roles-content';

export const metadata: Metadata = { title: 'Roles & Permissions — Admin' };

export default function AdminRolesPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Roles &amp; Permissions
      </h1>
      <AdminRolesContent />
    </div>
  );
}
