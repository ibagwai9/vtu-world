import type { Metadata } from 'next';
import { AdminThemeManagerContent } from '@/components/features/admin/admin-theme-manager-content';

export const metadata: Metadata = { title: 'Theme Manager — Admin' };

export default function AdminThemeManagerPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Theme Manager</h1>
      <AdminThemeManagerContent />
    </div>
  );
}
