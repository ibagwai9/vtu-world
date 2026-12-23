/**
 * DataPurchaseForm — buy mobile data
 * xs: stacked single-column
 * lg+: same layout, max-width constrained by page
 *
 * Flow: select network → select plan → enter phone → "Buy Data" → PIN modal → submit
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { Phone, Wifi } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { PinModal } from './pin-modal';
import { usePurchase, useDataPlans } from '@/lib/hooks/use-purchase';
import { formatNaira, cn } from '@/lib/utils';
import { safeUuid } from '@/lib/uuid';
import type { ProductSummary } from '@vtu/shared-types';

// ── Constants ─────────────────────────────────────────────────────────────────

const NETWORKS = ['MTN', 'Airtel', 'Glo', '9mobile'] as const;
type Network = (typeof NETWORKS)[number];

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z.object({
  network: z.enum(['MTN', 'Airtel', 'Glo', '9mobile'], {
    required_error: 'Select a network',
  }),
  planId: z.string().min(1, 'Select a data plan'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^(\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number'),
});

type FormValues = z.infer<typeof schema>;

// ── Plan card ─────────────────────────────────────────────────────────────────

function PlanCard({
  plan,
  selected,
  onSelect,
}: {
  plan: ProductSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'rounded-[var(--radius-sm)] border p-3 text-left',
        'transition-colors duration-[var(--duration-fast)]',
        selected
          ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)]'
          : 'border-[var(--color-border)] hover:border-[var(--color-primary)]'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span
            className={cn(
              'text-[var(--font-size-sm)] font-semibold',
              selected ? 'text-[var(--color-primary)]' : 'text-[var(--color-text)]'
            )}
          >
            {plan.name}
          </span>
          {plan.validity && (
            <span className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
              {plan.validity}
            </span>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 text-[var(--font-size-sm)] font-bold',
            selected ? 'text-[var(--color-primary)]' : 'text-[var(--color-text)]'
          )}
        >
          {formatNaira(plan.priceKobo)}
        </span>
      </div>
    </button>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DataPurchaseForm() {
  const router = useRouter();
  const { toast } = useToast();
  const purchaseMutation = usePurchase();

  const [pinOpen, setPinOpen] = React.useState(false);
  const [pendingValues, setPendingValues] = React.useState<FormValues | null>(null);
  const [selectedPlan, setSelectedPlan] = React.useState<ProductSummary | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const selectedNetwork = watch('network');
  const selectedPlanId = watch('planId');

  const {
    data: plans,
    isLoading: plansLoading,
    isError: plansError,
  } = useDataPlans(selectedNetwork ?? '');

  function onFormSubmit(values: FormValues) {
    setPendingValues(values);
    setPinOpen(true);
  }

  async function handlePinConfirm(pin: string) {
    if (!pendingValues || !selectedPlan) return;

    try {
      const result = await purchaseMutation.mutateAsync({
        serviceType: 'data',
        recipient: pendingValues.phone,
        amountKobo: selectedPlan.priceKobo,
        network: pendingValues.network,
        planId: pendingValues.planId,
        pin,
        idempotencyKey: safeUuid(),
      });

      setPinOpen(false);
      toast({
        title: 'Data purchase submitted',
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

  function selectPlan(plan: ProductSummary) {
    setValue('planId', plan.id, { shouldValidate: true });
    setSelectedPlan(plan);
  }

  const pinSummary = pendingValues && selectedPlan
    ? `${selectedPlan.name} data to ${pendingValues.phone} (${pendingValues.network}) — ${formatNaira(selectedPlan.priceKobo)}`
    : undefined;

  return (
    <>
      <form onSubmit={handleSubmit(onFormSubmit as Parameters<typeof handleSubmit>[0])} className="flex flex-col gap-5" noValidate>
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
                onClick={() => {
                  setValue('network', net as Network, { shouldValidate: true });
                  setValue('planId', '', { shouldValidate: false });
                  setSelectedPlan(null);
                }}
                className={cn(
                  'rounded-[var(--radius-sm)] border py-2.5',
                  'text-[var(--font-size-sm)] font-medium',
                  'transition-colors duration-[var(--duration-fast)]',
                  selectedNetwork === net
                    ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-sub)] hover:border-[var(--color-primary)]'
                )}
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

        {/* Data plans grid */}
        {selectedNetwork && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
              Select plan
            </span>

            {plansLoading && (
              <div className="flex justify-center py-6">
                <Spinner size="sm" className="text-[var(--color-primary)]" />
              </div>
            )}

            {plansError && (
              <p className="text-[var(--font-size-sm)] text-[var(--color-muted)] py-4 text-center">
                Failed to load plans. Try again.
              </p>
            )}

            {!plansLoading && !plansError && plans && plans.length === 0 && (
              <p className="text-[var(--font-size-sm)] text-[var(--color-muted)] py-4 text-center">
                No plans available for {selectedNetwork}
              </p>
            )}

            {plans && plans.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {plans.map((plan) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    selected={selectedPlanId === plan.id}
                    onSelect={() => selectPlan(plan)}
                  />
                ))}
              </div>
            )}

            {errors.planId && (
              <p role="alert" className="text-[var(--font-size-xs)] text-[var(--color-danger)]">
                {errors.planId.message}
              </p>
            )}
          </div>
        )}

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

        {/* Summary strip */}
        {selectedPlan && (
          <Card variant="flat">
            <CardContent className="py-3 px-4">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <div className="flex flex-1 justify-between text-[var(--font-size-sm)]">
                  <span className="text-[var(--color-muted)]">{selectedPlan.name}</span>
                  <span className="font-semibold text-[var(--color-text)]">
                    {formatNaira(selectedPlan.priceKobo)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!selectedPlan || plansLoading}
        >
          Buy Data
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
