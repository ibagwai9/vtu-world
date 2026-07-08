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
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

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
        maxLength={6}
        autoComplete="off"
        placeholder="••••••"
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
  pin: z.string().length(6, 'PIN must be exactly 6 digits').regex(/^\d{6}$/, 'PIN must contain only digits'),
  confirmPin: z.string().length(6, 'Confirm your PIN'),
}).refine((d) => d.pin === d.confirmPin, {
  message: 'PINs do not match',
  path: ['confirmPin'],
});

type SetPinForm = z.infer<typeof setPinSchema>;

function SetPinSection() {
  const setPin = useSetPin();
  const { toast } = useToast();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<SetPinForm>({
    resolver: zodResolver(setPinSchema),
  });

  async function onSubmit(values: SetPinForm) {
    try {
      await setPin.mutateAsync(values.pin);
      toast({ title: 'Transaction PIN set successfully', variant: 'success' });
      reset();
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
          Set a 6-digit PIN to authorise all purchases. Keep it secret.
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
  currentPin: z.string().length(6, 'Enter your current 6-digit PIN').regex(/^\d{6}$/),
  newPin: z.string().length(6, 'PIN must be exactly 6 digits').regex(/^\d{6}$/, 'PIN must contain only digits'),
  confirmNewPin: z.string().length(6, 'Confirm your new PIN'),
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
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ChangePinForm>({
    resolver: zodResolver(changePinSchema),
  });

  async function onSubmit(values: ChangePinForm) {
    try {
      await changePin.mutateAsync({ currentPin: values.currentPin, newPin: values.newPin });
      toast({ title: 'PIN changed successfully', variant: 'success' });
      reset();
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
          <Button type="submit" loading={changePin.isPending} className="w-full sm:w-auto sm:self-start">
            Change PIN
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function SettingsContent() {
  return (
    <div className="flex flex-col gap-6">
      <SetPinSection />
      <ChangePinSection />
    </div>
  );
}
