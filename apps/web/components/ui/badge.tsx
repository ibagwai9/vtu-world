/**
 * Badge — inline label atom
 * Variants: default | success | danger | warning | info | accent | muted
 */

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  [
    'inline-flex items-center gap-1',
    'rounded-[var(--radius-badge)]',
    'px-2.5 py-0.5',
    'text-[var(--font-size-xs)] font-medium leading-none',
    'whitespace-nowrap',
  ],
  {
    variants: {
      variant: {
        default: 'bg-[var(--color-surface-2)] text-[var(--color-text-sub)]',
        success: 'bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)]',
        danger:  'bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)]',
        warning: 'bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]',
        info:    'bg-[color-mix(in_srgb,var(--color-info)_15%,transparent)] text-[var(--color-info)]',
        accent:  'bg-[color-mix(in_srgb,var(--color-accent)_20%,transparent)] text-[var(--color-text-on-accent)]',
        muted:   'bg-transparent text-[var(--color-muted)] border border-[var(--color-border)]',
        primary: 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
