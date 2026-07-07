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

const schema = z.object({
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^(\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number'),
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
    defaultValues: { phone: '' },
  });

  async function onSubmit(values: FormValues) {
    try {
      await requestOtpMutation.mutateAsync({
        phone: values.phone,
        purpose: 'reset_password',
      });
      // Send to OTP page for verification
      router.push(
        `/otp?phone=${encodeURIComponent(values.phone)}&purpose=reset_password`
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
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0801 234 5678"
        helperText="We'll send a 6-digit reset code to this number"
        startAdornment={<Phone className="h-4 w-4" aria-hidden="true" />}
        error={errors.phone?.message}
        {...register('phone')}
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
