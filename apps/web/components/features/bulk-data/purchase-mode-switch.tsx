/**
 * PurchaseModeSwitch — seamless Single / Bulk upload toggle for Data and Airtime.
 */

'use client';

import * as React from 'react';
import { Pencil, UploadCloud } from 'lucide-react';

import { cn } from '@/lib/utils';
import { BulkPurchasePanel } from '@/components/features/bulk-data/bulk-data-client';
import type { BulkService } from '@/lib/bulk-data';

interface PurchaseModeSwitchProps {
  service: BulkService;
  single: React.ReactNode;
}

export function PurchaseModeSwitch({ service, single }: PurchaseModeSwitchProps) {
  const [mode, setMode] = React.useState<'single' | 'bulk'>('single');
  const label = service === 'airtime' ? 'Airtime' : 'Data';

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'bulk' || params.has('repeat')) {
      setMode('bulk');
    }
  }, []);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div
        className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-[var(--color-surface-2)] p-1"
        role="tablist"
        aria-label={`${label} purchase mode`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'single'}
          onClick={() => setMode('single')}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium transition-colors duration-[var(--duration-fast)]',
            'focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[var(--focus-ring-color)] focus-visible:outline-offset-[var(--focus-ring-offset)]',
            mode === 'single'
              ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-sm)]'
              : 'text-[var(--color-text-sub)] hover:text-[var(--color-text)]',
          )}
        >
          <Pencil size={16} aria-hidden="true" />
          Single
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'bulk'}
          onClick={() => setMode('bulk')}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium transition-colors duration-[var(--duration-fast)]',
            'focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[var(--focus-ring-color)] focus-visible:outline-offset-[var(--focus-ring-offset)]',
            mode === 'bulk'
              ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-sm)]'
              : 'text-[var(--color-text-sub)] hover:text-[var(--color-text)]',
          )}
        >
          <UploadCloud size={16} aria-hidden="true" />
          Bulk upload
        </button>
      </div>

      {mode === 'single' ? (
        <div role="tabpanel" aria-label={`Single ${label.toLowerCase()}`}>
          {single}
        </div>
      ) : (
        <div role="tabpanel" aria-label={`Bulk ${label.toLowerCase()}`} className="min-w-0">
          <BulkPurchasePanel service={service} />
        </div>
      )}
    </div>
  );
}
