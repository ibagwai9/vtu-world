import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Roles & Permissions — Admin' };

export default function AdminRolesPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
        Roles & Permissions
      </h1>
      {/* TODO: RolesTable, PermissionsMatrix, AssignRoleDialog */}
    </div>
  );
}
