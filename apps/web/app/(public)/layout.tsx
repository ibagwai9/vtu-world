import { AuthLayout } from '@/components/layout/auth-layout';

// Force dynamic — providers (ThemeProvider, QueryProvider) are client-only
export const dynamic = 'force-dynamic';

export default function PublicGroupLayout({ children }: { children: React.ReactNode }) {
  return <AuthLayout>{children}</AuthLayout>;
}
