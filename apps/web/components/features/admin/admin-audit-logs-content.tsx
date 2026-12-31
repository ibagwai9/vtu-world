/**
 * AdminAuditLogsContent — read-only audit log table
 */

'use client';

import * as React from 'react';
import { Search } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AuditLogDto, PaginatedDto } from '@vtu/shared-types';

// ── Hook ──────────────────────────────────────────────────────────────────────

function useAuditLogs(search: string) {
  return useQuery<AuditLogDto[], Error>({
    queryKey: ['admin', 'audit-logs', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('action', search);
      params.set('limit', '50');
      const res = await apiClient.get<PaginatedDto<AuditLogDto>>(`/admin/audit-logs?${params.toString()}`);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load audit logs');
      return Array.isArray(res.data) ? res.data : res.data.items;
    },
    staleTime: 30_000,
  });
}

// ── Log row ───────────────────────────────────────────────────────────────────

function AuditLogRow({ log }: { log: AuditLogDto }) {
  return (
    <tr className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-2)] transition-colors">
      <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono whitespace-nowrap">
        {new Date(log.createdAt).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'medium' })}
      </td>
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-text)] font-medium">
        {log.action}
      </td>
      <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
        {log.userId ? log.userId.slice(0, 8) + '…' : '—'}
      </td>
      <td className="py-3 px-4 max-w-xs">
        <span className="block truncate text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
          {log.metadata != null ? JSON.stringify(log.metadata as Record<string, unknown>).slice(0, 80) : '—'}
        </span>
      </td>
    </tr>
  );
}

// ── Mobile log card ───────────────────────────────────────────────────────────

function AuditLogCard({ log }: { log: AuditLogDto }) {
  return (
    <div className="py-4 border-b border-[var(--color-border)] last:border-0 flex flex-col gap-1">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">{log.action}</span>
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] whitespace-nowrap">
          {new Date(log.createdAt).toLocaleDateString('en-NG')}
        </span>
      </div>
      {log.userId && (
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
          User: {log.userId.slice(0, 8)}…
        </span>
      )}
      {log.metadata != null && (
        <span className="text-[var(--font-size-xs)] text-[var(--color-muted)] truncate font-mono">
          {JSON.stringify(log.metadata as Record<string, unknown>).slice(0, 60)}
        </span>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function AdminAuditLogsContent() {
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data: logs, isLoading, isError } = useAuditLogs(debouncedSearch);

  return (
    <div className="flex flex-col gap-5">
      {/* Search */}
      <div className="max-w-sm">
        <Input
          type="search"
          placeholder="Filter by action…"
          startAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
          value={search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          aria-label="Filter audit logs"
        />
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {isError && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load audit logs
        </p>
      )}

      {!isLoading && !isError && (!logs || logs.length === 0) && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          No audit logs found
        </p>
      )}

      {logs && logs.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)]">
            <table className="w-full text-left" aria-label="Audit logs table">
              <thead className="bg-[var(--color-surface-2)]">
                <tr>
                  {['Timestamp', 'Action', 'User ID', 'Metadata'].map((h) => (
                    <th key={h} className="py-3 px-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-[var(--color-surface)]">
                {logs.map((log) => <AuditLogRow key={log.id} log={log} />)}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul
            className="lg:hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4"
            role="list"
          >
            {logs.map((log) => <li key={log.id}><AuditLogCard log={log} /></li>)}
          </ul>

          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            Showing {logs.length} entries (read-only)
          </p>
        </>
      )}
    </div>
  );
}
