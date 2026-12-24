/**
 * Bulk purchase helpers for data and airtime: network prefixes, number
 * cleaning, bundle pricing, airtime amounts and row validation.
 * Keep the prefix table here so it is easy to update.
 */

export const NETWORKS = ['MTN', 'Airtel', 'Glo', '9mobile'] as const;
export type NetworkName = (typeof NETWORKS)[number];

export type BulkService = 'data' | 'airtime';

export const NETWORK_PREFIXES: Record<NetworkName, readonly string[]> = {
  MTN: [
    '0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814',
    '0903', '0906', '0913', '0916', '07025', '07026',
  ],
  Airtel: [
    '0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904',
    '0907', '0912', '0911',
  ],
  Glo: ['0805', '0807', '0705', '0811', '0815', '0905', '0915'],
  '9mobile': ['0809', '0817', '0818', '0908', '0909'],
};

/** One stable key per batch row so a retry or repeat never charges twice. */
export function bulkIdempotencyKey(batchId: string, rowId: string): string {
  return `bulk_${batchId}_${rowId}`;
}

export const MAX_BULK_ROWS = 1000;
export const MIN_AIRTIME_KOBO = 50_00;
export const MAX_AIRTIME_KOBO = 50_000_00;

/** Prefixes sorted longest first so 5-digit prefixes win over 4-digit ones. */
const SORTED_PREFIXES: { prefix: string; network: NetworkName }[] = NETWORKS.flatMap(
  (network) => NETWORK_PREFIXES[network].map((prefix) => ({ prefix, network })),
).sort((a, b) => b.prefix.length - a.prefix.length);

export type BulkRowStatus = 'ok' | 'warning' | 'error';

export type BulkRowReason =
  | 'ok'
  | 'unknown prefix'
  | 'wrong length'
  | 'missing number'
  | 'duplicate number in file'
  | 'bundle not available on this network'
  | 'phone already has the same bundle pending'
  | 'missing amount'
  | 'invalid amount'
  | 'phone already has the same amount pending';

export interface RawBulkRow {
  id: string;
  sourceRow: number;
  phone: string;
  bundle: string;
  amount: string;
  network: string;
}

export interface BundleOption {
  sizeMb: number;
  label: string;
  planId: string;
  planName: string;
  priceKobo: number;
  validity: string | null;
}

export type PlansByNetwork = Partial<Record<NetworkName, BundleOption[]>>;

export interface PendingOrder {
  recipient: string;
  planId: string | null;
  productName: string | null;
  amountKobo?: number | null;
}

export interface BulkRow {
  id: string;
  sourceRow: number;
  rawPhone: string;
  rawBundle: string;
  rawAmount: string;
  rawNetwork: string;
  /** Normalised number in 0XXXXXXXXXX form, or empty when missing. */
  phone: string;
  network: NetworkName | null;
  /** Bundle label shown in the preview (data only). */
  bundle: string;
  status: BulkRowStatus;
  reason: BulkRowReason;
  note?: string;
  planId?: string;
  planName?: string;
  /** Price for data, amount for airtime — both in kobo. */
  unitPriceKobo?: number;
  amountKobo?: number;
  sizeMb?: number;
}

/** Minimal plan shape from GET /data/plans. */
export interface PlanLike {
  id: string;
  name: string;
  priceKobo: number;
  validity: string | null;
  network: string | null;
}

export interface ValidateBulkOptions {
  service?: BulkService;
  /** Amount in kobo used for airtime rows that have a blank amount. */
  defaultAirtimeKobo?: number | null;
}

export function normalizeNetwork(value: string): NetworkName | null {
  const key = value.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (!key) return null;
  if (key === 'mtn') return 'MTN';
  if (key === 'airtel') return 'Airtel';
  if (key === 'glo') return 'Glo';
  if (key === '9mobile' || key === 'etisalat') return '9mobile';
  return null;
}

/**
 * Clean a phone number: remove spaces, dashes and other non-digits, strip
 * +234 / 234 and the leading 0, then add one leading 0 back.
 */
export function cleanPhone(raw: string): { normalized: string; digits: string } {
  let local = String(raw ?? '').replace(/\D/g, '');
  if (local.startsWith('234')) {
    local = local.slice(3);
  }
  local = local.replace(/^0+/, '');
  return {
    normalized: local ? `0${local}` : '',
    digits: local,
  };
}

export function detectNetwork(normalized: string): NetworkName | null {
  if (!/^0\d{10}$/.test(normalized)) return null;
  for (const entry of SORTED_PREFIXES) {
    if (normalized.startsWith(entry.prefix)) return entry.network;
  }
  return null;
}

/** Parse values like 1GB, 1.0GB, 500MB or 0.5 GB into megabytes. */
export function parseBundleMb(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*(GB|MB|G|M)$/i.exec(String(value ?? '').trim());
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = (match[2] ?? '').toUpperCase();
  const mb = unit.startsWith('G') ? amount * 1024 : amount;
  const rounded = Math.round(mb);
  return rounded > 0 ? rounded : null;
}

/** Parse an airtime amount in naira, accepting commas, spaces and ₦. */
export function parseNairaAmount(value: string): number | null {
  const cleaned = String(value ?? '').replace(/[₦,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100) / 100;
}

function parsePlanBundle(planName: string): { sizeMb: number; label: string } | null {
  const match = /(\d+(?:\.\d+)?)\s*(GB|MB)\b/i.exec(planName);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = (match[2] ?? '').toUpperCase();
  const sizeMb = Math.round(unit === 'GB' ? amount * 1024 : amount);
  if (sizeMb <= 0) return null;
  const trimmedAmount = String(match[1]).replace(/\.0+$/, '');
  return { sizeMb, label: `${trimmedAmount}${unit}` };
}

/**
 * Build one option per data size (MB) for each network from the live plans.
 * If plans of the same size exist in several categories, prefer the cheapest
 * SME plan; otherwise use the cheapest plan for that size.
 */
export function buildPlansByNetwork(plans: PlanLike[]): PlansByNetwork {
  const result: PlansByNetwork = {};

  for (const network of NETWORKS) {
    const bySize = new Map<number, BundleOption[]>();

    for (const plan of plans) {
      if (normalizeNetwork(plan.network ?? '') !== network) continue;
      const parsed = parsePlanBundle(plan.name);
      if (!parsed) continue;
      if (!Number.isFinite(plan.priceKobo) || plan.priceKobo <= 0) continue;

      const option: BundleOption = {
        sizeMb: parsed.sizeMb,
        label: parsed.label,
        planId: plan.id,
        planName: plan.name,
        priceKobo: Math.round(plan.priceKobo),
        validity: plan.validity,
      };
      const list = bySize.get(parsed.sizeMb) ?? [];
      list.push(option);
      bySize.set(parsed.sizeMb, list);
    }

    const options: BundleOption[] = [];
    for (const [sizeMb, list] of bySize.entries()) {
      const sorted = [...list].sort((a, b) =>
        a.priceKobo !== b.priceKobo ? a.priceKobo - b.priceKobo : a.planId.localeCompare(b.planId),
      );
      const chosen = sorted.find((option) => /\bSME\b/i.test(option.planName)) ?? sorted[0];
      if (chosen) options.push({ ...chosen, sizeMb });
    }

    options.sort((a, b) => a.sizeMb - b.sizeMb);
    result[network] = options;
  }

  return result;
}

/** Pick a sensible default bundle per network: 1GB when available, else the first size. */
export function initialDefaultBundles(plans: PlansByNetwork): Partial<Record<NetworkName, string>> {
  const defaults: Partial<Record<NetworkName, string>> = {};
  for (const network of NETWORKS) {
    const options = plans[network] ?? [];
    if (!options.length) continue;
    const preferred = options.find((option) => option.sizeMb === 1024) ?? options[0];
    if (preferred) defaults[network] = preferred.label;
  }
  return defaults;
}

function joinNotes(baseNote: string | undefined, extra: string): string {
  return baseNote ? `${baseNote} ${extra}` : extra;
}

export function validateBulkRows(
  rawRows: RawBulkRow[],
  plans: PlansByNetwork,
  defaults: Partial<Record<NetworkName, string>>,
  pendingOrders: PendingOrder[],
  options?: ValidateBulkOptions,
): BulkRow[] {
  const service: BulkService = options?.service ?? 'data';
  const seen = new Set<string>();

  return rawRows.map((raw) => {
    const base: BulkRow = {
      id: raw.id,
      sourceRow: raw.sourceRow,
      rawPhone: raw.phone,
      rawBundle: raw.bundle,
      rawAmount: raw.amount,
      rawNetwork: raw.network,
      phone: '',
      network: null,
      bundle: service === 'data' ? raw.bundle.trim().toUpperCase() : '',
      status: 'error',
      reason: 'missing number',
    };

    const { normalized } = cleanPhone(raw.phone);
    if (!normalized) {
      return base;
    }
    base.phone = normalized;

    if (normalized.length !== 11) {
      return { ...base, reason: 'wrong length' };
    }

    const detected = detectNetwork(normalized);
    const forced = normalizeNetwork(raw.network);
    const networkColumn = raw.network.trim();

    if (!detected) {
      const notes: string[] = [];
      if (networkColumn && !forced) notes.push(`Network "${networkColumn}" is not recognised.`);
      if (forced) notes.push(`Network column says ${forced}; the prefix is not in the table.`);
      return {
        ...base,
        network: forced,
        status: 'warning',
        reason: 'unknown prefix',
        ...(notes.length ? { note: notes.join(' ') } : {}),
      };
    }

    base.network = detected;
    let note: string | undefined;
    if (networkColumn) {
      if (forced && forced !== detected) {
        note = `Network column says ${forced}; prefix is ${detected}. Using ${detected} — the number may be ported.`;
      } else if (!forced) {
        note = `Network "${networkColumn}" is not recognised. Using ${detected}.`;
      }
    }
    if (note) base.note = note;

    if (seen.has(normalized)) {
      return { ...base, status: 'error', reason: 'duplicate number in file' };
    }
    seen.add(normalized);

    // ── Airtime ───────────────────────────────────────────────────────────────
    if (service === 'airtime') {
      const suppliedAmount = raw.amount.trim();
      let amountKobo: number | null = null;

      if (suppliedAmount) {
        const naira = parseNairaAmount(suppliedAmount);
        if (naira === null) {
          return {
            ...base,
            status: 'error',
            reason: 'invalid amount',
            note: joinNotes(base.note, 'Enter an amount between ₦50 and ₦50,000.'),
          };
        }
        amountKobo = Math.round(naira * 100);
      } else if (
        typeof options?.defaultAirtimeKobo === 'number' &&
        options.defaultAirtimeKobo > 0
      ) {
        amountKobo = Math.round(options.defaultAirtimeKobo);
      }

      if (amountKobo === null) {
        return {
          ...base,
          status: 'error',
          reason: 'missing amount',
          note: joinNotes(base.note, 'Enter an amount or set a default amount.'),
        };
      }

      if (amountKobo < MIN_AIRTIME_KOBO || amountKobo > MAX_AIRTIME_KOBO) {
        return {
          ...base,
          status: 'error',
          reason: 'invalid amount',
          note: joinNotes(base.note, 'Enter an amount between ₦50 and ₦50,000.'),
        };
      }

      base.amountKobo = amountKobo;
      base.unitPriceKobo = amountKobo;

      const matchedPending = pendingOrders.some(
        (order) =>
          order.recipient === normalized &&
          typeof order.amountKobo === 'number' &&
          order.amountKobo === amountKobo,
      );
      if (matchedPending) {
        return {
          ...base,
          status: 'warning',
          reason: 'phone already has the same amount pending',
          note: joinNotes(base.note, 'A previous airtime order for this amount is still processing.'),
        };
      }

      return { ...base, status: 'ok', reason: 'ok' };
    }

    // ── Data ──────────────────────────────────────────────────────────────────
    const planOptions = plans[detected] ?? [];
    const suppliedBundle = raw.bundle.trim();
    let chosen: BundleOption | undefined;

    if (suppliedBundle) {
      const mb = parseBundleMb(suppliedBundle);
      if (mb !== null) chosen = planOptions.find((option) => option.sizeMb === mb);
      if (!chosen) {
        return {
          ...base,
          bundle: suppliedBundle.toUpperCase(),
          status: 'error',
          reason: 'bundle not available on this network',
        };
      }
    } else {
      const defaultLabel = defaults[detected] ?? '';
      base.bundle = defaultLabel;
      if (defaultLabel) {
        const mb = parseBundleMb(defaultLabel);
        if (mb !== null) chosen = planOptions.find((option) => option.sizeMb === mb);
      }
      if (!chosen) {
        return {
          ...base,
          status: 'error',
          reason: 'bundle not available on this network',
          note: joinNotes(base.note, 'Pick a default bundle for this network.'),
        };
      }
    }

    base.planId = chosen.planId;
    base.planName = chosen.planName;
    base.unitPriceKobo = chosen.priceKobo;
    base.sizeMb = chosen.sizeMb;
    base.bundle = chosen.label;

    const matchedPending = pendingOrders.some(
      (order) =>
        order.recipient === normalized &&
        ((order.planId && order.planId === chosen.planId) ||
          (!order.planId && order.productName === chosen.planName)),
    );
    if (matchedPending) {
      return {
        ...base,
        status: 'warning',
        reason: 'phone already has the same bundle pending',
        note: joinNotes(base.note, 'A previous order for this bundle is still processing.'),
      };
    }

    return { ...base, status: 'ok', reason: 'ok' };
  });
}

export interface BulkSummary {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  totalKobo: number;
  statusCounts: Record<BulkRowStatus, number>;
  networkStats: Record<NetworkName | 'Unknown', { total: number; ok: number }>;
}

export function summarizeBulkRows(rows: BulkRow[]): BulkSummary {
  const statusCounts: Record<BulkRowStatus, number> = { ok: 0, warning: 0, error: 0 };
  const networkStats = {
    MTN: { total: 0, ok: 0 },
    Airtel: { total: 0, ok: 0 },
    Glo: { total: 0, ok: 0 },
    '9mobile': { total: 0, ok: 0 },
    Unknown: { total: 0, ok: 0 },
  } as Record<NetworkName | 'Unknown', { total: number; ok: number }>;

  let totalKobo = 0;
  let validCount = 0;

  for (const row of rows) {
    statusCounts[row.status] += 1;
    const netKey: NetworkName | 'Unknown' = row.network ?? 'Unknown';
    networkStats[netKey].total += 1;
    if (row.status === 'ok') {
      validCount += 1;
      totalKobo += row.unitPriceKobo ?? 0;
      networkStats[netKey].ok += 1;
    }
  }

  return {
    totalRows: rows.length,
    validCount,
    invalidCount: rows.length - validCount,
    totalKobo,
    statusCounts,
    networkStats,
  };
}
