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
import { formatNaira } from '@/lib/utils';
import { safeUuid } from '@/lib/uuid';
import type { DataPlanCategory, ProductSummary } from '@vtu/shared-types';
import { DATA_PLAN_CATEGORY_LABELS } from '@vtu/shared-types';

// ── Constants ─────────────────────────────────────────────────────────────────

const NETWORKS = ['MTN', 'Airtel', 'Glo', '9mobile'] as const;
type Network = (typeof NETWORKS)[number];

const CATEGORIES: DataPlanCategory[] = ['SME', 'GIFTING', 'CORPORATE_GIFTING'];

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z.object({
  network: z.enum(['MTN', 'Airtel', 'Glo', '9mobile'], {
    required_error: 'Select a network',
  }),
  category: z.enum(['SME', 'GIFTING', 'CORPORATE_GIFTING'], {
    required_error: 'Select a category',
  }),
  planId: z.string().min(1, 'Select a data plan'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^(\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number'),
});

type FormValues = z.infer<typeof schema>;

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
  const selectedCategory = watch('category');
  const selectedPlanId = watch('planId');

  const {
    data: plans,
    isLoading: plansLoading,
    isError: plansError,
  } = useDataPlans(selectedNetwork ?? '');

  const filteredPlans = React.useMemo(
    () =>
      (plans ?? []).filter((plan) =>
        selectedCategory ? plan.dataPlanCategory === selectedCategory : false
      ),
    [plans, selectedCategory]
  );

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

  const pinSummary = pendingValues && selectedPlan
    ? `${selectedPlan.name} data to ${pendingValues.phone} (${pendingValues.network}) — ${formatNaira(selectedPlan.priceKobo)}`
    : undefined;

  return (
    <>
      <form onSubmit={handleSubmit(onFormSubmit as Parameters<typeof handleSubmit>[0])} className="flex flex-col gap-5" noValidate>
        {/* Network dropdown */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="data-network"
            className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]"
          >
            Network
          </label>
          <select
            id="data-network"
            value={selectedNetwork ?? ''}
            onChange={(e) => {
              setValue('network', e.target.value as Network, { shouldValidate: true });
              setValue('planId', '', { shouldValidate: false });
              setSelectedPlan(null);
            }}
            aria-invalid={!!errors.network}
            className="w-full h-11 bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-[var(--radius-input)] text-[var(--font-size-base)] px-3 focus-visible:outline-none focus-visible:ring-[var(--focus-ring-width)] focus-visible:ring-[var(--color-primary)] focus-visible:border-[var(--color-primary)]"
          >
            <option value="">Select network</option>
            {NETWORKS.map((net) => (
              <option key={net} value={net}>{net}</option>
            ))}
          </select>
          {errors.network && (
            <p role="alert" className="text-[var(--font-size-xs)] text-[var(--color-danger)]">
              {errors.network.message}
            </p>
          )}
        </div>

        {/* Category dropdown */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="data-category"
            className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]"
          >
            Category
          </label>
          <select
            id="data-category"
            value={selectedCategory ?? ''}
            onChange={(e) => {
              setValue('category', e.target.value as DataPlanCategory, { shouldValidate: true });
              setValue('planId', '', { shouldValidate: false });
              setSelectedPlan(null);
            }}
            aria-invalid={!!errors.category}
            className="w-full h-11 bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-[var(--radius-input)] text-[var(--font-size-base)] px-3 focus-visible:outline-none focus-visible:ring-[var(--focus-ring-width)] focus-visible:ring-[var(--color-primary)] focus-visible:border-[var(--color-primary)]"
          >
            <option value="">Select category</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {DATA_PLAN_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
          {errors.category && (
            <p role="alert" className="text-[var(--font-size-xs)] text-[var(--color-danger)]">
              {errors.category.message}
            </p>
          )}
        </div>

        {/* Data plan dropdown */}
        {selectedNetwork && selectedCategory && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="data-plan"
              className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]"
            >
              Select plan
            </label>
            <select
              id="data-plan"
              value={selectedPlanId ?? ''}
              onChange={(e) => {
                const plan = filteredPlans.find((p) => p.id === e.target.value) ?? null;
                setValue('planId', e.target.value, { shouldValidate: true });
                setSelectedPlan(plan);
              }}
              disabled={plansLoading || plansError || filteredPlans.length === 0}
              aria-invalid={!!errors.planId}
              className="w-full h-11 bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-[var(--radius-input)] text-[var(--font-size-base)] px-3 focus-visible:outline-none focus-visible:ring-[var(--focus-ring-width)] focus-visible:ring-[var(--color-primary)] focus-visible:border-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">
                {plansLoading
                  ? 'Loading plans…'
                  : plansError
                    ? 'Failed to load plans'
                    : filteredPlans.length === 0
                      ? 'No plans available'
                      : 'Select data plan'}
              </option>
              {filteredPlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}{plan.validity ? ` (${plan.validity})` : ''} — {formatNaira(plan.priceKobo)}
                </option>
              ))}
            </select>

            {plansLoading && (
              <div className="flex justify-center py-2">
                <Spinner size="sm" className="text-[var(--color-primary)]" />
              </div>
            )}

            {plansError && (
              <p className="text-[var(--font-size-sm)] text-[var(--color-muted)] py-2 text-center">
                Failed to load plans. Try again.
              </p>
            )}

            {!plansLoading && !plansError && filteredPlans.length === 0 && (
              <p className="text-[var(--font-size-sm)] text-[var(--color-muted)] py-2 text-center">
                No plans available for {selectedNetwork} ({DATA_PLAN_CATEGORY_LABELS[selectedCategory]})
              </p>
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
