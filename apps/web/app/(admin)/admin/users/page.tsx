import type { Metadata } from 'next';
import { AdminUsersContent } from '@/components/features/admin/admin-users-content';

export const metadata: Metadata = { title: 'Users — Admin' };

export default function AdminUsersPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Users</h1>
      <AdminUsersContent />
    </div>
  );
}
