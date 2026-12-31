/**
 * AdminSystemConfigContent — read-only view of current platform settings
 * xs: stacked cards; lg+: 2-col grid
 */

'use client';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { formatNaira } from '@/lib/utils';
import type { SystemConfigDto } from '@vtu/shared-types';

function useSystemConfig() {
  return useQuery<SystemConfigDto, Error>({
    queryKey: ['admin', 'system-config'],
    queryFn: async () => {
      const res = await apiClient.get<SystemConfigDto>('/admin/system-config');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load config');
      return res.data;
    },
    staleTime: 60_000,
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-[var(--color-border)] last:border-0">
      <span className="text-[var(--font-size-sm)] text-[var(--color-muted)]">{label}</span>
      <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)] text-right break-all">
        {value}
      </span>
    </div>
  );
}

export function AdminSystemConfigContent() {
  const { data, isLoading, isError } = useSystemConfig();

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" className="text-[var(--color-primary)]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Failed to load system configuration
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
        These values come from the API environment. This page is read-only.
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Platform</CardTitle>
            <Badge variant={data.environment === 'production' ? 'success' : 'warning'}>
              {data.environment}
            </Badge>
          </CardHeader>
          <CardContent>
            <Row label="App URL" value={data.appUrl ?? '—'} />
            <Row label="Maintenance mode" value={data.maintenanceMode ? 'On' : 'Off'} />
            <Row label="SMS provider" value={data.smsProvider ?? '—'} />
            <Row label="Reconciliation cron" value={data.reconciliationCron ?? '—'} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Wallet funding fee</CardTitle>
          </CardHeader>
          <CardContent>
            <Row label="Flat fee (below threshold)" value={formatNaira(data.fundingFee.flatKobo)} />
            <Row
              label="High fee (at/above threshold)"
              value={formatNaira(data.fundingFee.highKobo)}
            />
            <Row label="Tax part of high fee" value={formatNaira(data.fundingFee.taxPartKobo)} />
            <Row
              label="Threshold"
              value={formatNaira(data.fundingFee.taxThresholdKobo)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>OTP & PIN limits</CardTitle>
          </CardHeader>
          <CardContent>
            <Row label="OTP expiry" value={`${data.otp.expiresInMinutes} minutes`} />
            <Row label="OTP max attempts" value={String(data.otp.maxAttempts)} />
            <Row label="PIN max attempts" value={String(data.pin.maxAttempts)} />
            <Row label="PIN lockout" value={`${data.pin.lockoutMinutes} minutes`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rate limits</CardTitle>
          </CardHeader>
          <CardContent>
            <Row
              label="Auth requests"
              value={`${data.rateLimit.authMax} per ${data.rateLimit.authTtlSec}s`}
            />
            <Row
              label="Global requests"
              value={`${data.rateLimit.globalMax} per ${data.rateLimit.globalTtlSec}s`}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
