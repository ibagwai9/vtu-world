/**
 * AirtimeForm — buy airtime purchase form
 * xs: stacked single-column
 * lg+: same layout, max-width constrained by page
 *
 * Flow: fill form → tap "Buy Airtime" → PIN modal → submit → success toast
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { Phone } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { PinModal } from './pin-modal';
import { usePurchase } from '@/lib/hooks/use-purchase';
import { formatNaira } from '@/lib/utils';

// ── Networks ──────────────────────────────────────────────────────────────────

const NETWORKS = ['MTN', 'Airtel', 'Glo', '9mobile'] as const;
type Network = (typeof NETWORKS)[number];

// ── Quick amounts (kobo) ─────────────────────────────────────────────────────

const QUICK_AMOUNTS_KOBO = [
  50_00, 100_00, 200_00, 500_00, 1000_00, 2000_00,
] as const;

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z.object({
  network: z.enum(['MTN', 'Airtel', 'Glo', '9mobile'], {
    required_error: 'Select a network',
  }),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^(\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number'),
  amountKobo: z
    .number({ invalid_type_error: 'Enter a valid amount' })
    .min(50_00, 'Minimum airtime is ₦50')
    .max(50_000_00, 'Maximum airtime is ₦50,000'),
});

type FormValues = z.infer<typeof schema>;

// ── Component ─────────────────────────────────────────────────────────────────

export function AirtimeForm() {
  const router = useRouter();
  const { toast } = useToast();
  const purchaseMutation = usePurchase();

  const [pinOpen, setPinOpen] = React.useState(false);
  const [pendingValues, setPendingValues] = React.useState<FormValues | null>(null);
  const [customAmount, setCustomAmount] = React.useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phone: '', amountKobo: 0 },
  });

  const selectedNetwork = watch('network');
  const selectedAmount = watch('amountKobo');

  function onFormSubmit(values: FormValues) {
    setPendingValues(values);
    setPinOpen(true);
  }

  async function handlePinConfirm(pin: string) {
    if (!pendingValues) return;

    try {
      const result = await purchaseMutation.mutateAsync({
        serviceType: 'airtime',
        recipient: pendingValues.phone,
        amountKobo: pendingValues.amountKobo,
        network: pendingValues.network,
        pin,
        idempotencyKey: crypto.randomUUID(),
      });

      setPinOpen(false);
      toast({
        title: 'Airtime purchase submitted',
        description: `Transaction ID: ${result.transactionId.slice(0, 8)}…`,
        variant: 'success',
      });
      router.push(`/transactions/${result.transactionId}`);
    } catch (err) {
      toast({
        title: 'Purchase failed',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  function selectQuickAmount(kobo: number) {
    setValue('amountKobo', kobo, { shouldValidate: true });
    setCustomAmount('');
  }

  function handleCustomAmount(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9.]/g, '');
    setCustomAmount(raw);
    const naira = parseFloat(raw);
    if (!isNaN(naira) && naira > 0) {
      setValue('amountKobo', Math.round(naira * 100), { shouldValidate: true });
    }
  }

  const pinSummary = pendingValues
    ? `${formatNaira(pendingValues.amountKobo)} airtime to ${pendingValues.phone} (${pendingValues.network})`
    : undefined;

  return (
    <>
      <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-5" noValidate>
        {/* Network selector */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
            Network
          </span>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Select network">
            {NETWORKS.map((net) => (
              <button
                key={net}
                type="button"
                role="radio"
                aria-checked={selectedNetwork === net}
                onClick={() => setValue('network', net, { shouldValidate: true })}
                className={[
                  'rounded-[var(--radius-sm)] border py-2.5 text-[var(--font-size-sm)] font-medium',
                  'transition-colors duration-[var(--duration-fast)]',
                  selectedNetwork === net
                    ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-sub)] hover:border-[var(--color-primary)]',
                ].join(' ')}
              >
                {net}
              </button>
            ))}
          </div>
          {errors.network && (
            <p role="alert" className="text-[var(--font-size-xs)] text-[var(--color-danger)]">
              {errors.network.message}
            </p>
          )}
        </div>

        {/* Phone */}
        <Input
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0801 234 5678"
          startAdornment={<Phone className="h-4 w-4" aria-hidden="true" />}
          error={errors.phone?.message}
          {...register('phone')}
        />

        {/* Quick amounts */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
            Amount
          </span>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS_KOBO.map((kobo) => (
              <button
                key={kobo}
                type="button"
                onClick={() => selectQuickAmount(kobo)}
                className={[
                  'rounded-[var(--radius-sm)] border px-3 py-2.5',
                  'text-[var(--font-size-sm)] font-medium',
                  'transition-colors duration-[var(--duration-fast)]',
                  selectedAmount === kobo && !customAmount
                    ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-sub)] hover:border-[var(--color-primary)]',
                ].join(' ')}
              >
                {formatNaira(kobo)}
              </button>
            ))}
          </div>

          {/* Custom amount */}
          <Input
            type="text"
            inputMode="decimal"
            placeholder="Or enter custom amount (₦)"
            value={customAmount}
            onChange={handleCustomAmount}
            error={errors.amountKobo?.message}
          />
        </div>

        {/* Summary strip */}
        {selectedAmount > 0 && (
          <Card variant="flat">
            <CardContent className="py-3 px-4">
              <div className="flex justify-between text-[var(--font-size-sm)]">
                <span className="text-[var(--color-muted)]">You&apos;re buying</span>
                <span className="font-semibold text-[var(--color-text)]">
                  {formatNaira(selectedAmount)} airtime
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        <Button type="submit" size="lg" className="w-full">
          Buy Airtime
        </Button>
      </form>

      <PinModal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onConfirm={handlePinConfirm}
        loading={purchaseMutation.isPending}
        summary={pinSummary}
      />
    </>
  );
}
