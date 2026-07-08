/**
 * PinModal — 6-digit PIN confirmation dialog
 * Used by all purchase forms before submitting.
 */

'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PIN_LENGTH = 4;

interface PinModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (pin: string) => void;
  loading?: boolean;
  /** Summary line shown above pin pad e.g. "₦500 to 0801 234 5678" */
  summary?: string | undefined;
}

export function PinModal({
  open,
  onClose,
  onConfirm,
  loading = false,
  summary,
}: PinModalProps) {
  const [digits, setDigits] = React.useState<string[]>(Array(PIN_LENGTH).fill(''));
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  // Reset and focus on open
  React.useEffect(() => {
    if (open) {
      setDigits(Array(PIN_LENGTH).fill(''));
      const t = setTimeout(() => inputRefs.current[0]?.focus(), 80);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  function handleChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handleConfirm() {
    const pin = digits.join('');
    if (pin.length === PIN_LENGTH) onConfirm(pin);
  }

  const pin = digits.join('');

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enter your PIN</DialogTitle>
          {summary && <DialogDescription>{summary}</DialogDescription>}
        </DialogHeader>

        <div className="flex flex-col gap-6 mt-4">
          {/* PIN digit inputs */}
          <div
            className="flex gap-3 justify-center"
            role="group"
            aria-label="4-digit transaction PIN"
          >
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="password"
                inputMode="numeric"
                pattern="\d*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                aria-label={`PIN digit ${i + 1} of ${PIN_LENGTH}`}
                className={cn(
                  'w-11 h-14 text-center text-[var(--font-size-xl)] font-bold',
                  'bg-[var(--color-surface)] text-[var(--color-text)]',
                  'border-2 rounded-[var(--radius-sm)]',
                  'transition-colors duration-[var(--duration-fast)]',
                  'focus-visible:outline-none',
                  digit
                    ? 'border-[var(--color-primary)]'
                    : 'border-[var(--color-border)]',
                  'focus:border-[var(--color-primary)]'
                )}
              />
            ))}
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              size="lg"
              className="flex-1"
              disabled={pin.length < PIN_LENGTH}
              loading={loading}
              onClick={handleConfirm}
            >
              Confirm
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
