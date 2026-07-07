import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Audit Logs — Admin' };

export default function AdminAuditLogsPage() {
  return (
    <div className="flex flex-col gap-5 p-6">
      <h1 className="font-display text-xl font-bold text-[var(--color-text)]">Audit Logs</h1>
      {/* TODO: AuditLogTable with filters (actor, action, date range) */}
    </div>
  );
}
