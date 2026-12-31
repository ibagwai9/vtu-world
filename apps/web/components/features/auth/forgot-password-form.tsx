/**
 * ForgotPasswordForm — auth feature component
 * Step 1: enter phone → request OTP
 * Step 2: enter OTP (hands off to /otp page with purpose=reset_password)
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
import { useToast } from '@/components/ui/toast';
import { useRequestOtp } from '@/lib/hooks/use-auth';

// ── Schema ────────────────────────────────────────────────────────────────────

const PHONE_REGEX = /^(\+234|0)[789][01]\d{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const schema = z.object({
  identifier: z
    .string()
    .min(1, 'Phone number or email is required')
    .refine(
      (v) => PHONE_REGEX.test(v.trim()) || EMAIL_REGEX.test(v.trim()),
      'Enter a valid Nigerian phone number or email address',
    ),
});

type FormValues = z.infer<typeof schema>;

// ── Component ─────────────────────────────────────────────────────────────────

export function ForgotPasswordForm() {
  const router = useRouter();
  const { toast } = useToast();
  const requestOtpMutation = useRequestOtp();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '' },
  });

  async function onSubmit(values: FormValues) {
    const identifier = values.identifier.trim();
    const target = identifier.includes('@')
      ? { email: identifier }
      : { phone: identifier };
    try {
      await requestOtpMutation.mutateAsync({
        ...target,
        purpose: 'reset_password',
      });
      // Send to OTP page for verification
      router.push(
        `/otp?phone=${encodeURIComponent(identifier)}&purpose=reset_password`
      );
    } catch (err) {
      toast({
        title: 'Failed to send reset code',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-4"
      noValidate
    >
      <Input
        label="Phone number or email"
        type="text"
        inputMode="email"
        autoComplete="username"
        placeholder="0801 234 5678 or you@example.com"
        helperText="We'll send a 6-digit reset code to this phone or email"
        startAdornment={<Phone className="h-4 w-4" aria-hidden="true" />}
        error={errors.identifier?.message}
        {...register('identifier')}
      />

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        loading={requestOtpMutation.isPending}
      >
        Send reset code
      </Button>

      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Remembered it?{' '}
        <a href="/login" className="text-[var(--color-primary)] font-medium hover:underline">
          Back to sign in
        </a>
      </p>
    </form>
  );
}
