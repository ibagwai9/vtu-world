/**
 * SettingsContent — PIN management (set / change)
 * xs: stacked single-column
 * lg+: same, constrained by parent
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Eye, EyeOff } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { Spinner } from '@/components/ui/spinner';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { UserProfile } from '@vtu/shared-types';
import { ResetPinModal } from './reset-pin-modal';

function usePinStatus() {
  return useQuery<UserProfile, Error>({
    queryKey: ['users', 'me'],
    queryFn: async () => {
      const res = await apiClient.get<UserProfile>('/users/me');
      if (res.error || !res.data) {
        throw new Error(res.error?.message ?? 'Failed to load PIN status');
      }
      return res.data;
    },
    staleTime: 0,
  });
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

function useSetPin() {
  return useMutation({
    mutationFn: async (pin: string) => {
      const res = await apiClient.post<null>('/auth/pin', { pin });
      if (res.error) throw new Error(res.error.message);
    },
  });
}

function useChangePin() {
  return useMutation({
    mutationFn: async ({ currentPin, newPin }: { currentPin: string; newPin: string }) => {
      const res = await apiClient.patch<null>('/auth/pin', { currentPin, newPin });
      if (res.error) throw new Error(res.error.message);
    },
  });
}

// ── PIN input with show/hide ──────────────────────────────────────────────────

interface PinInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
}

const PinInput = React.forwardRef<HTMLInputElement, PinInputProps>(
  function PinInput({ label, error, ...props }, ref) {
    const [visible, setVisible] = React.useState(false);
    return (
      <Input
        ref={ref}
        label={label}
        type={visible ? 'text' : 'password'}
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
        placeholder="••••"
        error={error}
        endAdornment={
          <button
            type="button"
            tabIndex={-1}
            aria-label={visible ? 'Hide PIN' : 'Show PIN'}
            onClick={() => setVisible((v) => !v)}
            className="text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {visible
              ? <EyeOff className="h-4 w-4" aria-hidden="true" />
              : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        }
        {...props}
      />
    );
  }
);

// ── Set PIN form ──────────────────────────────────────────────────────────────

const setPinSchema = z.object({
  pin: z.string().length(4, 'PIN must be exactly 4 digits').regex(/^\d{4}$/, 'PIN must contain only digits'),
  confirmPin: z.string().length(4, 'Confirm your PIN'),
}).refine((d) => d.pin === d.confirmPin, {
  message: 'PINs do not match',
  path: ['confirmPin'],
});

type SetPinForm = z.infer<typeof setPinSchema>;

function SetPinSection() {
  const setPin = useSetPin();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<SetPinForm>({
    resolver: zodResolver(setPinSchema),
  });

  async function onSubmit(values: SetPinForm) {
    try {
      await setPin.mutateAsync(values.pin);
      toast({ title: 'Transaction PIN set successfully', variant: 'success' });
      reset();
      void queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    } catch (err) {
      toast({
        title: 'Failed to set PIN',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  return (
    <Card variant="elevated">
      <CardContent className="flex flex-col gap-4 pt-5">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="text-[var(--font-size-base)] font-semibold text-[var(--color-text)]">
            Set Transaction PIN
          </h2>
        </div>
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Set a 4-digit PIN to authorise all purchases. Keep it secret.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <PinInput
            label="New PIN"
            error={errors.pin?.message}
            {...register('pin')}
          />
          <PinInput
            label="Confirm PIN"
            error={errors.confirmPin?.message}
            {...register('confirmPin')}
          />
          <Button type="submit" loading={setPin.isPending} className="w-full sm:w-auto sm:self-start">
            Set PIN
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ── Change PIN form ───────────────────────────────────────────────────────────

const changePinSchema = z.object({
  currentPin: z.string().length(4, 'Enter your current 4-digit PIN').regex(/^\d{4}$/),
  newPin: z.string().length(4, 'PIN must be exactly 4 digits').regex(/^\d{4}$/, 'PIN must contain only digits'),
  confirmNewPin: z.string().length(4, 'Confirm your new PIN'),
}).refine((d) => d.newPin === d.confirmNewPin, {
  message: 'New PINs do not match',
  path: ['confirmNewPin'],
}).refine((d) => d.currentPin !== d.newPin, {
  message: 'New PIN must differ from current PIN',
  path: ['newPin'],
});

type ChangePinForm = z.infer<typeof changePinSchema>;

function ChangePinSection() {
  const changePin = useChangePin();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [resetOpen, setResetOpen] = React.useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ChangePinForm>({
    resolver: zodResolver(changePinSchema),
  });

  async function onSubmit(values: ChangePinForm) {
    try {
      await changePin.mutateAsync({ currentPin: values.currentPin, newPin: values.newPin });
      toast({ title: 'PIN changed successfully', variant: 'success' });
      reset();
      void queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    } catch (err) {
      toast({
        title: 'Failed to change PIN',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  return (
    <Card variant="elevated">
      <CardContent className="flex flex-col gap-4 pt-5">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="text-[var(--font-size-base)] font-semibold text-[var(--color-text)]">
            Change Transaction PIN
          </h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <PinInput
            label="Current PIN"
            error={errors.currentPin?.message}
            {...register('currentPin')}
          />
          <PinInput
            label="New PIN"
            error={errors.newPin?.message}
            {...register('newPin')}
          />
          <PinInput
            label="Confirm new PIN"
            error={errors.confirmNewPin?.message}
            {...register('confirmNewPin')}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button type="submit" loading={changePin.isPending} className="w-full sm:w-auto">
              Change PIN
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setResetOpen(true)}
            >
              Forgot PIN?
            </Button>
          </div>
        </form>
        <ResetPinModal open={resetOpen} onClose={() => setResetOpen(false)} />
      </CardContent>
    </Card>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function SettingsContent() {
  const { data: profile, isLoading, isError, refetch } = usePinStatus();

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" className="text-[var(--color-primary)]" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Could not check your PIN status. Please try again.
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {profile.hasPin ? <ChangePinSection /> : <SetPinSection />}
    </div>
  );
}
