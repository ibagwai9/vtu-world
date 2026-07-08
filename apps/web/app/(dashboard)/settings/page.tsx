import type { Metadata } from 'next';
import { SettingsContent } from '@/components/features/settings/settings-content';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Settings</h1>
      <SettingsContent />
    </div>
  );
}
