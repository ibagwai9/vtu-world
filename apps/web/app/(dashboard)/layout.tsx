import { DashboardLayout } from '@/components/layout/dashboard-layout';

// Force dynamic rendering — dashboard requires auth context (Zustand/TanStack Query)
export const dynamic = 'force-dynamic';

export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
