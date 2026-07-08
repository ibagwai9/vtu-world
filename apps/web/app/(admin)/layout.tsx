import { AdminLayout } from '@/components/layout/admin-layout';

// Force dynamic rendering — admin requires auth context (Zustand/TanStack Query)
export const dynamic = 'force-dynamic';

export default function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
