/**
 * ResetPinModal — "Forgot PIN?" flow for a signed-in user.
 * Step 1: send a phone OTP to the user's own number.
 * Step 2: verify the OTP to get a short-lived reset token.
 * Step 3: set a new 4-digit PIN with that token.
 */

'use client';

import * as React from 'react';
import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { VerifyPinResetResponse } from '@vtu/shared-types';

interface ResetPinModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 'request' | 'otp' | 'pin';

export function ResetPinModal({ open, onClose }: ResetPinModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const phone = useAuthStore((s) => s.user?.phone ?? '');
  const email = useAuthStore((s) => s.user?.email ?? '');
  const [channel, setChannel] = React.useState<'sms' | 'email'>('sms');
  const [step, setStep] = React.useState<Step>('request');
  const [code, setCode] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [confirmPin, setConfirmPin] = React.useState('');
  const [showPin, setShowPin] = React.useState(false);
  const [pinResetToken, setPinResetToken] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setStep('request');
      setChannel('sms');
      setCode('');
      setPin('');
      setConfirmPin('');
      setShowPin(false);
      setPinResetToken(null);
      setFormError(null);
    }
  }, [open]);

  const target = channel === 'email' ? email : phone;

  const requestMutation = useMutation({
    mutationFn: async (selected: 'sms' | 'email') => {
      const res = await apiClient.post<{ message: string }>('/auth/pin/reset/request', {
        channel: selected,
      });
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
    onSuccess(_data, selected) {
      setFormError(null);
      setStep('otp');
      toast({
        title: 'Code sent',
        description:
          selected === 'email'
            ? `Check the email sent to ${email}.`
            : `Check the SMS sent to ${phone}.`,
        variant: 'success',
      });
    },
    onError(err) {
      setFormError(err instanceof Error ? err.message : 'Could not send code');
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (otpCode: string) => {
      const res = await apiClient.post<VerifyPinResetResponse>('/auth/pin/reset/verify', {
        code: otpCode,
      });
      if (res.error || !res.data?.pinResetToken) {
        throw new Error(res.error?.message ?? 'Could not verify code');
      }
      return res.data.pinResetToken;
    },
    onSuccess(token) {
      setFormError(null);
      setPinResetToken(token);
      setStep('pin');
    },
    onError(err) {
      setFormError(err instanceof Error ? err.message : 'Could not verify code');
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{ message: string }>('/auth/pin/reset', {
        pinResetToken,
        pin,
      });
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
    onSuccess() {
      void queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      toast({ title: 'PIN updated', description: 'Use your new 4-digit PIN for purchases.', variant: 'success' });
      onClose();
    },
    onError(err) {
      setFormError(err instanceof Error ? err.message : 'Could not reset PIN');
    },
  });

  function handleVerify() {
    if (!/^\d{6}$/.test(code)) {
      setFormError('Enter the 6-digit code');
      return;
    }
    setFormError(null);
    verifyMutation.mutate(code);
  }

  function handleReset() {
    if (!/^\d{4}$/.test(pin)) {
      setFormError('PIN must be exactly 4 digits');
      return;
    }
    if (pin !== confirmPin) {
      setFormError('PINs do not match');
      return;
    }
    setFormError(null);
    resetMutation.mutate();
  }

  const busy = requestMutation.isPending || verifyMutation.isPending || resetMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Forgot PIN?</DialogTitle>
          <DialogDescription>
            {step === 'request' && `We will send a 6-digit code to ${target || 'your phone number'}.`}
            {step === 'otp' && `Enter the 6-digit code sent to ${target}.`}
            {step === 'pin' && 'Enter your new 4-digit PIN.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 mt-2">
          {step === 'request' && (
            <>
              <div className="flex items-center gap-2 min-w-0 rounded-[var(--radius-sm)] bg-[var(--color-surface-2)] p-3">
                <KeyRound className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
                  For your safety, the code goes only to the phone number or verified email on your account.
                </p>
              </div>
              {email && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
                    Send the code to
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setChannel('sms')}
                      className={`rounded-[var(--radius-sm)] border px-3 py-2 text-left text-[var(--font-size-xs)] transition-colors ${
                        channel === 'sms'
                          ? 'border-[var(--color-primary)] text-[var(--color-text)]'
                          : 'border-[var(--color-border)] text-[var(--color-muted)]'
                      }`}
                    >
                      <span className="block font-semibold">SMS</span>
                      <span className="block truncate">{phone}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('email')}
                      className={`rounded-[var(--radius-sm)] border px-3 py-2 text-left text-[var(--font-size-xs)] transition-colors ${
                        channel === 'email'
                          ? 'border-[var(--color-primary)] text-[var(--color-text)]'
                          : 'border-[var(--color-border)] text-[var(--color-muted)]'
                      }`}
                    >
                      <span className="block font-semibold">Email</span>
                      <span className="block truncate">{email}</span>
                    </button>
                  </div>
                </div>
              )}
              <Button
                type="button"
                size="lg"
                className="w-full"
                loading={requestMutation.isPending}
                onClick={() => requestMutation.mutate(channel)}
              >
                Send code
              </Button>
            </>
          )}

          {step === 'otp' && (
            <>
              <Input
                label="6-digit code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button
                type="button"
                size="lg"
                className="w-full"
                loading={verifyMutation.isPending}
                disabled={code.length !== 6}
                onClick={handleVerify}
              >
                Verify code
              </Button>
              <button
                type="button"
                className="text-[var(--font-size-sm)] font-medium text-[var(--color-primary)] hover:underline self-center"
                disabled={requestMutation.isPending}
                onClick={() => requestMutation.mutate(channel)}
              >
                Resend code
              </button>
            </>
          )}

          {step === 'pin' && (
            <>
              <Input
                label="New PIN"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                startAdornment={<Lock className="h-4 w-4" aria-hidden="true" />}
                endAdornment={
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                    onClick={() => setShowPin((v) => !v)}
                    className="text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
                  >
                    {showPin
                      ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                      : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                }
              />
              <Input
                label="Confirm new PIN"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="••••"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <Button
                type="button"
                size="lg"
                className="w-full"
                loading={resetMutation.isPending}
                disabled={pin.length !== 4 || confirmPin.length !== 4}
                onClick={handleReset}
              >
                Set new PIN
              </Button>
            </>
          )}

          {formError && (
            <p role="alert" className="text-[var(--font-size-sm)] text-[var(--color-danger)]">
              {formError}
            </p>
          )}

          <Button type="button" variant="secondary" size="lg" className="w-full" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
