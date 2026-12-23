/**
 * FundWalletModal — bottom sheet on mobile, centered dialog on desktop
 * User enters amount → API returns payment URL → redirect to payment gateway
 * Idempotency key generated per submission to prevent duplicate charges.
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Banknote } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useFundWallet } from '@/lib/hooks/use-wallet';
import { formatNaira } from '@/lib/utils';
import { safeUuid } from '@/lib/uuid';

// ── Schema ────────────────────────────────────────────────────────────────────

// Minimum ₦100 (10000 kobo), maximum ₦1,000,000 (100,000,000 kobo)
const schema = z.object({
  amountNaira: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => {
      const n = parseFloat(v.replace(/,/g, ''));
      return !isNaN(n) && n >= 100;
    }, 'Minimum amount is ₦100')
    .refine((v) => {
      const n = parseFloat(v.replace(/,/g, ''));
      return n <= 1_000_000;
    }, 'Maximum amount is ₦1,000,000'),
});

type FormValues = z.infer<typeof schema>;

// ── Quick amounts ─────────────────────────────────────────────────────────────

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000, 20000] as const;

// ── Component ─────────────────────────────────────────────────────────────────

interface FundWalletModalProps {
  open: boolean;
  onClose: () => void;
}

export function FundWalletModal({ open, onClose }: FundWalletModalProps) {
  const { toast } = useToast();
  const fundMutation = useFundWallet();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amountNaira: '' },
  });

  const amountNaira = watch('amountNaira');

  // Preview in kobo → Naira
  const parsedNaira = parseFloat(amountNaira?.replace(/,/g, '') ?? '');
  const amountKobo = isNaN(parsedNaira) ? 0 : Math.round(parsedNaira * 100);

  function handleClose() {
    reset();
    onClose();
  }

  async function onSubmit(values: FormValues) {
    const naira = parseFloat(values.amountNaira.replace(/,/g, ''));
    const kobo = Math.round(naira * 100);

    try {
      const result = await fundMutation.mutateAsync({
        amountKobo: kobo,
        idempotencyKey: safeUuid(),
      });

      // Redirect to payment gateway
      window.location.href = result.paymentUrl;
      handleClose();
    } catch (err) {
      toast({
        title: 'Fund wallet failed',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Fund Wallet</DialogTitle>
          <DialogDescription>
            Enter an amount to add to your wallet via Paystack
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 mt-2">
          {/* Quick amounts */}
          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setValue('amountNaira', String(amt), { shouldValidate: true })}
                className={[
                  'rounded-[var(--radius-sm)] border px-3 py-2.5',
                  'text-[var(--font-size-sm)] font-medium',
                  'transition-colors duration-[var(--duration-fast)]',
                  amountNaira === String(amt)
                    ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-sub)] hover:border-[var(--color-primary)]',
                ].join(' ')}
              >
                {formatNaira(amt * 100)}
              </button>
            ))}
          </div>

          {/* Custom amount */}
          <Input
            label="Custom amount (₦)"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 3500"
            startAdornment={<Banknote className="h-4 w-4" aria-hidden="true" />}
            error={errors.amountNaira?.message}
            {...register('amountNaira')}
          />

          {/* Summary */}
          {amountKobo > 0 && (
            <div className="flex justify-between items-center rounded-[var(--radius-sm)] bg-[var(--color-surface-2)] px-4 py-3">
              <span className="text-[var(--font-size-sm)] text-[var(--color-muted)]">You&apos;re funding</span>
              <span className="font-semibold text-[var(--color-text)]">{formatNaira(amountKobo)}</span>
            </div>
          )}

          <div className="flex gap-3 mt-1">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              className="flex-1"
              loading={fundMutation.isPending}
            >
              Proceed
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
