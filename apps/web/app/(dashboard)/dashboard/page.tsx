import type { Metadata } from 'next';
import { WalletCard } from '@/components/features/wallet/wallet-card';
import { QuickActions } from '@/components/features/dashboard/quick-actions';
import { RecentTransactions } from '@/components/features/dashboard/recent-transactions';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <WalletCard />
      <QuickActions />
      <RecentTransactions />
    </div>
  );
}
