/**
 * BulkDataClient — upload one Excel/CSV file of mixed-network numbers,
 * validate every row, preview live prices, then buy the valid rows one by one.
 */

'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  RotateCcw,
  Trash2,
  UploadCloud,
  Users,
  XCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { PinModal } from '@/components/features/purchases/pin-modal';
import { useAllDataPlans } from '@/lib/hooks/use-purchase';
import { useWallet } from '@/lib/hooks/use-wallet';
import { usePendingDataTransactions } from '@/lib/hooks/use-transactions';
import { apiClient } from '@/lib/api-client';
import { safeUuid } from '@/lib/uuid';
import { cn, formatNaira } from '@/lib/utils';
import {
  MAX_AIRTIME_KOBO,
  MAX_BULK_ROWS,
  MIN_AIRTIME_KOBO,
  NETWORKS,
  buildPlansByNetwork,
  cleanPhone,
  initialDefaultBundles,
  parseNairaAmount,
  summarizeBulkRows,
  validateBulkRows,
  type BulkRow,
  type BulkRowStatus,
  type BulkService,
  type NetworkName,
  type RawBulkRow,
} from '@/lib/bulk-data';
import {
  downloadBulkTemplate,
  downloadErrorReport,
  downloadResultsFile,
  parseBulkFile,
  type BulkRowResult,
  type BulkResultOutcome,
} from '@/lib/bulk-data-files';

const PAGE_SIZE = 20;

const selectClass =
  'h-11 w-full min-w-0 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-[var(--font-size-sm)] text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

interface ContactInfo {
  tel?: string[];
  name?: string[];
}

interface ContactsManager {
  select(properties: string[], options?: { multiple?: boolean }): Promise<ContactInfo[]>;
}

type NavigatorWithContacts = Navigator & { contacts?: ContactsManager };

function parsePastedRows(text: string, service: BulkService): RawBulkRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const collected: { phone: string; bundle: string; amount: string; network: string }[] = [];

  const isPhoneToken = (token: string) => cleanPhone(token).normalized.length === 11;

  for (const line of lines) {
    const parts = line
      .split(/[,\t;]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (!parts.length) continue;

    const splitAsNumbers = parts.length > 1 && parts.every((part) => isPhoneToken(part));
    if (splitAsNumbers) {
      for (const phone of parts) {
        collected.push({ phone, bundle: '', amount: '', network: '' });
      }
      continue;
    }

    const [phone = '', second = '', third = ''] = parts;
    collected.push(
      service === 'airtime'
        ? { phone, bundle: '', amount: second, network: third }
        : { phone, bundle: second, amount: '', network: third },
    );
  }

  if (!collected.length) {
    throw new Error('Paste at least one phone number.');
  }
  if (collected.length > MAX_BULK_ROWS) {
    throw new Error(
      `Pasted ${collected.length.toLocaleString()} rows. The limit is ${MAX_BULK_ROWS.toLocaleString()} rows per batch.`,
    );
  }

  return collected.map((row, index) => ({
    id: safeUuid(),
    sourceRow: index + 1,
    ...row,
  }));
}

type NetworkFilter = 'all' | NetworkName | 'Unknown';
type StatusFilter = 'all' | BulkRowStatus;
type ResultFilter = 'all' | 'success' | 'failed' | 'skipped';
type Phase = 'preview' | 'running' | 'done';

interface ServerBatchRow {
  rowId: string;
  position: number;
  sourceRow: number;
  recipient: string;
  network: string | null;
  planId: string | null;
  productName: string | null;
  bundle: string | null;
  amountKobo: number;
  status: string;
  message: string | null;
  transactionId: string | null;
  transactionStatus: string | null;
}

interface ServerBatch {
  id: string;
  serviceType: 'data' | 'airtime';
  status: string;
  total: number;
  done: number;
  counts: { success: number; failed: number; skipped: number; pending: number };
  rows: ServerBatchRow[];
}

interface PastBatchItem {
  transactionId: string;
  rowId: string;
  recipient: string;
  network: string | null;
  serviceType: string;
  planId: string | null;
  productName: string | null;
  amountKobo: number;
  status: string;
  createdAt: string;
}

interface PastBatchResponse {
  batchId: string;
  serviceType: 'data' | 'airtime';
  items: PastBatchItem[];
}

function bundleLabelFromName(name: string | null | undefined): string {
  if (!name) return '';
  const match = /(\d+(?:\.\d+)?)\s*(GB|MB)\b/i.exec(name);
  if (!match) return '';
  const amount = String(match[1]).replace(/\.0+$/, '');
  return `${amount}${(match[2] ?? '').toUpperCase()}`;
}

function serverRowToResult(row: ServerBatchRow): BulkRowResult {
  if (row.status === 'queued') {
    return { outcome: 'pending', message: row.message ?? 'Waiting…' };
  }
  if (row.status === 'processing') {
    return { outcome: 'processing', message: row.message ?? 'Purchasing…' };
  }
  if (row.status === 'success') {
    const result: BulkRowResult = {
      outcome: 'success',
      message: row.message ?? 'Order submitted',
    };
    if (row.transactionId) result.transactionId = row.transactionId;
    if (row.transactionStatus) result.status = row.transactionStatus;
    return result;
  }
  if (row.status === 'skipped') {
    return { outcome: 'skipped', message: row.message ?? 'Skipped' };
  }
  return { outcome: 'failed', message: row.message ?? 'Purchase failed' };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-sm)] bg-[var(--color-surface-2)] p-3">
      <p className="text-[11px] font-medium uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)]">
        {label}
      </p>
      <p className="mt-1 break-words text-base font-bold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: BulkRowStatus }) {
  if (status === 'ok') {
    return (
      <Badge variant="success">
        <CheckCircle2 size={12} aria-hidden="true" /> OK
      </Badge>
    );
  }
  if (status === 'warning') {
    return (
      <Badge variant="warning">
        <AlertTriangle size={12} aria-hidden="true" /> Warning
      </Badge>
    );
  }
  return (
    <Badge variant="danger">
      <XCircle size={12} aria-hidden="true" /> Error
    </Badge>
  );
}

function OutcomeBadge({ outcome }: { outcome: BulkResultOutcome }) {
  switch (outcome) {
    case 'success':
      return (
        <Badge variant="success">
          <CheckCircle2 size={12} aria-hidden="true" /> Success
        </Badge>
      );
    case 'failed':
      return (
        <Badge variant="danger">
          <XCircle size={12} aria-hidden="true" /> Failed
        </Badge>
      );
    case 'processing':
      return <Badge variant="info">Processing</Badge>;
    case 'skipped':
      return <Badge variant="muted">Skipped</Badge>;
    default:
      return <Badge variant="muted">Pending</Badge>;
  }
}

interface RowEditorProps {
  service: BulkService;
  row: BulkRow;
  onSave: (fields: { phone: string; bundle: string; amount: string; network: string }) => void;
  onCancel: () => void;
}

function RowEditor({ service, row, onSave, onCancel }: RowEditorProps) {
  const isAirtime = service === 'airtime';
  const [phone, setPhone] = React.useState(row.rawPhone);
  const [value, setValue] = React.useState(isAirtime ? row.rawAmount : row.rawBundle);
  const [network, setNetwork] = React.useState(row.rawNetwork);

  return (
    <form
      className="flex flex-col gap-3 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          phone,
          bundle: isAirtime ? '' : value,
          amount: isAirtime ? value : '',
          network,
        });
      }}
    >
      <p className="text-xs font-medium text-[var(--color-muted)]">Fix row {row.sourceRow}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          label="Phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="08031234567"
        />
        <Input
          label={isAirtime ? 'Amount (₦)' : 'Bundle'}
          inputMode={isAirtime ? 'decimal' : undefined}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={isAirtime ? 'e.g. 100' : 'e.g. 1GB'}
          helperText={isAirtime ? 'Blank uses the default amount.' : 'Blank uses the network default.'}
        />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`edit-network-${row.id}`}
            className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]"
          >
            Network
          </label>
          <select
            id={`edit-network-${row.id}`}
            className={selectClass}
            value={network}
            onChange={(event) => setNetwork(event.target.value)}
          >
            <option value="">Auto-detect</option>
            {NETWORKS.map((net) => (
              <option key={net} value={net}>
                {net}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Save row
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface PreviewRowProps {
  service: BulkService;
  row: BulkRow;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (fields: { phone: string; bundle: string; amount: string; network: string }) => void;
  onRemove: () => void;
}

function PreviewRow({ service, row, editing, onEdit, onCancelEdit, onSave, onRemove }: PreviewRowProps) {
  const isAirtime = service === 'airtime';

  if (editing) {
    return (
      <li className="bg-[var(--color-surface-2)]">
        <RowEditor service={service} row={row} onSave={onSave} onCancel={onCancelEdit} />
      </li>
    );
  }

  const priceText = row.unitPriceKobo !== undefined ? formatNaira(row.unitPriceKobo) : '—';

  return (
    <li className="bg-[var(--color-surface)]">
      {/* Mobile card */}
      <div className="flex flex-col gap-2 p-3 md:hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="break-all text-sm font-semibold text-[var(--color-text)]">
              {row.phone || row.rawPhone || '—'}
            </p>
            <p className="text-xs text-[var(--color-muted)]">Row {row.sourceRow}</p>
          </div>
          <StatusBadge status={row.status} />
        </div>
        <p className="break-words text-xs text-[var(--color-text-sub)]">
          {row.network ?? 'Unknown network'} ·{' '}
          {isAirtime ? priceText : `${row.bundle || '—'} · ${priceText}`}
        </p>
        {row.reason !== 'ok' && (
          <p className="break-words text-xs font-medium text-[var(--color-text)]">{row.reason}</p>
        )}
        {row.note && (
          <p className="break-words text-xs text-[var(--color-muted)]">{row.note}</p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" /> Edit
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 size={14} aria-hidden="true" /> Remove
          </Button>
        </div>
      </div>

      {/* Desktop table row */}
      <div
        className={cn(
          'hidden md:grid md:items-start md:gap-2 md:px-3 md:py-2.5',
          isAirtime
            ? 'md:grid-cols-[minmax(0,1.15fr)_84px_108px_minmax(0,1.6fr)_148px]'
            : 'md:grid-cols-[minmax(0,1.15fr)_84px_92px_100px_minmax(0,1.5fr)_148px]',
        )}
      >
        <div className="min-w-0">
          <p className="break-all text-sm font-semibold text-[var(--color-text)]">
            {row.phone || row.rawPhone || '—'}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">Row {row.sourceRow}</p>
        </div>
        <div className="text-sm text-[var(--color-text-sub)]">{row.network ?? 'Unknown'}</div>
        {isAirtime ? (
          <div className="text-sm text-[var(--color-text-sub)]">{priceText}</div>
        ) : (
          <>
            <div className="text-sm text-[var(--color-text-sub)]">{row.bundle || '—'}</div>
            <div className="text-sm text-[var(--color-text-sub)]">{priceText}</div>
          </>
        )}
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusBadge status={row.status} />
          {row.reason !== 'ok' && (
            <span className="break-words text-xs text-[var(--color-text-sub)]">{row.reason}</span>
          )}
          {row.note && (
            <span className="break-words text-[11px] text-[var(--color-muted)]">{row.note}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2"
            onClick={onEdit}
            aria-label={`Edit row ${row.sourceRow}`}
          >
            <Pencil size={14} aria-hidden="true" /> Edit
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2"
            onClick={onRemove}
            aria-label={`Remove row ${row.sourceRow}`}
          >
            <Trash2 size={14} aria-hidden="true" /> Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

function ResultRow({ service, row, result }: { service: BulkService; row: BulkRow; result: BulkRowResult }) {
  const isAirtime = service === 'airtime';
  const priceText = row.unitPriceKobo !== undefined ? formatNaira(row.unitPriceKobo) : '—';
  const refText = result.transactionId
    ? `${result.transactionId}${result.status ? ` · ${result.status}` : ''}`
    : '';

  return (
    <li className="bg-[var(--color-surface)]">
      {/* Mobile card */}
      <div className="flex flex-col gap-1.5 p-3 md:hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="break-all text-sm font-semibold text-[var(--color-text)]">
              {row.phone || row.rawPhone || '—'}
            </p>
            <p className="text-xs text-[var(--color-muted)]">Row {row.sourceRow}</p>
          </div>
          <OutcomeBadge outcome={result.outcome} />
        </div>
        <p className="break-words text-xs text-[var(--color-text-sub)]">
          {row.network ?? 'Unknown network'} ·{' '}
          {isAirtime ? priceText : `${row.bundle || '—'} · ${priceText}`}
        </p>
        {result.message && (
          <p className="break-words text-xs text-[var(--color-text-sub)]">{result.message}</p>
        )}
        {refText && (
          <p className="break-all text-[11px] text-[var(--color-muted)]">Ref: {refText}</p>
        )}
      </div>

      {/* Desktop table row */}
      <div
        className={cn(
          'hidden md:grid md:items-start md:gap-2 md:px-3 md:py-2.5',
          isAirtime
            ? 'md:grid-cols-[minmax(0,1.15fr)_84px_108px_100px_minmax(0,1.7fr)]'
            : 'md:grid-cols-[minmax(0,1.15fr)_84px_92px_100px_100px_minmax(0,1.7fr)]',
        )}
      >
        <div className="min-w-0">
          <p className="break-all text-sm font-semibold text-[var(--color-text)]">
            {row.phone || row.rawPhone || '—'}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">Row {row.sourceRow}</p>
        </div>
        <div className="text-sm text-[var(--color-text-sub)]">{row.network ?? 'Unknown'}</div>
        {isAirtime ? (
          <div className="text-sm text-[var(--color-text-sub)]">{priceText}</div>
        ) : (
          <>
            <div className="text-sm text-[var(--color-text-sub)]">{row.bundle || '—'}</div>
            <div className="text-sm text-[var(--color-text-sub)]">{priceText}</div>
          </>
        )}
        <div>
          <OutcomeBadge outcome={result.outcome} />
        </div>
        <div className="min-w-0">
          {result.message && (
            <p className="break-words text-xs text-[var(--color-text-sub)]">{result.message}</p>
          )}
          {refText && (
            <p className="break-all text-[11px] text-[var(--color-muted)]">Ref: {refText}</p>
          )}
        </div>
      </div>
    </li>
  );
}

export function BulkPurchasePanel({ service }: { service: BulkService }) {
  const isAirtime = service === 'airtime';
  const queryClient = useQueryClient();
  const plansQuery = useAllDataPlans(!isAirtime);
  const walletQuery = useWallet();
  const pendingQuery = usePendingDataTransactions(service);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [rawRows, setRawRows] = React.useState<RawBulkRow[]>([]);
  const [fileName, setFileName] = React.useState('');
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [fileBusy, setFileBusy] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const [templateBusy, setTemplateBusy] = React.useState(false);
  const [reportBusy, setReportBusy] = React.useState(false);
  const [resultsBusy, setResultsBusy] = React.useState(false);
  const [contactsBusy, setContactsBusy] = React.useState(false);
  const [pasteOpen, setPasteOpen] = React.useState(false);
  const [pasteText, setPasteText] = React.useState('');

  const [defaults, setDefaults] = React.useState<Partial<Record<NetworkName, string>>>({});
  const [defaultAirtimeInput, setDefaultAirtimeInput] = React.useState('100');
  const [networkFilter, setNetworkFilter] = React.useState<NetworkFilter>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [page, setPage] = React.useState(1);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [pinOpen, setPinOpen] = React.useState(false);

  const [phase, setPhase] = React.useState<Phase>('preview');
  const [batchRows, setBatchRows] = React.useState<BulkRow[]>([]);
  const [results, setResults] = React.useState<Record<string, BulkRowResult>>({});
  const [isDryRun, setIsDryRun] = React.useState(false);
  const [batchId, setBatchId] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [resultFilter, setResultFilter] = React.useState<ResultFilter>('all');
  const [resultPage, setResultPage] = React.useState(1);
  const [replayBatchId, setReplayBatchId] = React.useState<string | null>(null);
  const [repeatLoading, setRepeatLoading] = React.useState(false);
  const [repeatError, setRepeatError] = React.useState<string | null>(null);
  const [pinTarget, setPinTarget] = React.useState<'buy' | 'retry'>('buy');
  const storageKey = `zenvtu_bulk_batch_${service}`;
  const replayMode = Boolean(replayBatchId);

  const plansByNetwork = React.useMemo(
    () => buildPlansByNetwork(plansQuery.data ?? []),
    [plansQuery.data],
  );

  // Load a past batch from ?repeat=<batchId> using its original row ids and keys.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (service === 'data' && !plansQuery.data) return;
    const params = new URLSearchParams(window.location.search);
    const repeat = params.get('repeat');
    if (!repeat) return;
    let cancelled = false;
    setRepeatLoading(true);
    setRepeatError(null);
    void (async () => {
      const res = await apiClient.get<PastBatchResponse>(
        `/transactions/batches/${encodeURIComponent(repeat)}`,
      );
      if (cancelled) return;
      if (res.error || !res.data) {
        setRepeatError(res.error?.message ?? 'Could not load that past batch.');
        setRepeatLoading(false);
        return;
      }
      const data = res.data;
      if (data.serviceType && data.serviceType !== service) {
        setRepeatError(`This batch is for ${data.serviceType}, not ${service}.`);
        setRepeatLoading(false);
        return;
      }
      const parsedRows: RawBulkRow[] = data.items.map((item, index) => {
        const network = item.network ?? '';
        const networkKey = NETWORKS.find((net) => net.toLowerCase() === network.toLowerCase());
        const planLabel =
          (networkKey ? plansByNetwork[networkKey] ?? [] : []).find(
            (option) => option.planId === item.planId,
          )?.label ?? '';
        return {
          id: item.rowId,
          sourceRow: index + 1,
          phone: item.recipient,
          bundle: service === 'data' ? bundleLabelFromName(item.productName) || planLabel : '',
          amount: service === 'airtime' ? String(Math.round(item.amountKobo) / 100) : '',
          network,
        };
      });
      setRawRows(parsedRows);
      setFileName(`Past batch ${data.batchId}`);
      setNetworkFilter('all');
      setStatusFilter('all');
      setPage(1);
      setEditingId(null);
      setPhase('preview');
      setBatchRows([]);
      setResults({});
      setBatchId(null);
      setIsDryRun(false);
      setProgress({ done: 0, total: 0 });
      setResultFilter('all');
      setResultPage(1);
      setPinOpen(false);
      setReplayBatchId(data.batchId);
      window.localStorage.removeItem(storageKey);
      params.delete('repeat');
      params.delete('mode');
      const query = params.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${query ? `?${query}` : ''}`,
      );
      setRepeatLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [service, storageKey, plansByNetwork, plansQuery.data]);

  // Resume a server batch after the page is closed or refreshed.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).has('repeat')) return;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { batchId?: string; service?: string; rows?: BulkRow[] };
      if (
        !saved.batchId ||
        saved.service !== service ||
        !Array.isArray(saved.rows) ||
        saved.rows.length === 0
      ) {
        window.localStorage.removeItem(storageKey);
        return;
      }
      const initial: Record<string, BulkRowResult> = {};
      for (const row of saved.rows) {
        initial[row.id] =
          row.status === 'ok'
            ? { outcome: 'pending', message: 'Resuming…' }
            : { outcome: 'skipped', message: `Skipped: ${row.reason}` };
      }
      setBatchRows(saved.rows);
      setBatchId(saved.batchId);
      setIsDryRun(false);
      setResults(initial);
      setProgress({ done: 0, total: saved.rows.filter((row) => row.status === 'ok').length });
      setResultFilter('all');
      setResultPage(1);
      setEditingId(null);
      setPhase('running');
    } catch {
      window.localStorage.removeItem(storageKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll server-side batch progress until every row is done.
  React.useEffect(() => {
    if (phase !== 'running' || isDryRun || !batchId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      const res = await apiClient.get<ServerBatch>(
        `/bulk-batches/${encodeURIComponent(batchId)}`,
      );
      if (stopped) return;
      if (res.error || !res.data) {
        const message = res.error?.message ?? 'Could not load batch progress';
        setFileError(message);
        setResults((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(next)) {
            const current = next[key];
            if (current?.outcome === 'pending' || current?.outcome === 'processing') {
              next[key] = { outcome: 'failed', message: `Batch status unavailable: ${message}` };
            }
          }
          return next;
        });
        setPhase('done');
        if (typeof window !== 'undefined') window.localStorage.removeItem(storageKey);
        return;
      }

      const batch = res.data;
      setResults((prev) => {
        const next = { ...prev };
        for (const row of batch.rows) next[row.rowId] = serverRowToResult(row);
        return next;
      });
      setProgress({ done: batch.done, total: batch.total });

      if (batch.status === 'COMPLETED') {
        setPhase('done');
        if (typeof window !== 'undefined') window.localStorage.removeItem(storageKey);
        void queryClient.invalidateQueries({ queryKey: ['wallet'] });
        void queryClient.invalidateQueries({ queryKey: ['transactions'] });
        void queryClient.invalidateQueries({ queryKey: ['transactions', 'pending', service] });
        return;
      }
      timer = setTimeout(() => void poll(), 1500);
    };

    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [phase, isDryRun, batchId, queryClient, service, storageKey]);

  React.useEffect(() => {
    if (!plansQuery.data) return;
    const wanted = initialDefaultBundles(plansByNetwork);
    setDefaults((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const net of NETWORKS) {
        const options = plansByNetwork[net] ?? [];
        const preferred = wanted[net];
        if (!preferred || !options.length) continue;
        if (!next[net] || !options.some((option) => option.label === next[net])) {
          if (next[net] !== preferred) {
            next[net] = preferred;
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [plansQuery.data, plansByNetwork]);

  const pendingOrders = React.useMemo(
    () =>
      (pendingQuery.data ?? []).map((order) => ({
        recipient: order.recipient,
        planId: order.planId,
        productName: order.productName,
        amountKobo: order.amountKobo,
      })),
    [pendingQuery.data],
  );

  const defaultAirtimeKobo = React.useMemo(() => {
    const naira = parseNairaAmount(defaultAirtimeInput);
    return naira === null ? null : Math.round(naira * 100);
  }, [defaultAirtimeInput]);

  const rows = React.useMemo(
    () =>
      validateBulkRows(rawRows, plansByNetwork, defaults, replayMode ? [] : pendingOrders, {
        service,
        defaultAirtimeKobo,
      }),
    [rawRows, plansByNetwork, defaults, pendingOrders, replayMode, service, defaultAirtimeKobo],
  );

  const summary = React.useMemo(() => summarizeBulkRows(rows), [rows]);
  const plansReady = isAirtime
    ? true
    : Boolean(plansQuery.data) && !plansQuery.isLoading && !plansQuery.isError;
  const balanceKobo = walletQuery.data?.balanceKobo;
  const walletKnown = typeof balanceKobo === 'number';
  const shortfallKobo = walletKnown ? Math.max(0, summary.totalKobo - balanceKobo) : 0;
  const problemCount = summary.statusCounts.warning + summary.statusCounts.error;
  const pendingBlocked = pendingQuery.isLoading || pendingQuery.isError;

  const canBuy =
    phase === 'preview' &&
    summary.validCount > 0 &&
    plansReady &&
    !fileBusy &&
    (replayMode ||
      (walletKnown &&
        !walletQuery.isError &&
        shortfallKobo === 0 &&
        !pendingBlocked));

  const canDryRun =
    phase === 'preview' && !replayMode && summary.validCount > 0 && plansReady && !fileBusy;

  const filteredRows = React.useMemo(
    () =>
      rows.filter((row) => {
        if (networkFilter !== 'all' && (row.network ?? 'Unknown') !== networkFilter) {
          return false;
        }
        if (statusFilter !== 'all' && row.status !== statusFilter) return false;
        return true;
      }),
    [rows, networkFilter, statusFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pagedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);
  const rangeStart = filteredRows.length ? startIndex + 1 : 0;
  const rangeEnd = Math.min(startIndex + PAGE_SIZE, filteredRows.length);

  const resultEntries = React.useMemo(
    () =>
      batchRows.map((row) => {
        const fallback: BulkRowResult =
          row.status === 'ok'
            ? { outcome: 'pending', message: 'Waiting…' }
            : { outcome: 'skipped', message: `Skipped: ${row.reason}` };
        return { row, result: results[row.id] ?? fallback };
      }),
    [batchRows, results],
  );

  const successEntries = resultEntries.filter((entry) => entry.result.outcome === 'success');
  const failedCount = resultEntries.filter((entry) => entry.result.outcome === 'failed').length;
  const skippedCount = resultEntries.filter((entry) => entry.result.outcome === 'skipped').length;
  const successTotalKobo = successEntries.reduce(
    (sum, entry) => sum + (entry.row.unitPriceKobo ?? 0),
    0,
  );

  const filteredResultEntries = React.useMemo(
    () =>
      resultEntries.filter((entry) => {
        if (resultFilter === 'success') return entry.result.outcome === 'success';
        if (resultFilter === 'failed') return entry.result.outcome === 'failed';
        if (resultFilter === 'skipped') return entry.result.outcome === 'skipped';
        return true;
      }),
    [resultEntries, resultFilter],
  );

  const resultTotalPages = Math.max(1, Math.ceil(filteredResultEntries.length / PAGE_SIZE));
  const safeResultPage = Math.min(resultPage, resultTotalPages);
  const resultStartIndex = (safeResultPage - 1) * PAGE_SIZE;
  const pagedResultEntries = filteredResultEntries.slice(
    resultStartIndex,
    resultStartIndex + PAGE_SIZE,
  );
  const resultRangeStart = filteredResultEntries.length ? resultStartIndex + 1 : 0;
  const resultRangeEnd = Math.min(
    resultStartIndex + PAGE_SIZE,
    filteredResultEntries.length,
  );

  async function handleTemplate() {
    setTemplateBusy(true);
    setFileError(null);
    try {
      await downloadBulkTemplate(service);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not create the template file.');
    } finally {
      setTemplateBusy(false);
    }
  }

  function applyRows(parsed: RawBulkRow[], label: string) {
    setRawRows(parsed);
    setFileName(label);
    setNetworkFilter('all');
    setStatusFilter('all');
    setPage(1);
    setEditingId(null);
    setPhase('preview');
    setBatchRows([]);
    setResults({});
    setBatchId(null);
    setIsDryRun(false);
    setProgress({ done: 0, total: 0 });
    setResultFilter('all');
    setResultPage(1);
    setPinOpen(false);
    setReplayBatchId(null);
    setRepeatError(null);
    if (typeof window !== 'undefined') window.localStorage.removeItem(storageKey);
  }

  async function handleFile(file: File | null | undefined) {
    if (!file) return;
    setFileError(null);
    setFileBusy(true);
    try {
      const parsed = await parseBulkFile(file, service);
      applyRows(parsed, file.name);
    } catch (error) {
      setRawRows([]);
      setFileName(file.name);
      setFileError(error instanceof Error ? error.message : 'Could not read this file.');
    } finally {
      setFileBusy(false);
    }
  }

  async function handleContacts() {
    setFileError(null);
    const manager =
      typeof navigator !== 'undefined'
        ? (navigator as NavigatorWithContacts).contacts
        : undefined;
    if (!manager || typeof manager.select !== 'function') {
      setFileError(
        'This browser cannot open contacts directly. Paste numbers below or upload a file instead.',
      );
      setPasteOpen(true);
      return;
    }

    setContactsBusy(true);
    try {
      const selected = await manager.select(['tel'], { multiple: true });
      const numbers: string[] = [];
      for (const contact of selected) {
        for (const tel of contact.tel ?? []) {
          const value = String(tel ?? '').trim();
          if (value) numbers.push(value);
        }
      }
      if (!numbers.length) return;
      if (numbers.length > MAX_BULK_ROWS) {
        setFileError(
          `Selected ${numbers.length.toLocaleString()} numbers. The limit is ${MAX_BULK_ROWS.toLocaleString()} rows per batch.`,
        );
        return;
      }
      const parsed: RawBulkRow[] = numbers.map((phone, index) => ({
        id: safeUuid(),
        sourceRow: index + 1,
        phone,
        bundle: '',
        amount: '',
        network: '',
      }));
      applyRows(parsed, 'Contacts');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setFileError('Could not read contacts. Paste numbers below or upload a file instead.');
      setPasteOpen(true);
    } finally {
      setContactsBusy(false);
    }
  }

  function handlePaste() {
    setFileError(null);
    try {
      const parsed = parsePastedRows(pasteText, service);
      applyRows(parsed, 'Pasted numbers');
      setPasteOpen(false);
      setPasteText('');
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not read the pasted numbers.');
    }
  }

  function handleSaveRow(
    id: string,
    fields: { phone: string; bundle: string; amount: string; network: string },
  ) {
    setRawRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              phone: fields.phone,
              bundle: fields.bundle,
              amount: fields.amount,
              network: fields.network,
            }
          : row,
      ),
    );
    setEditingId(null);
  }

  function handleRemoveRow(id: string) {
    setRawRows((prev) => prev.filter((row) => row.id !== id));
    if (editingId === id) setEditingId(null);
  }

  async function handleErrorReport() {
    if (!problemCount) return;
    setReportBusy(true);
    setFileError(null);
    try {
      await downloadErrorReport(rows, service);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not create the error report.');
    } finally {
      setReportBusy(false);
    }
  }

  async function handleResultsDownload() {
    setResultsBusy(true);
    setFileError(null);
    try {
      await downloadResultsFile(batchRows, results, batchId, isDryRun, service);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not create the results file.');
    } finally {
      setResultsBusy(false);
    }
  }

  function startNewBatch() {
    setRawRows([]);
    setFileName('');
    setFileError(null);
    setEditingId(null);
    setPhase('preview');
    setBatchRows([]);
    setResults({});
    setBatchId(null);
    setIsDryRun(false);
    setProgress({ done: 0, total: 0 });
    setNetworkFilter('all');
    setStatusFilter('all');
    setPage(1);
    setResultFilter('all');
    setResultPage(1);
    setReplayBatchId(null);
    setRepeatError(null);
    if (typeof window !== 'undefined') window.localStorage.removeItem(storageKey);
    if (fileInputRef.current) fileInputRef.current.value = '';
    void pendingQuery.refetch();
  }

  async function runBatch(pin: string | undefined, dryRun: boolean) {
    const snapshot = rows.map((row) => ({ ...row }));
    const validRows = snapshot.filter((row) => row.status === 'ok');
    if (!validRows.length) return;

    const runBatchId = replayBatchId ?? safeUuid().replace(/-/g, '').slice(0, 16);
    const initial: Record<string, BulkRowResult> = {};
    for (const row of snapshot) {
      initial[row.id] =
        row.status === 'ok'
          ? { outcome: 'pending', message: 'Waiting…' }
          : { outcome: 'skipped', message: `Skipped: ${row.reason}` };
    }

    setBatchRows(snapshot);
    setResults(initial);
    setBatchId(runBatchId);
    setIsDryRun(dryRun);
    setPhase('running');
    setProgress({ done: 0, total: validRows.length });
    setResultFilter('all');
    setResultPage(1);
    setEditingId(null);
    setFileError(null);

    // Dry run stays in the browser so no real batch or order is created.
    if (dryRun) {
      for (let index = 0; index < validRows.length; index += 1) {
        const row = validRows[index];
        if (!row) continue;
        setResults((prev) => ({
          ...prev,
          [row.id]: { outcome: 'processing', message: 'Purchasing…' },
        }));
        await new Promise((resolve) => setTimeout(resolve, 180));
        const outcome: BulkRowResult = {
          outcome: 'success',
          message: 'Dry run — no wallet debit',
          transactionId: `dry-run-${row.id.slice(0, 8)}`,
          status: 'DRY_RUN',
        };
        setResults((prev) => ({ ...prev, [row.id]: outcome }));
        setProgress({ done: index + 1, total: validRows.length });
      }
      setPhase('done');
      return;
    }

    if (!pin) {
      setPhase('preview');
      return;
    }

    // Save enough state to resume after the page is closed or refreshed.
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ batchId: runBatchId, service, rows: snapshot }),
      );
    } catch {
      // Storage may be full or blocked; the batch still runs on the server.
    }

    try {
      const res = await apiClient.post<ServerBatch>(
        '/bulk-batches',
        {
          batchId: runBatchId,
          serviceType: service,
          pin,
          ...(replayMode ? { repeat: true } : {}),
          rows: validRows.map((row) => ({
            rowId: row.id,
            sourceRow: row.sourceRow,
            recipient: row.phone,
            ...(row.network ? { network: row.network } : {}),
            ...(isAirtime ? {} : { planId: row.planId, bundle: row.bundle }),
            amountKobo: row.unitPriceKobo ?? 0,
          })),
        },
        { idempotencyKey: `bulk-batch-${runBatchId}` },
      );
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Could not start the batch.');
      }
      const batch = res.data;
      setReplayBatchId(null);
      setResults((prev) => {
        const next = { ...prev };
        for (const row of batch.rows) next[row.rowId] = serverRowToResult(row);
        return next;
      });
      setProgress({ done: batch.done, total: batch.total });
      if (batch.status === 'COMPLETED') {
        setPhase('done');
        window.localStorage.removeItem(storageKey);
        void queryClient.invalidateQueries({ queryKey: ['wallet'] });
        void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not start the batch.';
      const validIds = new Set(validRows.map((row) => row.id));
      setResults((prev) => {
        const next = { ...prev };
        for (const id of validIds) next[id] = { outcome: 'failed', message };
        return next;
      });
      setProgress({ done: validRows.length, total: validRows.length });
      setPhase('done');
      window.localStorage.removeItem(storageKey);
    }
  }

  async function retryFailedRows(pin: string) {
    if (!batchId || !pin) return;
    const failedIds = batchRows
      .filter((row) => results[row.id]?.outcome === 'failed')
      .map((row) => row.id);
    if (!failedIds.length) return;

    setFileError(null);
    setResults((prev) => {
      const next = { ...prev };
      for (const id of failedIds) next[id] = { outcome: 'pending', message: 'Retrying…' };
      return next;
    });

    const res = await apiClient.post<ServerBatch>(
      `/bulk-batches/${encodeURIComponent(batchId)}/retry`,
      { pin },
      { idempotencyKey: `bulk-retry-${batchId}-${failedIds.length}` },
    );
    if (res.error || !res.data) {
      const message = res.error?.message ?? 'Could not retry failed rows.';
      setFileError(message);
      setResults((prev) => {
        const next = { ...prev };
        for (const id of failedIds) next[id] = { outcome: 'failed', message };
        return next;
      });
      return;
    }
    const batch = res.data;
    setResults((prev) => {
      const next = { ...prev };
      for (const row of batch.rows) next[row.rowId] = serverRowToResult(row);
      return next;
    });
    setProgress({ done: batch.done, total: batch.total });
    if (batch.status === 'COMPLETED') {
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      return;
    }
    setPhase('running');
  }

  function handlePinConfirm(pin: string) {
    setPinOpen(false);
    if (pinTarget === 'retry') {
      void retryFailedRows(pin);
      return;
    }
    void runBatch(pin, false);
  }

  const progressPercent =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  const pinSummary =
    pinTarget === 'retry'
      ? `${failedCount} failed row${failedCount === 1 ? '' : 's'} will be retried with the same request keys. No row is charged twice.`
      : replayMode
        ? `${summary.validCount} row${summary.validCount === 1 ? '' : 's'} — ${formatNaira(summary.totalKobo)}. This repeats past batch ${replayBatchId} with its original request keys, so nothing is charged twice.`
        : walletKnown
          ? `${summary.validCount} number${summary.validCount === 1 ? '' : 's'} — ${formatNaira(summary.totalKobo)}. Wallet balance: ${formatNaira(balanceKobo ?? 0)}.`
          : `${summary.validCount} number${summary.validCount === 1 ? '' : 's'} — ${formatNaira(summary.totalKobo)}.`;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {(repeatLoading || repeatError) && (
        <div
          role={repeatError ? 'alert' : 'status'}
          className={cn(
            'rounded-[var(--radius-sm)] border px-3 py-2 text-sm',
            repeatError
              ? 'border-[var(--color-danger)] text-[var(--color-danger)]'
              : 'border-[var(--color-border)] text-[var(--color-text-sub)]',
          )}
        >
          {repeatError ?? 'Loading past batch…'}
        </div>
      )}
      {replayMode && phase === 'preview' && (
        <div className="flex flex-col gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
          <p className="text-sm font-medium text-[var(--color-text)]">
            Repeating past batch {replayBatchId}
          </p>
          <p className="text-xs text-[var(--color-text-sub)]">
            Rows keep their original request keys. Orders already submitted are not charged again;
            rows that failed can be sent once more. Check each row, then enter your PIN.
          </p>
        </div>
      )}

      {/* Upload */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-display text-base font-semibold text-[var(--color-text)]">
                Upload a number file
              </h2>
              <p className="text-sm text-[var(--color-text-sub)]">
                {isAirtime ? (
                  <>
                    Columns: <code className="font-semibold">phone</code> (required),{' '}
                    <code className="font-semibold">amount</code> (optional if you set a default,
                    e.g. 100), <code className="font-semibold">network</code> (optional).{' '}
                  </>
                ) : (
                  <>
                    Columns: <code className="font-semibold">phone</code> (required),{' '}
                    <code className="font-semibold">bundle</code> (optional, e.g. 1GB),{' '}
                    <code className="font-semibold">network</code> (optional).{' '}
                  </>
                )}
                Accepts .xlsx and .csv. Up to {MAX_BULK_ROWS.toLocaleString()} rows per file. Mixed
                networks are fine — each number&apos;s prefix finds its network.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0"
              onClick={() => void handleTemplate()}
              loading={templateBusy}
            >
              <Download size={16} aria-hidden="true" /> Download template
            </Button>
          </div>

          {phase === 'preview' && (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                setDragActive(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragActive(false);
                const file = event.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed p-4 text-center transition-colors duration-[var(--duration-fast)]',
                dragActive
                  ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-2)]',
              )}
            >
              <FileSpreadsheet
                className="h-7 w-7 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--color-text)]">
                Drop your .xlsx or .csv file here
              </p>
              <p className="text-xs text-[var(--color-muted)]">
                or choose a file from your device
              </p>
              <input
                ref={fileInputRef}
                id="bulk-data-file"
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                className="sr-only"
                aria-label={`Choose bulk ${service} file`}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handleFile(file);
                }}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                loading={fileBusy}
              >
                <UploadCloud size={16} aria-hidden="true" /> Choose file
              </Button>
            </div>
          )}

          {phase === 'preview' && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={() => void handleContacts()}
                  loading={contactsBusy}
                >
                  <Users size={16} aria-hidden="true" /> Select from contacts
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  className="w-full"
                  onClick={() => setPasteOpen((open) => !open)}
                  aria-expanded={pasteOpen}
                >
                  {pasteOpen ? 'Hide paste box' : 'Paste numbers'}
                </Button>
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                On a phone, pick many numbers from contacts at once, or paste a list. Blank{' '}
                {isAirtime ? 'amounts' : 'bundles'} use the default below.
              </p>

              {pasteOpen && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
                  <label
                    htmlFor="bulk-paste"
                    className="text-sm font-medium text-[var(--color-text)]"
                  >
                    Paste phone numbers
                  </label>
                  <p className="text-xs text-[var(--color-muted)]">
                    One number per line, or comma-separated. Optional second column:{' '}
                    {isAirtime ? 'amount' : 'bundle'}, then network. Up to{' '}
                    {MAX_BULK_ROWS.toLocaleString()} rows.
                  </p>
                  <textarea
                    id="bulk-paste"
                    rows={4}
                    value={pasteText}
                    onChange={(event) => setPasteText(event.target.value)}
                    placeholder={
                      isAirtime
                        ? '08031234567, 100\n08021234567, 200'
                        : '08031234567, 1GB\n08021234567, 2GB'
                    }
                    className="w-full min-w-0 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[var(--font-size-sm)] text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] focus-visible:outline-offset-2"
                  />
                  <div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handlePaste}
                      disabled={!pasteText.trim()}
                    >
                      Add numbers
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {fileError && (
            <p
              role="alert"
              className="break-words rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] p-3 text-sm text-[var(--color-danger)]"
            >
              {fileError}
            </p>
          )}

          {fileName && rawRows.length > 0 && phase === 'preview' && (
            <p className="break-all text-xs text-[var(--color-muted)]">
              {fileName} · {rawRows.length.toLocaleString()} row
              {rawRows.length === 1 ? '' : 's'} read
            </p>
          )}
        </CardContent>
      </Card>

      {!isAirtime && plansQuery.isLoading && (
        <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
          <Spinner size="sm" className="text-[var(--color-primary)]" />
          Loading live bundle prices…
        </div>
      )}

      {!isAirtime && plansQuery.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] p-3 text-sm text-[var(--color-danger)]"
        >
          <span>Could not load live bundle prices. Check your connection and try again.</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => void plansQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {phase === 'preview' && rawRows.length > 0 && (
        <>
          {/* Totals and wallet */}
          <Card variant="elevated">
            <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Total for valid rows" value={formatNaira(summary.totalKobo)} />
                <Stat
                  label="Valid rows"
                  value={`${summary.validCount} of ${summary.totalRows}`}
                />
                <Stat
                  label="Wallet balance"
                  value={
                    walletKnown
                      ? formatNaira(balanceKobo ?? 0)
                      : walletQuery.isError
                        ? 'Unavailable'
                        : 'Loading…'
                  }
                />
                <Stat label="Skipped rows" value={String(summary.invalidCount)} />
              </div>

              {walletKnown && shortfallKobo > 0 && (
                <p
                  role="alert"
                  className="break-words rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] p-3 text-sm text-[var(--color-danger)]"
                >
                  Wallet is short by {formatNaira(shortfallKobo)} for the valid rows.{' '}
                  <Link href="/wallet" className="font-semibold underline">
                    Fund your wallet
                  </Link>
                </p>
              )}

              {walletQuery.isError && (
                <p role="alert" className="text-sm text-[var(--color-danger)]">
                  Could not load your wallet balance. Refresh the page to try again.
                </p>
              )}

              {pendingQuery.isLoading && rawRows.length > 0 && (
                <p className="text-xs text-[var(--color-muted)]">Checking pending orders…</p>
              )}

              {pendingQuery.isError && (
                <p role="alert" className="text-sm text-[var(--color-danger)]">
                  Could not check pending orders. Refresh the page before buying so a pending
                  order is not sent twice.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)]">
                    By network
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {([...NETWORKS, 'Unknown'] as const).map((net) => {
                      const stat = summary.networkStats[net];
                      return (
                        <span
                          key={net}
                          className="inline-flex items-center gap-1.5 rounded-[var(--radius-full)] bg-[var(--color-surface-2)] px-3 py-1 text-xs text-[var(--color-text-sub)]"
                        >
                          <span className="font-semibold text-[var(--color-text)]">{net}</span>
                          <span>{stat.total}</span>
                          <span className="text-[var(--color-muted)]">({stat.ok} OK)</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)]">
                    By status
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="success">
                      <CheckCircle2 size={12} aria-hidden="true" /> OK {summary.statusCounts.ok}
                    </Badge>
                    <Badge variant="warning">
                      <AlertTriangle size={12} aria-hidden="true" /> Warning{' '}
                      {summary.statusCounts.warning}
                    </Badge>
                    <Badge variant="danger">
                      <XCircle size={12} aria-hidden="true" /> Error {summary.statusCounts.error}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">
                    Only rows marked OK are bought. Warning and error rows are skipped.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Default bundle / amount */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-[var(--color-text)]">
                  {isAirtime ? 'Default amount for blank rows' : 'Default bundle for blank rows'}
                </h2>
                <p className="text-sm text-[var(--color-text-sub)]">
                  {isAirtime
                    ? 'Rows without an amount use this amount in naira. Each row can still set its own amount.'
                    : 'Rows without a bundle use this size for their network. Prices come from the live bundle table.'}
                </p>
              </div>
              {isAirtime ? (
                <div className="sm:max-w-xs">
                  <Input
                    label="Default amount (₦)"
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 100"
                    value={defaultAirtimeInput}
                    onChange={(event) => setDefaultAirtimeInput(event.target.value)}
                    helperText={`Min ${formatNaira(MIN_AIRTIME_KOBO)}, max ${formatNaira(MAX_AIRTIME_KOBO)} per row.`}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {NETWORKS.map((net) => {
                    const options = plansByNetwork[net] ?? [];
                    const selectId = `bulk-default-${net}`;
                    return (
                      <div key={net} className="flex min-w-0 flex-col gap-1.5">
                        <label
                          htmlFor={selectId}
                          className="text-xs font-medium text-[var(--color-text-sub)]"
                        >
                          {net}
                        </label>
                        <select
                          id={selectId}
                          className={selectClass}
                          value={defaults[net] ?? ''}
                          disabled={!options.length}
                          onChange={(event) => {
                            const value = event.target.value;
                            setDefaults((prev) => ({ ...prev, [net]: value }));
                          }}
                        >
                          {!options.length && <option value="">No bundles</option>}
                          {options.map((option) => (
                            <option key={option.label} value={option.label}>
                              {option.label} · {formatNaira(option.priceKobo)}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-base font-semibold text-[var(--color-text)]">
                    Preview
                  </h2>
                  <p className="text-sm text-[var(--color-text-sub)]">
                    Check every row before buying. Edit or remove a row to fix it.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={() => void handleErrorReport()}
                  loading={reportBusy}
                  disabled={problemCount === 0}
                >
                  <Download size={16} aria-hidden="true" /> Download error report
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <div className="flex min-w-0 flex-col gap-1 sm:w-44">
                  <label
                    htmlFor="bulk-network-filter"
                    className="text-xs font-medium text-[var(--color-text-sub)]"
                  >
                    Network
                  </label>
                  <select
                    id="bulk-network-filter"
                    className={selectClass}
                    value={networkFilter}
                    onChange={(event) => {
                      setNetworkFilter(event.target.value as NetworkFilter);
                      setPage(1);
                    }}
                  >
                    <option value="all">All networks</option>
                    {NETWORKS.map((net) => (
                      <option key={net} value={net}>
                        {net}
                      </option>
                    ))}
                    <option value="Unknown">Unknown</option>
                  </select>
                </div>
                <div className="flex min-w-0 flex-col gap-1 sm:w-44">
                  <label
                    htmlFor="bulk-status-filter"
                    className="text-xs font-medium text-[var(--color-text-sub)]"
                  >
                    Status
                  </label>
                  <select
                    id="bulk-status-filter"
                    className={selectClass}
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value as StatusFilter);
                      setPage(1);
                    }}
                  >
                    <option value="all">All statuses</option>
                    <option value="ok">OK</option>
                    <option value="warning">Warning</option>
                    <option value="error">Error</option>
                  </select>
                </div>
              </div>

              {filteredRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--color-muted)]">
                  No rows match this filter.
                </p>
              ) : (
                <div className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                  <div
                    className={cn(
                      'hidden bg-[var(--color-surface-2)] px-3 py-2 text-[11px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)] md:grid md:gap-2',
                      isAirtime
                        ? 'md:grid-cols-[minmax(0,1.15fr)_84px_108px_minmax(0,1.6fr)_148px]'
                        : 'md:grid-cols-[minmax(0,1.15fr)_84px_92px_100px_minmax(0,1.5fr)_148px]',
                    )}
                  >
                    {isAirtime ? (
                      <>
                        <span>Number</span>
                        <span>Network</span>
                        <span>Amount</span>
                        <span>Status</span>
                        <span className="text-right">Actions</span>
                      </>
                    ) : (
                      <>
                        <span>Number</span>
                        <span>Network</span>
                        <span>Bundle</span>
                        <span>Unit price</span>
                        <span>Status</span>
                        <span className="text-right">Actions</span>
                      </>
                    )}
                  </div>
                  <ul className="divide-y divide-[var(--color-border)]" role="list">
                    {pagedRows.map((row) => (
                      <PreviewRow
                        key={row.id}
                        service={service}
                        row={row}
                        editing={editingId === row.id}
                        onEdit={() => setEditingId(row.id)}
                        onCancelEdit={() => setEditingId(null)}
                        onSave={(fields) => handleSaveRow(row.id, fields)}
                        onRemove={() => handleRemoveRow(row.id)}
                      />
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--color-muted)]">
                  Showing {rangeStart}–{rangeEnd} of {filteredRows.length} rows
                  {filteredRows.length !== rows.length ? ` (filtered from ${rows.length})` : ''}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage(Math.max(1, safePage - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Buy */}
          <Card variant="elevated">
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-[var(--color-text)]">
                  {replayMode ? 'Repeat this batch' : 'Buy valid rows'}
                </h2>
                <p className="text-sm text-[var(--color-text-sub)]">
                  {replayMode
                    ? 'Rows marked OK are sent with the same request keys as before. Already submitted orders show as already submitted and are not charged again.'
                    : 'Only rows marked OK are bought, one by one at the price shown.'}{' '}
                  {summary.invalidCount > 0 &&
                    `${summary.invalidCount} other row${summary.invalidCount === 1 ? '' : 's'} will be skipped.`}
                </p>
                <p className="text-sm text-[var(--color-text)]">
                  Batch total:{' '}
                  <strong className="font-semibold">{formatNaira(summary.totalKobo)}</strong> for{' '}
                  {summary.validCount} valid row{summary.validCount === 1 ? '' : 's'}.
                </p>
                {walletKnown && shortfallKobo > 0 && (
                  <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
                    {replayMode
                      ? `Wallet is short by ${formatNaira(shortfallKobo)}. Only rows not submitted before can use wallet money.`
                      : `Wallet is short by ${formatNaira(shortfallKobo)}.`}
                  </p>
                )}
                {summary.validCount === 0 && (
                  <p className="text-sm text-[var(--color-muted)]">
                    No rows are ready to buy. Fix or remove rows marked warning or error.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  className="h-auto min-h-14 flex-1 whitespace-normal py-2 text-center leading-tight"
                  disabled={!canBuy}
                  onClick={() => {
                    setPinTarget('buy');
                    setPinOpen(true);
                  }}
                >
                  {replayMode ? 'Repeat' : 'Buy'} {summary.validCount} valid row
                  {summary.validCount === 1 ? '' : 's'} · {formatNaira(summary.totalKobo)}
                </Button>
                {!replayMode && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="h-auto min-h-14 shrink-0 whitespace-normal py-2 leading-tight"
                    disabled={!canDryRun}
                    onClick={() => void runBatch(undefined, true)}
                  >
                    Dry run
                  </Button>
                )}
              </div>
              {!replayMode && (
                <p className="text-xs text-[var(--color-muted)]">
                  Dry run tests the batch flow and makes no wallet debit.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Running / results */}
      {phase !== 'preview' && (
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-[var(--color-text)]">
                  {phase === 'running'
                    ? isDryRun
                      ? 'Dry run in progress'
                      : 'Batch running on server…'
                    : isDryRun
                      ? 'Dry run results'
                      : 'Batch results'}
                </h2>
                {isDryRun && <Badge variant="warning">Dry run — no money moved</Badge>}
              </div>
              {batchId && (
                <p className="break-all text-xs text-[var(--color-muted)]">Batch {batchId}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {phase === 'done' && !isDryRun && batchId && failedCount > 0 && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setPinTarget('retry');
                    setPinOpen(true);
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Retry {failedCount} failed
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleResultsDownload()}
                loading={resultsBusy}
                disabled={phase !== 'done'}
              >
                <Download size={16} aria-hidden="true" /> Download results
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={startNewBatch}
                disabled={phase === 'running'}
              >
                Start new batch
              </Button>
            </div>
          </div>

          <Card variant="elevated">
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              {phase === 'running' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--color-text)]">
                    <span className="font-medium">
                      Processing {progress.done} of {progress.total} valid rows…
                    </span>
                    <span className="text-[var(--color-muted)]">{progressPercent}%</span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--color-surface-2)]"
                    role="progressbar"
                    aria-label="Batch purchase progress"
                    aria-valuemin={0}
                    aria-valuemax={progress.total}
                    aria-valuenow={progress.done}
                  >
                    <div
                      className="h-full rounded-[var(--radius-full)] bg-[var(--color-primary)] transition-[width] duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  {!isDryRun && (
                    <p className="text-xs text-[var(--color-muted)]">
                      This batch runs on the server. You can close this page. Progress is saved
                      and resumes when you come back.
                    </p>
                  )}
                </>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                  label={isDryRun ? 'Simulated success' : 'Submitted'}
                  value={String(successEntries.length)}
                />
                <Stat label="Failed" value={String(failedCount)} />
                <Stat label="Skipped" value={String(skippedCount)} />
                <Stat
                  label={isDryRun ? 'Simulated total' : 'Submitted total'}
                  value={formatNaira(successTotalKobo)}
                />
              </div>

              {phase === 'done' && !isDryRun && (
                <p className="text-xs text-[var(--color-muted)]">
                  These orders appear in your transaction history, grouped under this batch.
                </p>
              )}
              {phase === 'done' && failedCount > 0 && (
                <p className="break-words text-sm text-[var(--color-text-sub)]">
                  Failed rows show the reason below. Use “Retry failed” to send only those rows
                  again with the same request key. A row is never charged twice.
                </p>
              )}
              {fileError && (
                <p role="alert" className="break-words text-sm font-medium text-[var(--color-danger)]">
                  {fileError}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-base font-semibold text-[var(--color-text)]">
                    Row results
                  </h3>
                  <p className="text-sm text-[var(--color-text-sub)]">
                    Each row and its outcome. Skipped rows were not bought.
                  </p>
                </div>
                <div className="flex flex-col gap-1 sm:w-44">
                  <label
                    htmlFor="bulk-result-filter"
                    className="text-xs font-medium text-[var(--color-text-sub)]"
                  >
                    Outcome
                  </label>
                  <select
                    id="bulk-result-filter"
                    className={selectClass}
                    value={resultFilter}
                    onChange={(event) => {
                      setResultFilter(event.target.value as ResultFilter);
                      setResultPage(1);
                    }}
                  >
                    <option value="all">All outcomes</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                    <option value="skipped">Skipped</option>
                  </select>
                </div>
              </div>

              {filteredResultEntries.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--color-muted)]">
                  No rows match this filter.
                </p>
              ) : (
                <div className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                  <div
                    className={cn(
                      'hidden bg-[var(--color-surface-2)] px-3 py-2 text-[11px] font-semibold uppercase tracking-[var(--letter-spacing-wider)] text-[var(--color-muted)] md:grid md:gap-2',
                      isAirtime
                        ? 'md:grid-cols-[minmax(0,1.15fr)_84px_108px_100px_minmax(0,1.7fr)]'
                        : 'md:grid-cols-[minmax(0,1.15fr)_84px_92px_100px_100px_minmax(0,1.7fr)]',
                    )}
                  >
                    {isAirtime ? (
                      <>
                        <span>Number</span>
                        <span>Network</span>
                        <span>Amount</span>
                        <span>Outcome</span>
                        <span>Details</span>
                      </>
                    ) : (
                      <>
                        <span>Number</span>
                        <span>Network</span>
                        <span>Bundle</span>
                        <span>Unit price</span>
                        <span>Outcome</span>
                        <span>Details</span>
                      </>
                    )}
                  </div>
                  <ul className="divide-y divide-[var(--color-border)]" role="list">
                    {pagedResultEntries.map(({ row, result }) => (
                      <ResultRow key={row.id} service={service} row={row} result={result} />
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--color-muted)]">
                  Showing {resultRangeStart}–{resultRangeEnd} of {filteredResultEntries.length}{' '}
                  rows
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={safeResultPage <= 1}
                    onClick={() => setResultPage(Math.max(1, safeResultPage - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={safeResultPage >= resultTotalPages}
                    onClick={() => setResultPage(Math.min(resultTotalPages, safeResultPage + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <PinModal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onConfirm={handlePinConfirm}
        summary={pinSummary}
      />
    </div>
  );
}
