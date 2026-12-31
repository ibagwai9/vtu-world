/**
 * AdminThemeManagerContent — read-only list of themes and versions
 * xs: stacked cards; lg+: 2-col grid
 */

'use client';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminThemeDto } from '@vtu/shared-types';

function useThemes() {
  return useQuery<AdminThemeDto[], Error>({
    queryKey: ['admin', 'themes'],
    queryFn: async () => {
      const res = await apiClient.get<AdminThemeDto[]>('/admin/themes');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load themes');
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function AdminThemeManagerContent() {
  const { data: themes, isLoading, isError } = useThemes();

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" className="text-[var(--color-primary)]" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Failed to load themes
      </p>
    );
  }

  if (!themes || themes.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-[var(--font-size-sm)] text-[var(--color-text)]">
            No custom themes configured yet.
          </p>
          <p className="mt-1 text-[var(--font-size-xs)] text-[var(--color-muted)]">
            The platform is using the default design tokens from tokens.css.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {themes.map((theme) => {
        const activeVersion = theme.versions.find((v) => !v.isDraft);
        const tokenCount = activeVersion ? Object.keys(activeVersion.tokens ?? {}).length : 0;
        return (
          <Card key={theme.id} variant="elevated">
            <CardContent className="flex flex-col gap-3 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--color-text)]">{theme.name}</p>
                  {theme.description && (
                    <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                      {theme.description}
                    </p>
                  )}
                </div>
                {theme.isActive ? (
                  <Badge variant="success">Active</Badge>
                ) : (
                  <Badge variant="muted">Inactive</Badge>
                )}
              </div>

              <div className="flex flex-wrap gap-2 text-[var(--font-size-xs)] text-[var(--color-muted)]">
                <span>{Object.keys(activeVersion?.tokens ?? {}).length || tokenCount} tokens</span>
                <span>·</span>
                <span>
                  {theme.versions.length} version{theme.versions.length !== 1 ? 's' : ''}
                </span>
                {activeVersion?.activatedAt && (
                  <>
                    <span>·</span>
                    <span>
                      Activated {new Date(activeVersion.activatedAt).toLocaleDateString('en-NG')}
                    </span>
                  </>
                )}
              </div>

              {activeVersion && Object.keys(activeVersion.tokens ?? {}).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(activeVersion.tokens)
                    .filter(([key]) => key.startsWith('--color-'))
                    .slice(0, 6)
                    .map(([key, value]) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2 py-1 text-[var(--font-size-xs)] text-[var(--color-text-sub)]"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-block h-3 w-3 rounded-full border border-[var(--color-border)]"
                          style={{ background: value }}
                        />
                        {key.replace('--color-', '')}
                      </span>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
