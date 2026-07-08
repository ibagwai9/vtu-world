/**
 * NotificationsContent — notification list + mark-read
 * xs: full-width stacked list
 * lg+: same, constrained by parent padding
 */

'use client';

import * as React from 'react';
import { Bell, CheckCheck, Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllRead,
} from '@/lib/hooks/use-notifications';
import { cn } from '@/lib/utils';
import type { NotificationDto } from '@vtu/shared-types';

// ── Type icon ─────────────────────────────────────────────────────────────────

function NotifIcon({ type }: { type: NotificationDto['type'] }) {
  const base = 'h-5 w-5';
  switch (type) {
    case 'success':
      return <CheckCircle2 className={cn(base, 'text-[var(--color-success)]')} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={cn(base, 'text-[var(--color-warning)]')} aria-hidden="true" />;
    case 'error':
      return <XCircle className={cn(base, 'text-[var(--color-danger)]')} aria-hidden="true" />;
    default:
      return <Info className={cn(base, 'text-[var(--color-primary)]')} aria-hidden="true" />;
  }
}

// ── Single notification row ───────────────────────────────────────────────────

function NotificationRow({ notif }: { notif: NotificationDto }) {
  const markRead = useMarkNotificationRead();
  const { toast } = useToast();

  async function handleMarkRead() {
    if (notif.read) return;
    try {
      await markRead.mutateAsync(notif.id);
    } catch {
      toast({
        title: 'Error',
        description: 'Could not mark as read',
        variant: 'danger',
      });
    }
  }

  return (
    <div
      className={cn(
        'flex items-start gap-3 py-4 px-4 border-b border-[var(--color-border)] last:border-0',
        'transition-colors duration-[var(--duration-fast)]',
        !notif.read && 'bg-[color-mix(in_srgb,var(--color-primary)_4%,transparent)]'
      )}
    >
      {/* Icon */}
      <div className="mt-0.5 shrink-0">
        <NotifIcon type={notif.type} />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-0.5 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text)] truncate">
            {notif.title}
          </p>
          {!notif.read && (
            <span
              className="inline-block h-2 w-2 rounded-full bg-[var(--color-primary)] shrink-0"
              aria-label="Unread"
            />
          )}
        </div>
        <p className="text-[var(--font-size-sm)] text-[var(--color-text-sub)]">
          {notif.body}
        </p>
        <p className="text-[var(--font-size-xs)] text-[var(--color-muted)] mt-0.5">
          {new Date(notif.createdAt).toLocaleString('en-NG', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </p>
      </div>

      {/* Mark read button */}
      {!notif.read && (
        <button
          type="button"
          aria-label="Mark as read"
          onClick={handleMarkRead}
          disabled={markRead.isPending}
          className="shrink-0 p-1.5 rounded-full hover:bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors disabled:opacity-50"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function NotificationsContent() {
  const { data: notifications, isLoading, isError } = useNotifications();
  const markAllRead = useMarkAllRead();
  const { toast } = useToast();

  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  async function handleMarkAllRead() {
    try {
      await markAllRead.mutateAsync();
      toast({
        title: 'All notifications marked as read',
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Could not mark all as read',
        variant: 'danger',
      });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-bold text-[var(--color-text)]">
            Notifications
          </h1>
          {unreadCount > 0 && (
            <Badge variant="primary">{unreadCount} new</Badge>
          )}
        </div>

        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAllRead}
            loading={markAllRead.isPending}
            aria-label="Mark all notifications as read"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read
          </Button>
        )}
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
          Failed to load notifications
        </p>
      )}

      {/* Empty state */}
      {!isLoading && !isError && (!notifications || notifications.length === 0) && (
        <div className="flex flex-col items-center gap-3 py-16">
          <Bell className="h-10 w-10 text-[var(--color-muted)]" aria-hidden="true" />
          <p className="text-[var(--font-size-base)] font-medium text-[var(--color-text-sub)]">
            No notifications yet
          </p>
          <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
            You&apos;ll be notified about purchases and account activity here
          </p>
        </div>
      )}

      {/* List */}
      {notifications && notifications.length > 0 && (
        <ul
          role="list"
          aria-label="Notifications"
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden"
        >
          {notifications.map((notif) => (
            <li key={notif.id}>
              <NotificationRow notif={notif} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
