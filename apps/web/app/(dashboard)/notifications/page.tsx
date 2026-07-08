import type { Metadata } from 'next';
import { NotificationsContent } from '@/components/features/notifications/notifications-content';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-24 lg:pb-6 lg:px-6">
      <NotificationsContent />
    </div>
  );
}
