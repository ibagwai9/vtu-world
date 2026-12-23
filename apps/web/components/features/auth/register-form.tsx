/**
 * RegisterForm — auth feature component
 * On success: redirects to /otp?phone=... for OTP verification
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Phone, Lock, Tag } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { hasAuthTokens, useRegister } from '@/lib/hooks/use-auth';

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z
  .object({
    phone: z
      .string()
      .min(1, 'Phone number is required')
      .regex(/^(\+234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    referralCode: z.string().optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

// ── Component ─────────────────────────────────────────────────────────────────

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const registerMutation = useRegister();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      phone: '',
      password: '',
      confirmPassword: '',
      referralCode: searchParams.get('ref') ?? '',
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      const dto: { phone: string; password: string; referralCode?: string } = {
        phone: values.phone,
        password: values.password,
      };
      if (values.referralCode) dto.referralCode = values.referralCode;
      const result = await registerMutation.mutateAsync(dto);
      if (hasAuthTokens(result)) {
        // Development returns tokens directly — skip OTP and sign the user in.
        router.replace('/dashboard');
        return;
      }
      // Production: redirect to OTP verification for the registered phone
      router.push(`/otp?phone=${encodeURIComponent(values.phone)}&purpose=register`);
    } catch (err) {
      toast({
        title: 'Registration failed',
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
        startAdornment={<Phone className="h-4 w-4" aria-hidden="true" />}
        error={errors.phone?.message}
        {...register('phone')}
      />

      <Input
        label="Password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="Min. 8 characters, 1 uppercase, 1 number"
        startAdornment={<Lock className="h-4 w-4" aria-hidden="true" />}
        endAdornment={
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="p-1 text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {showPassword
              ? <EyeOff className="h-4 w-4" aria-hidden="true" />
              : <Eye className="h-4 w-4" aria-hidden="true" />
            }
          </button>
        }
        error={errors.password?.message}
        {...register('password')}
      />

      <Input
        label="Confirm password"
        type={showConfirm ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="Repeat your password"
        startAdornment={<Lock className="h-4 w-4" aria-hidden="true" />}
        endAdornment={
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={showConfirm ? 'Hide password' : 'Show password'}
            className="p-1 text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {showConfirm
              ? <EyeOff className="h-4 w-4" aria-hidden="true" />
              : <Eye className="h-4 w-4" aria-hidden="true" />
            }
          </button>
        }
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <Input
        label="Referral code (optional)"
        type="text"
        autoComplete="off"
        placeholder="e.g. JOHN123"
        startAdornment={<Tag className="h-4 w-4" aria-hidden="true" />}
        error={errors.referralCode?.message}
        {...register('referralCode')}
      />

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        loading={registerMutation.isPending}
      >
        Create account
      </Button>

      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Already have an account?{' '}
        <a href="/login" className="text-[var(--color-primary)] font-medium hover:underline">
          Sign in
        </a>
      </p>
    </form>
  );
}
