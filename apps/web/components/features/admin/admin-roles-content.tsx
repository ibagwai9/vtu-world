/**
 * AdminRolesContent — read-only roles & permissions overview
 * xs: stacked cards; lg+: 2-col grid
 */

'use client';

import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminRoleDto } from '@vtu/shared-types';

function useRoles() {
  return useQuery<AdminRoleDto[], Error>({
    queryKey: ['admin', 'roles'],
    queryFn: async () => {
      const res = await apiClient.get<AdminRoleDto[]>('/admin/roles');
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load roles');
      return res.data;
    },
    staleTime: 60_000,
  });
}

export function AdminRolesContent() {
  const { data: roles, isLoading, isError } = useRoles();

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
        Failed to load roles
      </p>
    );
  }

  if (!roles || roles.length === 0) {
    return (
      <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        No roles configured
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {roles.map((role) => (
        <Card key={role.id} variant="elevated">
          <CardContent className="flex flex-col gap-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-[var(--color-text)]">{role.name}</p>
                {role.description && (
                  <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                    {role.description}
                  </p>
                )}
              </div>
              <Badge variant="muted">
                {role.userCount} user{role.userCount !== 1 ? 's' : ''}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {role.permissions.length === 0 ? (
                <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  No permissions assigned
                </span>
              ) : (
                role.permissions.map((perm) => (
                  <Badge key={perm} variant="primary" className="font-mono">
                    {perm}
                  </Badge>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
