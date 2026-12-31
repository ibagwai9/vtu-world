/**
 * LoginForm — auth feature component
 * xs (360px): single-column, full-width stacked fields
 * lg (768px+): same layout, max-w constrained by AuthLayout
 *
 * Uses react-hook-form + zod for validation.
 * Calls useLogin() mutation from lib/hooks/use-auth.ts.
 */

'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Phone, Lock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useLogin } from '@/lib/hooks/use-auth';
import { safeUuid } from '@/lib/uuid';

// ── Validation schema ─────────────────────────────────────────────────────────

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
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type FormValues = z.infer<typeof schema>;

// ── Component ─────────────────────────────────────────────────────────────────

export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const loginMutation = useLogin();
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  });

  async function onSubmit(values: FormValues) {
    const identifier = values.identifier.trim();
    const isEmail = identifier.includes('@');
    try {
      await loginMutation.mutateAsync({
        ...(isEmail ? { email: identifier } : { phone: identifier }),
        password: values.password,
        deviceId: getOrCreateDeviceId(),
      });
      router.replace('/dashboard');
    } catch (err) {
      toast({
        title: 'Login failed',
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
        startAdornment={<Phone className="h-4 w-4" aria-hidden="true" />}
        error={errors.identifier?.message}
        {...register('identifier')}
      />

      <Input
        label="Password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        placeholder="••••••••"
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

      <div className="flex justify-end">
        <a
          href="/forgot-password"
          className="text-[var(--font-size-sm)] text-[var(--color-primary)] hover:underline"
        >
          Forgot password?
        </a>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full mt-2"
        loading={loginMutation.isPending}
      >
        Sign in
      </Button>

      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Don&apos;t have an account?{' '}
        <a href="/register" className="text-[var(--color-primary)] font-medium hover:underline">
          Create one
        </a>
      </p>
    </form>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Stable device ID persisted in localStorage */
function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr';
  const key = 'vtu_device_id';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = safeUuid();
  localStorage.setItem(key, id);
  return id;
}
