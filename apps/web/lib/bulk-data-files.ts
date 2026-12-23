/**
 * Spreadsheet helpers for bulk data and airtime purchases.
 * SheetJS is loaded on demand so public pages keep their small bundle size.
 */

import { safeUuid } from '@/lib/uuid';
import {
  MAX_BULK_ROWS,
  type BulkRow,
  type BulkService,
  type RawBulkRow,
} from '@/lib/bulk-data';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function saveBlob(bytes: ArrayBuffer, fileName: string): void {
  const blob = new Blob([bytes], { type: XLSX_MIME });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function writeSheet(rows: (string | number)[][], sheetName: string, fileName: string, widths: number[]): Promise<void> {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = widths.map((wch) => ({ wch }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  saveBlob(output, fileName);
}

/** Download a real .xlsx template with the required columns and one example row. */
export async function downloadBulkTemplate(service: BulkService = 'data'): Promise<void> {
  if (service === 'airtime') {
    await writeSheet(
      [
        ['phone', 'amount', 'network'],
        ['08031234567', '100', ''],
      ],
      'Bulk airtime',
      'zenvtu-bulk-airtime-template.xlsx',
      [16, 12, 14],
    );
    return;
  }

  await writeSheet(
    [
      ['phone', 'bundle', 'network'],
      ['08031234567', '1GB', ''],
    ],
    'Bulk data',
    'zenvtu-bulk-data-template.xlsx',
    [16, 12, 14],
  );
}

type HeaderField = 'phone' | 'bundle' | 'amount' | 'network';

const HEADER_ALIASES: Record<HeaderField, string[]> = {
  phone: ['phone', 'phone number', 'mobile', 'mobile number', 'number', 'msisdn'],
  bundle: ['bundle', 'data bundle', 'plan', 'data'],
  amount: ['amount', 'amount naira', 'airtime amount', 'value', 'price'],
  network: ['network', 'net', 'provider'],
};

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * Read an .xlsx or .csv file into raw rows.
 * Throws a user-facing Error for wrong file type, missing phone column,
 * empty files or files above MAX_BULK_ROWS.
 */
export async function parseBulkFile(file: File, service: BulkService = 'data'): Promise<RawBulkRow[]> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isXlsx = lowerName.endsWith('.xlsx');
  if (!isCsv && !isXlsx) {
    throw new Error('Use an .xlsx or .csv file. Download the template to start.');
  }

  const XLSX = await import('xlsx');
  const workbook = isCsv
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });

  const firstSheetName = workbook.SheetNames[0];
  const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
  if (!sheet) {
    throw new Error('The file has no sheets.');
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  }) as unknown[][];

  if (!matrix.length) {
    throw new Error('The file is empty. Download the template to start.');
  }

  const fields: HeaderField[] =
    service === 'airtime' ? ['phone', 'amount', 'network'] : ['phone', 'bundle', 'network'];

  // Find the header row in the first 10 rows.
  let headerIndex = -1;
  let columnMap: Record<HeaderField, number> = {
    phone: -1,
    bundle: -1,
    amount: -1,
    network: -1,
  };

  const maxHeaderScan = Math.min(matrix.length, 10);
  for (let i = 0; i < maxHeaderScan; i += 1) {
    const row = matrix[i] ?? [];
    const map: Record<HeaderField, number> = {
      phone: -1,
      bundle: -1,
      amount: -1,
      network: -1,
    };
    row.forEach((cell, columnIndex) => {
      const header = normalizeHeader(cell);
      if (!header) return;
      fields.forEach((field) => {
        if (map[field] === -1 && HEADER_ALIASES[field].includes(header)) {
          map[field] = columnIndex;
        }
      });
    });
    if (map.phone !== -1) {
      headerIndex = i;
      columnMap = map;
      break;
    }
  }

  if (headerIndex === -1) {
    throw new Error(
      service === 'airtime'
        ? 'Could not find a "phone" column. Use the template columns: phone, amount, network.'
        : 'Could not find a "phone" column. Use the template columns: phone, bundle, network.',
    );
  }

  const dataRows: { sourceRow: number; phone: string; bundle: string; amount: string; network: string }[] = [];
  for (let i = headerIndex + 1; i < matrix.length; i += 1) {
    const row = matrix[i] ?? [];
    const phone = cellText(row[columnMap.phone]);
    const bundle = service === 'data' && columnMap.bundle !== -1 ? cellText(row[columnMap.bundle]) : '';
    const amount = service === 'airtime' && columnMap.amount !== -1 ? cellText(row[columnMap.amount]) : '';
    const network = columnMap.network !== -1 ? cellText(row[columnMap.network]) : '';
    if (!phone && !bundle && !amount && !network) continue;
    dataRows.push({ sourceRow: i + 1, phone, bundle, amount, network });
  }

  if (!dataRows.length) {
    throw new Error('The file has no data rows. Add at least one phone number.');
  }

  if (dataRows.length > MAX_BULK_ROWS) {
    throw new Error(
      `The file has ${dataRows.length.toLocaleString()} rows. The limit is ${MAX_BULK_ROWS.toLocaleString()} rows per file.`,
    );
  }

  return dataRows.map((row) => ({
    id: safeUuid(),
    sourceRow: row.sourceRow,
    phone: row.phone,
    bundle: row.bundle,
    amount: row.amount,
    network: row.network,
  }));
}

/** Download warning/error rows as a new .xlsx file. */
export async function downloadErrorReport(rows: BulkRow[], service: BulkService = 'data'): Promise<void> {
  const problemRows = rows.filter((row) => row.status !== 'ok');
  const isAirtime = service === 'airtime';
  const header = isAirtime
    ? ['row', 'phone', 'network', 'amount', 'status', 'reason', 'note']
    : ['row', 'phone', 'network', 'bundle', 'status', 'reason', 'note'];
  const sheetRows: (string | number)[][] = [
    header,
    ...problemRows.map((row) => {
      const value = isAirtime
        ? row.rawAmount || (row.unitPriceKobo !== undefined ? row.unitPriceKobo / 100 : '')
        : row.bundle || row.rawBundle;
      return [
        row.sourceRow,
        row.phone || row.rawPhone,
        row.network ?? '',
        value,
        row.status,
        row.reason,
        row.note ?? '',
      ];
    }),
  ];
  await writeSheet(
    sheetRows,
    'Errors',
    isAirtime ? 'zenvtu-bulk-airtime-errors.xlsx' : 'zenvtu-bulk-data-errors.xlsx',
    [8, 16, 12, 12, 10, 38, 56],
  );
}

export type BulkResultOutcome = 'pending' | 'processing' | 'success' | 'failed' | 'skipped';

export interface BulkRowResult {
  outcome: BulkResultOutcome;
  message: string;
  transactionId?: string;
  status?: string;
}

/** Download every row and its purchase outcome as a new .xlsx file. */
export async function downloadResultsFile(
  rows: BulkRow[],
  results: Record<string, BulkRowResult>,
  batchId: string | null,
  dryRun: boolean,
  service: BulkService = 'data',
): Promise<void> {
  const isAirtime = service === 'airtime';
  const header = isAirtime
    ? ['row', 'phone', 'network', 'amount', 'outcome', 'message', 'transaction_id']
    : ['row', 'phone', 'network', 'bundle', 'unit_price', 'outcome', 'message', 'transaction_id'];

  const sheetRows: (string | number)[][] = [
    header,
    ...rows.map((row) => {
      const result = results[row.id] ?? { outcome: 'pending' as const, message: '' };
      if (isAirtime) {
        return [
          row.sourceRow,
          row.phone || row.rawPhone,
          row.network ?? '',
          row.unitPriceKobo !== undefined ? row.unitPriceKobo / 100 : '',
          result.outcome,
          result.message,
          result.transactionId ?? '',
        ];
      }
      return [
        row.sourceRow,
        row.phone || row.rawPhone,
        row.network ?? '',
        row.bundle || row.rawBundle,
        row.unitPriceKobo !== undefined ? row.unitPriceKobo / 100 : '',
        result.outcome,
        result.message,
        result.transactionId ?? '',
      ];
    }),
  ];
  const suffix = batchId ? `-${batchId.slice(0, 8)}` : '';
  const prefix = dryRun ? 'zenvtu-bulk-dry-run' : 'zenvtu-bulk-results';
  const serviceSuffix = isAirtime ? '-airtime' : '';
  await writeSheet(
    sheetRows,
    'Results',
    `${prefix}${serviceSuffix}${suffix}.xlsx`,
    isAirtime ? [8, 16, 12, 12, 12, 44, 38] : [8, 16, 12, 12, 12, 12, 44, 38],
  );
}
