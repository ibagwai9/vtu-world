/**
 * OtpForm — auth feature component
 * Reads phone + purpose from URL search params.
 * 6-digit OTP input with auto-advance between cells.
 * Includes resend timer.
 */

'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useVerifyOtp, useRequestOtp } from '@/lib/hooks/use-auth';
import { cn } from '@/lib/utils';

const OTP_LENGTH = 6;

// ── Component ─────────────────────────────────────────────────────────────────

export function OtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const identifier = searchParams.get('phone') ?? '';
  const isEmail = identifier.includes('@');
  const target = isEmail ? { email: identifier } : { phone: identifier };
  const purpose = (searchParams.get('purpose') as 'register' | 'login' | 'reset_password') ?? 'register';

  const verifyMutation = useVerifyOtp();
  const requestMutation = useRequestOtp();

  const [digits, setDigits] = React.useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [resendSeconds, setResendSeconds] = React.useState(60);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  // Countdown timer for resend
  React.useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  function handleChange(index: number, value: string) {
    // Accept only digit
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);

    // Auto-advance to next cell
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all filled
    if (digit && next.every(Boolean)) {
      void handleSubmit(next.join(''));
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((c, i) => { next[i] = c; });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    if (pasted.length === OTP_LENGTH) {
      void handleSubmit(pasted);
    }
  }

  async function handleSubmit(code: string) {
    try {
      const result = await verifyMutation.mutateAsync({ ...target, code, purpose });

      if (purpose === 'reset_password') {
        const resetToken = 'resetToken' in result ? result.resetToken : undefined;
        if (!resetToken) {
          throw new Error('Could not start password reset. Please request a new code.');
        }
        // Pass the short-lived reset token to the reset page via session storage
        sessionStorage.setItem('zenvtu_reset_token', resetToken);
        router.push(`/reset-password?phone=${encodeURIComponent(identifier)}`);
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      toast({
        title: 'Invalid code',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
      // Clear inputs on error
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    }
  }

  async function handleResend() {
    try {
      await requestMutation.mutateAsync({ ...target, purpose });
      setResendSeconds(60);
      toast({ title: 'Code resent', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to resend',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'danger',
      });
    }
  }

  const code = digits.join('');
  const isComplete = code.length === OTP_LENGTH;

  return (
    <div className="flex flex-col gap-6">
      {/* Phone display */}
      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Code sent to <span className="font-semibold text-[var(--color-text)]">{identifier}</span>
      </p>

      {/* OTP digit inputs */}
      <div
        className="flex gap-2 justify-center"
        role="group"
        aria-label="One-time password"
      >
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            pattern="\d*"
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={i === 0 ? handlePaste : undefined}
            aria-label={`Digit ${i + 1} of ${OTP_LENGTH}`}
            className={cn(
              'w-11 h-14 text-center text-[var(--font-size-xl)] font-bold',
              'bg-[var(--color-surface)] text-[var(--color-text)]',
              'border-2 rounded-[var(--radius-sm)]',
              'transition-colors duration-[var(--duration-fast)]',
              'focus-visible:outline-none',
              digit
                ? 'border-[var(--color-primary)]'
                : 'border-[var(--color-border)]',
              'focus:border-[var(--color-primary)]',
              // Extra touch target on mobile
              'lg:w-12 lg:h-16'
            )}
          />
        ))}
      </div>

      {/* Submit button */}
      <Button
        size="lg"
        className="w-full"
        disabled={!isComplete}
        loading={verifyMutation.isPending}
        onClick={() => handleSubmit(code)}
      >
        Verify
      </Button>

      {/* Resend */}
      <p className="text-center text-[var(--font-size-sm)] text-[var(--color-muted)]">
        Didn&apos;t receive a code?{' '}
        {resendSeconds > 0 ? (
          <span>Resend in {resendSeconds}s</span>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={requestMutation.isPending}
            className="text-[var(--color-primary)] font-medium hover:underline disabled:opacity-50"
          >
            {requestMutation.isPending ? 'Sending…' : 'Resend code'}
          </button>
        )}
      </p>
    </div>
  );
}
