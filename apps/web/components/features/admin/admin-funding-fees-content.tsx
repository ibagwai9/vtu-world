/**
 * AdminFundingFeesContent — wallet funding fee report (read-only)
 * xs: stacked cards; lg+: tables
 */

'use client';

import * as React from 'react';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { formatNaira } from '@/lib/utils';
import type { FundingFeeReportDto } from '@vtu/shared-types';

function useFundingFees(from: string, to: string) {
  return useQuery<FundingFeeReportDto, Error>({
    queryKey: ['admin', 'funding-fees', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', new Date(from).toISOString());
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        params.set('to', end.toISOString());
      }
      const qs = params.toString();
      const res = await apiClient.get<FundingFeeReportDto>(
        `/admin/reports/funding-fees${qs ? `?${qs}` : ''}`,
      );
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load report');
      return res.data;
    },
    staleTime: 30_000,
  });
}

function labelReason(reason: string) {
  return reason.replace(/_/g, ' ');
}

export function AdminFundingFeesContent() {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const { data, isLoading, isError } = useFundingFees(from, to);

  return (
    <div className="flex flex-col gap-5">
      {/* Date filter */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-md">
        <Input
          type="date"
          label="From"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          type="date"
          label="To"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {isError && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load funding fee report
        </p>
      )}

      {data && (
        <>
          {/* Totals */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-5">
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">Total fees collected</p>
                <p className="font-display text-[var(--font-size-xl)] font-bold text-[var(--color-text)]">
                  {formatNaira(data.totalFeeKobo)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">ZenVTU revenue</p>
                <p className="font-display text-[var(--font-size-xl)] font-bold text-[var(--color-text)]">
                  {formatNaira(data.revenueKobo)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">Tax collected</p>
                <p className="font-display text-[var(--font-size-xl)] font-bold text-[var(--color-text)]">
                  {formatNaira(data.taxKobo)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Fee breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              {data.breakdown.length === 0 ? (
                <p className="py-6 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
                  No funding fees recorded for this period
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left" aria-label="Funding fee breakdown">
                    <thead>
                      <tr>
                        {['Category', 'Reason', 'Transactions', 'Amount'].map((h) => (
                          <th
                            key={h}
                            className="py-2 pr-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.breakdown.map((row) => (
                        <tr
                          key={`${row.category}-${row.reason}`}
                          className="border-t border-[var(--color-border)]"
                        >
                          <td className="py-2 pr-4">
                            <Badge variant={row.category === 'TAX' ? 'warning' : 'success'}>
                              {row.category}
                            </Badge>
                          </td>
                          <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-text)] capitalize">
                            {labelReason(row.reason)}
                          </td>
                          <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
                            {row.count}
                          </td>
                          <td className="py-2 text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                            {formatNaira(row.amountKobo)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent entries */}
          <Card>
            <CardHeader>
              <CardTitle>Recent fee entries</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recent.length === 0 ? (
                <p className="py-6 text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
                  No fee entries yet
                </p>
              ) : (
                <>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left" aria-label="Recent fee entries">
                      <thead>
                        <tr>
                          {['Date', 'Category', 'Reason', 'Provider', 'Amount', 'Reference'].map((h) => (
                            <th
                              key={h}
                              className="py-2 pr-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.recent.map((entry) => (
                          <tr key={entry.id} className="border-t border-[var(--color-border)]">
                            <td className="py-2 pr-4 text-[var(--font-size-xs)] text-[var(--color-muted)] whitespace-nowrap">
                              {new Date(entry.createdAt).toLocaleString('en-NG', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                            <td className="py-2 pr-4">
                              <Badge variant={entry.category === 'TAX' ? 'warning' : 'success'}>
                                {entry.category}
                              </Badge>
                            </td>
                            <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-text)] capitalize">
                              {labelReason(entry.reason)}
                            </td>
                            <td className="py-2 pr-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
                              {entry.provider}
                            </td>
                            <td className="py-2 pr-4 text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                              {formatNaira(entry.amountKobo)}
                            </td>
                            <td className="py-2 text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
                              {entry.reference.slice(0, 16)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ul className="lg:hidden flex flex-col" role="list">
                    {data.recent.map((entry) => (
                      <li
                        key={entry.id}
                        className="py-3 border-b border-[var(--color-border)] last:border-0 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)] capitalize">
                            {labelReason(entry.reason)}
                          </span>
                          <span className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
                            {formatNaira(entry.amountKobo)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={entry.category === 'TAX' ? 'warning' : 'success'}>
                            {entry.category}
                          </Badge>
                          <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                            {entry.provider} · {new Date(entry.createdAt).toLocaleDateString('en-NG')}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
