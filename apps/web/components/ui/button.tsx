/**
 * Button — primary UI atom
 * Uses CSS variable tokens only. Never hardcoded colors/radii.
 * Variants: primary | secondary | ghost | danger | accent
 * Sizes: sm | md | lg
 */

'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  // Base — shared across all variants
  [
    'inline-flex items-center justify-center gap-2',
    'font-medium leading-none whitespace-nowrap',
    'transition-all duration-[var(--duration-normal)] ease-[var(--ease-out)]',
    'rounded-[var(--radius-button)]',
    'focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[var(--focus-ring-color)]',
    'focus-visible:outline-offset-[var(--focus-ring-offset)]',
    'disabled:pointer-events-none disabled:opacity-50',
    'active:scale-[0.97]',
  ],
  {
    variants: {
      variant: {
        primary: [
          'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]',
          'shadow-[var(--shadow-primary)]',
          'hover:brightness-110',
        ],
        secondary: [
          'bg-[var(--color-surface-2)] text-[var(--color-text)]',
          'border border-[var(--color-border)]',
          'hover:bg-[var(--color-border)]',
        ],
        ghost: [
          'bg-transparent text-[var(--color-text)]',
          'hover:bg-[var(--color-surface-2)]',
        ],
        danger: [
          'bg-[var(--color-danger)] text-white',
          'hover:brightness-110',
        ],
        accent: [
          'bg-[var(--color-accent)] text-[var(--color-text-on-accent)]',
          'shadow-[var(--shadow-accent)]',
          'hover:brightness-105',
        ],
        outline: [
          'bg-transparent text-[var(--color-primary)]',
          'border border-[var(--color-primary)]',
          'hover:bg-[var(--color-primary)] hover:text-[var(--color-text-on-primary)]',
        ],
      },
      size: {
        sm: 'h-8 px-3 text-[var(--font-size-sm)]',
        md: 'h-11 px-5 text-[var(--font-size-base)]',
        lg: 'h-14 px-7 text-[var(--font-size-lg)]',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render as child component (Radix Slot pattern) */
  asChild?: boolean;
  /** Show loading spinner and disable interactions */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, children, disabled, ...props }, ref) => {
    // When asChild is true, Slot merges props onto the single child element.
    // Slot cannot handle multiple children (e.g. spinner + child), so we only
    // support loading spinner on the native <button> variant.
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size }), className)}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading}
        {...props}
      >
        {loading && (
          <svg
            className="animate-spin h-4 w-4 shrink-0"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12" cy="12" r="10"
              stroke="currentColor" strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };
