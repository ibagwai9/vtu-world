/**
 * AdminUsersContent — users table with search + suspend/unsuspend
 * xs: card list
 * lg+: full table
 */

'use client';

import * as React from 'react';
import { Search, ShieldOff, ShieldCheck } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminUserDto, PaginatedDto } from '@vtu/shared-types';

// ── Hooks ─────────────────────────────────────────────────────────────────────

function useAdminUsers(search: string) {
  return useQuery<AdminUserDto[], Error>({
    queryKey: ['admin', 'users', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      params.set('limit', '50');
      const res = await apiClient.get<PaginatedDto<AdminUserDto>>(`/admin/users?${params.toString()}`);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Failed to load users');
      return Array.isArray(res.data) ? res.data : res.data.items;
    },
    staleTime: 30_000,
  });
}

function useSuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, reason }: { userId: string; reason: string }) => {
      const res = await apiClient.patch<null>(`/admin/users/${userId}/status`, { action: 'suspend', reason });
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess() {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

function useUnsuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiClient.patch<null>(`/admin/users/${userId}/status`, { action: 'activate' });
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess() {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

// ── User row ──────────────────────────────────────────────────────────────────

function UserRow({ user }: { user: AdminUserDto }) {
  const suspend = useSuspendUser();
  const unsuspend = useUnsuspendUser();
  const { toast } = useToast();

  async function handleSuspend() {
    const reason = window.prompt('Reason for suspension:');
    if (!reason) return;
    try {
      await suspend.mutateAsync({ userId: user.id, reason });
      toast({ title: `${user.phone} suspended`, variant: 'warning' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  async function handleUnsuspend() {
    try {
      await unsuspend.mutateAsync(user.id);
      toast({ title: `${user.phone} unsuspended`, variant: 'success' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <tr className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-2)] transition-colors">
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-text)]">{user.phone}</td>
      <td className="py-3 px-4 text-[var(--font-size-sm)] text-[var(--color-muted)]">
        {user.email ?? '—'}
      </td>
      <td className="py-3 px-4">
        <Badge variant="muted">{user.kycTier}</Badge>
      </td>
      <td className="py-3 px-4">
        {user.isSuspended ? (
          <Badge variant="danger">Suspended</Badge>
        ) : (
          <Badge variant="success">Active</Badge>
        )}
      </td>
      <td className="py-3 px-4 text-[var(--font-size-xs)] text-[var(--color-muted)]">
        {user.lastLoginAt
          ? new Date(user.lastLoginAt).toLocaleDateString('en-NG')
          : 'Never'}
      </td>
      <td className="py-3 px-4">
        {user.isSuspended ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUnsuspend}
            loading={unsuspend.isPending}
            aria-label={`Unsuspend ${user.phone}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Unsuspend
          </Button>
        ) : (
          <Button
            variant="danger"
            size="sm"
            onClick={handleSuspend}
            loading={suspend.isPending}
            aria-label={`Suspend ${user.phone}`}
          >
            <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
            Suspend
          </Button>
        )}
      </td>
    </tr>
  );
}

// ── Mobile user card ──────────────────────────────────────────────────────────

function UserCard({ user }: { user: AdminUserDto }) {
  const suspend = useSuspendUser();
  const unsuspend = useUnsuspendUser();
  const { toast } = useToast();

  async function handleSuspend() {
    const reason = window.prompt('Reason for suspension:');
    if (!reason) return;
    try {
      await suspend.mutateAsync({ userId: user.id, reason });
      toast({ title: `${user.phone} suspended`, variant: 'warning' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  async function handleUnsuspend() {
    try {
      await unsuspend.mutateAsync(user.id);
      toast({ title: `${user.phone} unsuspended`, variant: 'success' });
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', variant: 'danger' });
    }
  }

  return (
    <div className="flex items-start justify-between gap-3 py-4 border-b border-[var(--color-border)] last:border-0">
      <div className="flex flex-col gap-1">
        <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text)]">{user.phone}</span>
        {user.email && <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">{user.email}</span>}
        <div className="flex gap-1.5 mt-0.5">
          <Badge variant="muted">{user.kycTier}</Badge>
          {user.isSuspended ? <Badge variant="danger">Suspended</Badge> : <Badge variant="success">Active</Badge>}
        </div>
      </div>
      {user.isSuspended ? (
        <Button variant="secondary" size="sm" onClick={handleUnsuspend} loading={unsuspend.isPending}>
          Unsuspend
        </Button>
      ) : (
        <Button variant="danger" size="sm" onClick={handleSuspend} loading={suspend.isPending}>
          Suspend
        </Button>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function AdminUsersContent() {
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  // Debounce search input
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data: users, isLoading, isError } = useAdminUsers(debouncedSearch);

  return (
    <div className="flex flex-col gap-5">
      {/* Search */}
      <div className="max-w-sm">
        <Input
          type="search"
          placeholder="Search by phone or email…"
          startAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
          value={search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          aria-label="Search users"
        />
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="md" className="text-[var(--color-primary)]" />
        </div>
      )}

      {/* Error */}
      {isError && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Failed to load users
        </p>
      )}

      {/* Empty */}
      {!isLoading && !isError && (!users || users.length === 0) && (
        <p className="text-center py-8 text-[var(--font-size-sm)] text-[var(--color-muted)]">
          No users found
        </p>
      )}

      {users && users.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)]">
            <table className="w-full text-left" aria-label="Users table">
              <thead className="bg-[var(--color-surface-2)]">
                <tr>
                  {['Phone', 'Email', 'KYC', 'Status', 'Last login', 'Action'].map((h) => (
                    <th key={h} className="py-3 px-4 text-[var(--font-size-xs)] font-semibold text-[var(--color-muted)] uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-[var(--color-surface)]">
                {users.map((u) => <UserRow key={u.id} user={u} />)}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul
            className="lg:hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4"
            role="list"
          >
            {users.map((u) => <li key={u.id}><UserCard user={u} /></li>)}
          </ul>

          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            {users.length} user{users.length !== 1 ? 's' : ''} shown
          </p>
        </>
      )}
    </div>
  );
}
