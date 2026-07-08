// Force dynamic — providers (ThemeProvider) are client-only
export const dynamic = 'force-dynamic';

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
