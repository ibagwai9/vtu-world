/**
 * Input — form input atom
 * Supports left/right adornments, error state, helper text.
 * All tokens from CSS variables.
 */

'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Text/icon to render before the input value */
  startAdornment?: React.ReactNode;
  /** Text/icon to render after the input value */
  endAdornment?: React.ReactNode;
  /** Error message — renders below input in red */
  error?: string | undefined;
  /** Helper text — renders below input in muted color */
  helperText?: string | undefined;
  /** Label rendered above input */
  label?: string | undefined;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, startAdornment, endAdornment, error, helperText, label, id, ...props }, ref) => {
    // useId must be called unconditionally — use provided id if given, otherwise generated one
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[var(--font-size-sm)] font-medium text-[var(--color-text-sub)]"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {startAdornment && (
            <span className="absolute left-3 flex items-center text-[var(--color-muted)] pointer-events-none">
              {startAdornment}
            </span>
          )}

          <input
            id={inputId}
            ref={ref}
            type={type}
            className={cn(
              'w-full h-11 bg-[var(--color-surface)] text-[var(--color-text)]',
              'border border-[var(--color-border)] rounded-[var(--radius-input)]',
              'text-[var(--font-size-base)] placeholder:text-[var(--color-muted)]',
              'px-3 py-2',
              'transition-colors duration-[var(--duration-fast)]',
              'focus-visible:outline-none focus-visible:ring-[var(--focus-ring-width)]',
              'focus-visible:ring-[var(--color-primary)] focus-visible:border-[var(--color-primary)]',
              'disabled:cursor-not-allowed disabled:opacity-50',
              startAdornment && 'pl-9',
              endAdornment && 'pr-9',
              error && 'border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]',
              className
            )}
            aria-invalid={!!error}
            aria-describedby={
              error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
            }
            {...props}
          />

          {endAdornment && (
            <span className="absolute right-3 flex items-center text-[var(--color-muted)]">
              {endAdornment}
            </span>
          )}
        </div>

        {error && (
          <p
            id={`${inputId}-error`}
            role="alert"
            className="text-[var(--font-size-xs)] text-[var(--color-danger)]"
          >
            {error}
          </p>
        )}

        {!error && helperText && (
          <p
            id={`${inputId}-helper`}
            className="text-[var(--font-size-xs)] text-[var(--color-muted)]"
          >
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export { Input };
