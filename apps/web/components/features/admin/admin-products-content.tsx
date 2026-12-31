/**
 * AdminProductsContent — data plans & pricing catalog (read-only view)
 * xs: card list; lg+: table
 */

'use client';

import * as React from 'react';
import { Search } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { formatNaira, cn } from '@/lib/utils';
import type { PaginatedDto, ProductDto, ProviderDto } from '@vtu/shared-types';

const SERVICE_TYPES = ['', 'DATA', 'AIRTIME', 'CABLE', 'ELECTRICITY', 'EDUCATION'] as const;

function useProducts(serviceType: string) {
  return useQuery<ProductDto[], Error>({
    queryKey: ['admin', 'products', serviceType],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('limit', '100');
      if (serviceType) params.set('serviceType', serviceType);
      const res = await apiClient.get<PaginatedDto<ProductDto>>(`/admin/products?${params.toString()}`);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load products');
      return Array.isArray(res.data) ? res.data : res.data.items;
    },
    staleTime: 60_000,
  });
}

function useProviders() {
  return useQuery<ProviderDto[], Error>({
    queryKey: ['admin', 'providers'],
    queryFn: async () => {
      const res = await apiClient.get<ProviderDto[]>('/admin/providers');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load providers');
      return res.data;
    },
    staleTime: 60_000,
  });
}

function productMeta(p: ProductDto) {
  const parts: string[] = [];
  if (p.network) parts.push(p.network.toUpperCase());
  if (p.dataPlanCategory) parts.push(p.dataPlanCategory.replace(/_/g, ' '));
  if (p.dataSize) parts.push(p.dataSize);
  if (p.disco?.code) parts.push(p.disco.code);
  if (p.meterType) parts.push(p.meterType);
  return parts.join(' · ') || '—';
}

export function AdminProductsContent() {
  const [serviceType, setServiceType] = React.useState('');
  const [search, setSearch] = React.useState('');
  const { data: products, isLoading, isError } = useProducts(serviceType);
  const { data: providers } = useProviders();

  const providerNames = React.useMemo(() => {
    const map = new Map<string, string>();
    (providers ?? []).forEach((p) => map.set(p.id, p.name));
    return map;
  }, [providers]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products ?? [];
    return (products ?? []).filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.externalCode.toLowerCase().includes(q) ||
        (p.network ?? '').toLowerCase().includes(q),
    );
  }, [products, search]);

  return (
    <div className="flex flex-col gap-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="max-w-sm flex-1">
          <Input
            type="search"
            placeholder="Search plan name, code, or network…"
            startAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            aria-label="Search data plans"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {SERVICE_TYPES.map((s) => (
            <button
              key={s || 'all'}
              onClick={() => setServiceType(s)}
              className={cn(
                'shrink-0 rounded-[var(--radius-full)] px-3 py-1.5',
                'text-[var(--font-size-xs)] font-medium whitespace-nowrap capitalize',
                'transition-colors',
                serviceType === s
                  ? 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-sub)] hover:bg-[var(--color-border)]',
              )}
            >
              {s ? s.toLowerCase() : 'All'}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {isError && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load plans
        </p>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          No plans found
        </p>
      )}

      {filtered.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)]">
            <table className="w-full text-left" aria-label="Plans table">
              <thead className="bg-[var(--color-surface-2)]">
                <tr>
                  {['Service', 'Plan', 'Details', 'Price', 'Provider', 'Status'].map((h) => (
                    <th
                      key={h}
                      className="py-3 px-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-[var(--color-surface)]">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-2)] transition-colors"
                  >
                    <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)] uppercase">
                      {p.serviceType}
                    </td>
                    <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-text)]">
                      {p.name}
                      <span className="block text-[var(--font-size-xs)] text-[var(--color-muted)] font-mono">
                        {p.externalCode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)]">
                      {productMeta(p)}
                    </td>
                    <td className="py-3 px-4 text-[var(--font-size-sm)] font-medium text-[var(--color-text)] whitespace-nowrap">
                      {formatNaira(p.priceKobo)}
                    </td>
                    <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
                      {providerNames.get(p.providerId) ?? '—'}
                    </td>
                    <td className="py-3 px-4">
                      {p.isActive ? (
                        <Badge variant="success">Active</Badge>
                      ) : (
                        <Badge variant="muted">Inactive</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul
            className="lg:hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4"
            role="list"
          >
            {filtered.map((p) => (
              <li
                key={p.id}
                className="flex items-start justify-between gap-3 py-4 border-b border-[var(--color-border)] last:border-0"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">
                    {p.name}
                  </span>
                  <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                    {productMeta(p)}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="muted">{p.serviceType}</Badge>
                    {p.isActive ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="muted">Inactive</Badge>
                    )}
                  </div>
                </div>
                <span className="shrink-0 text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
                  {formatNaira(p.priceKobo)}
                </span>
              </li>
            ))}
          </ul>

          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            {filtered.length} plan{filtered.length !== 1 ? 's' : ''} shown
          </p>
        </>
      )}
    </div>
  );
}
