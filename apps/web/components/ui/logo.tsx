/**
 * Logo — VTU Platform brand mark + wordmark
 *
 * Usage:
 *   <Logo />                  → icon + wordmark, default size
 *   <Logo iconOnly />         → icon square only
 *   <Logo size="lg" />        → larger variant
 *   <Logo onDark />           → white wordmark (for colored backgrounds)
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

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

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {/* Icon mark */}
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        {/* Rounded square background */}
        <rect width="40" height="40" rx="10" fill="var(--color-primary)" />

        {/* Lightning bolt / VTU mark — stylised "V" with upward zap tail */}
        {/* Left arm of V */}
        <path
          d="M10 11 L19 29 L20 26"
          stroke="white"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Right arm of V */}
        <path
          d="M30 11 L21 29 L20 26"
          stroke="white"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Accent dot under the V */}
        <circle cx="20" cy="32" r="1.8" fill="var(--color-accent)" />
      </svg>

      {/* Wordmark */}
      {!iconOnly && (
        <span
          className={cn('font-bold tracking-tight leading-none', textSize)}
          style={{
            fontFamily: 'var(--font-family-display)',
            color: onDark ? '#ffffff' : 'var(--color-text)',
          }}
        >
          VTU<span style={{ color: 'var(--color-primary)', opacity: onDark ? 0.85 : 1 }}>Pay</span>
        </span>
      )}
    </div>
  );
}
