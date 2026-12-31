/**
 * ProfileContent — profile form + pending email verification + KYC tier badge
 * xs: stacked single-column
 * lg+: same, constrained by parent
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MailCheck, Shield, ShieldCheck, ShieldPlus, User } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/lib/hooks/use-auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { UpdateProfileDto, UserProfile, KycTier } from '@vtu/shared-types';

// ── KYC tier badge ────────────────────────────────────────────────────────────

const KYC_CONFIG: Record<KycTier, { label: string; description: string; icon: React.ReactNode; variant: 'muted' | 'info' | 'success' }> = {
  TIER0: {
    label: 'Tier 0',
    description: 'Phone verified only. Daily limit: ₦20,000.',
    icon: <Shield className="h-4 w-4" aria-hidden="true" />,
    variant: 'muted',
  },
  TIER1: {
    label: 'Tier 1',
    description: 'BVN verified. Daily limit: ₦100,000.',
    icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
    variant: 'info',
  },
  TIER2: {
    label: 'Tier 2',
    description: 'Full KYC. Daily limit: ₦1,000,000.',
    icon: <ShieldPlus className="h-4 w-4" aria-hidden="true" />,
    variant: 'success',
  },
};

function KycTierBadge({ tier }: { tier: KycTier }) {
  const config = KYC_CONFIG[tier];
  return (
    <Card variant="flat">
      <CardContent className="flex items-start gap-3 py-4 px-4">
        <span className="mt-0.5 text-[var(--color-primary)]">{config.icon}</span>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
              KYC Level
            </span>
            <Badge variant={config.variant}>{config.label}</Badge>
          </div>
          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            {config.description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Profile form ──────────────────────────────────────────────────────────────

const schema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z
    .string()
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email address'),
});

type FormValues = z.infer<typeof schema>;

function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dto: UpdateProfileDto) => {
      const res = await apiClient.patch<UserProfile>('/users/me', dto);
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Update failed');
      return res.data;
    },
    onSuccess(updated) {
      // Refresh auth store with updated profile (keep existing token)
      const { accessToken, setAuth } = useAuthStore.getState();
      setAuth(updated, accessToken ?? '');
      void queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
    },
  });
}

function useVerifyEmailChange() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (code: string) => {
      const res = await apiClient.post<UserProfile>('/users/me/email/verify', { code });
      if (res.error || !res.data) throw new Error(res.error?.message ?? 'Could not verify code');
      return res.data;
    },
    onSuccess(updated) {
      // Email is now active. Keep the existing session token.
      const { accessToken, setAuth } = useAuthStore.getState();
      setAuth(updated, accessToken ?? '');
      void queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
    },
  });
}

// ── Main component ────────────────────────────────────────────────────────────

export function ProfileContent() {
  const { user, isLoading } = useAuth();
  const updateProfile = useUpdateProfile();
  const verifyEmail = useVerifyEmailChange();
  const { toast } = useToast();
  const [code, setCode] = React.useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: {
      email: user?.email ?? '',
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
    },
  });

  if (isLoading || !user) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" className="text-[var(--color-primary)]" />
      </div>
    );
  }

  const pendingEmail = user.pendingEmail ?? null;

  async function onSubmit(values: FormValues) {
    // Strip undefined fields to satisfy exactOptionalPropertyTypes
    const dto: Record<string, string> = {};
    if (values.email) dto['email'] = values.email.trim();
    if (values.firstName) dto['firstName'] = values.firstName;
    if (values.lastName) dto['lastName'] = values.lastName;
    try {
      const updated = await updateProfile.mutateAsync(dto);
      if (updated.pendingEmail) {
        toast({
          title: 'Check your new email',
          description: `We sent a 6-digit code to ${updated.pendingEmail}. Confirm it to finish changing your email.`,
          variant: 'success',
        });
      } else {
        toast({ title: 'Profile updated', variant: 'success' });
      }
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  async function onVerifyEmail() {
    if (!/^\d{6}$/.test(code)) {
      toast({ title: 'Enter the 6-digit code', variant: 'danger' });
      return;
    }
    try {
      const updated = await verifyEmail.mutateAsync(code);
      setCode('');
      toast({
        title: 'Email updated',
        description: updated.email ? `Your email is now ${updated.email}.` : undefined,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not verify code',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  async function onResendEmail() {
    if (!pendingEmail) return;
    try {
      await updateProfile.mutateAsync({ email: pendingEmail });
      toast({
        title: 'Code resent',
        description: `We sent a new code to ${pendingEmail}.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not resend code',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Avatar + basic info */}
      <div className="flex items-center gap-4">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-primary)_15%,transparent)] text-[var(--color-primary)]"
          aria-hidden="true"
        >
          <User className="h-8 w-8" />
        </div>
        <div>
          <p className="font-semibold text-[var(--color-text)]">
            {[user.firstName, user.lastName].filter(Boolean).join(' ') || user.phone}
          </p>
          {user.firstName || user.lastName ? (
            <p className="text-[var(--font-size-sm)] text-[var(--color-text-sub)]">{user.phone}</p>
          ) : null}
          {user.email && (
            <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">{user.email}</p>
          )}
          <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
            Member since {new Date(user.createdAt).toLocaleDateString('en-NG', { year: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      {/* KYC tier */}
      <KycTierBadge tier={user.kycTier} />

      {/* Pending email change */}
      {pendingEmail && (
        <Card variant="flat">
          <CardContent className="flex flex-col gap-3 py-4 px-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-[var(--color-primary)]">
                <MailCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]">
                  Pending email: {pendingEmail}
                </p>
                <p className="text-[var(--font-size-xs)] text-[var(--color-muted)]">
                  We sent a 6-digit code to {pendingEmail}. Your current email
                  {user.email ? ` (${user.email})` : ''} stays active until you confirm the code.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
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
              </div>
              <Button
                type="button"
                size="lg"
                loading={verifyEmail.isPending}
                disabled={code.length !== 6}
                onClick={onVerifyEmail}
              >
                Verify email
              </Button>
            </div>
            <button
              type="button"
              onClick={onResendEmail}
              disabled={updateProfile.isPending}
              className="self-start text-[var(--font-size-sm)] font-medium text-[var(--color-primary)] hover:underline disabled:opacity-50"
            >
              {updateProfile.isPending ? 'Sending…' : 'Resend code'}
            </button>
          </CardContent>
        </Card>
      )}

      {/* Profile form */}
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <h2 className="text-[var(--font-size-base)] font-semibold text-[var(--color-text)]">
          Edit Profile
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            type="text"
            autoComplete="given-name"
            placeholder="Emeka"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last name"
            type="text"
            autoComplete="family-name"
            placeholder="Okonkwo"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <Input
          label="Email address"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="emeka@example.com"
          helperText={
            pendingEmail
              ? `Current email: ${user.email ?? 'none'}. Confirm the code sent to ${pendingEmail} to switch.`
              : 'A new email needs a code before it replaces your current email.'
          }
          error={errors.email?.message}
          {...register('email')}
        />

        {/* Phone (read-only) */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]">
            Phone number
          </span>
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2.5 text-[var(--font-size-sm)] text-[var(--color-muted)]">
            {user.phone}
            <span className="ml-2 text-[var(--font-size-xs)]">(cannot be changed)</span>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto sm:self-start"
          loading={updateProfile.isPending}
          disabled={!isDirty}
        >
          Save changes
        </Button>
      </form>
    </div>
  );
}
