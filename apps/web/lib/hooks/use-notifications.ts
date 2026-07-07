/**
 * useNotifications hooks
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { NotificationDto } from '@vtu/shared-types';

export const notifKeys = {
  all: ['notifications'] as const,
  list: () => [...notifKeys.all, 'list'] as const,
};

export function useNotifications() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery<NotificationDto[], Error>({
    queryKey: notifKeys.list(),
    queryFn: async () => {
      const res = await apiClient.get<NotificationDto[]>('/notifications');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load notifications');
      }
      return res.data;
    },
    enabled: isAuthenticated,
    staleTime: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.patch<null>(`/notifications/${id}/read`, {});
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess() {
      void queryClient.invalidateQueries({ queryKey: notifKeys.list() });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<null>('/notifications/mark-all-read', {});
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess() {
      void queryClient.invalidateQueries({ queryKey: notifKeys.list() });
    },
  });
}
