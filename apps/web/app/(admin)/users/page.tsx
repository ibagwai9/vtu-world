import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Users — Admin' };

export default function AdminUsersPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Users</h1>
      {/* TODO: UsersDataTable, UserSearchFilter, UserDetailDrawer */}
    </div>
  );
}
