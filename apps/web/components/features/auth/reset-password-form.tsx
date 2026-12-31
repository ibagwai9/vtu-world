/**
 * ResetPasswordForm — set a new password after OTP verification.
 * Reads phone from URL and the reset token from sessionStorage.
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useResetPassword } from '@/lib/hooks/use-auth';

const schema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const resetMutation = useResetPassword();
  const [showPassword, setShowPassword] = React.useState(false);
  const [resetToken, setResetToken] = React.useState<string | null>(null);
  const [checked, setChecked] = React.useState(false);

  const phone = searchParams.get('phone') ?? '';

  React.useEffect(() => {
    setResetToken(sessionStorage.getItem('zenvtu_reset_token'));
    setChecked(true);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  async function onSubmit(values: FormValues) {
    if (!phone || !resetToken) {
      toast({
        title: 'Reset session expired',
        description: 'Please request a new reset code.',
        variant: 'danger',
      });
      return;
    }
    try {
      await resetMutation.mutateAsync({
        ...(phone.includes('@') ? { email: phone } : { phone }),
        resetToken,
        password: values.password,
      });
      sessionStorage.removeItem('zenvtu_reset_token');
      toast({
        title: 'Password updated',
        description: 'Sign in with your new password.',
        variant: 'success',
      });
      router.replace('/login');
    } catch (err) {
      toast({
        title: 'Could not reset password',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  if (checked && (!phone || !resetToken)) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <p className="text-[var(--font-size-sm)] text-[var(--color-muted)]">
          Your reset session is missing or expired. Request a new code to continue.
        </p>
        <Button size="lg" className="w-full" onClick={() => router.replace('/forgot-password')}>
          Request a new code
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <Input
        label="New password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="At least 8 characters"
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
              : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        }
        error={errors.password?.message}
        {...register('password')}
      />

      <Input
        label="Confirm new password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="Re-enter your new password"
        startAdornment={<Lock className="h-4 w-4" aria-hidden="true" />}
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        loading={resetMutation.isPending}
      >
        Set new password
      </Button>

      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        <a href="/login" className="text-[var(--color-primary)] font-medium hover:underline">
          Back to sign in
        </a>
      </p>
    </form>
  );
}
