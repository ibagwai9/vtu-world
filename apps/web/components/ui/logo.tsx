'use client';

/**
 * Logo — brand mark + wordmark.
 * The wordmark follows the request host (ZenVTU or EliteVTU).
 *
 * Usage:
 *   <Logo />                  → icon + wordmark, default size
 *   <Logo iconOnly />         → icon square only
 *   <Logo size="lg" />        → larger variant
 *   <Logo onDark />           → white wordmark (for colored backgrounds)
 */

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useBrand } from '@/components/providers/brand-provider';

interface LogoProps {
  /** Show only the icon, no wordmark */
  iconOnly?: boolean;
  /** White text wordmark — use on dark/colored backgrounds */
  onDark?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  sm: { icon: 28, text: 'text-sm' },
  md: { icon: 36, text: 'text-base' },
  lg: { icon: 44, text: 'text-lg' },
  xl: { icon: 72, text: 'text-2xl' },
};

export function Logo({ iconOnly = false, onDark = false, size = 'md', className }: LogoProps) {
  const { icon: iconSize, text: textSize } = sizes[size];
  const brand = useBrand();

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {/* Icon mark — exact brand image, do not redraw */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/zenvtu-mark.png"
        alt=""
        width={iconSize}
        height={iconSize}
        aria-hidden="true"
        style={{ flexShrink: 0, display: 'block' }}
      />

      {/* Wordmark */}
      {!iconOnly && (
        <span
          className={cn('font-bold tracking-tight leading-none', textSize)}
          style={{
            fontFamily: 'var(--font-family-display)',
            color: onDark ? '#ffffff' : 'var(--color-text)',
          }}
        >
          {brand.name}
        </span>
      )}
    </div>
  );
}
