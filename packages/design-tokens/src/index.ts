/**
 * @vtu/design-tokens
 *
 * Default design token values — the canonical source of truth.
 * These match tokens.css exactly so the server can validate
 * that admin-submitted theme overrides maintain WCAG AA compliance.
 *
 * Usage in server-side theme validation and in Storybook.
 */

export const DEFAULT_TOKENS = {
  '--color-primary':           '#0F6E5C',
  '--color-secondary':         '#0B3B33',
  '--color-accent':            '#F2B705',
  '--color-success':           '#1E9E5A',
  '--color-danger':            '#DC2626',
  '--color-warning':           '#D97706',
  '--color-info':              '#2563EB',
  '--color-bg':                '#F7F9F8',
  '--color-surface':           '#FFFFFF',
  '--color-surface-2':         '#EEF2F1',
  '--color-border':            '#E4E8E7',
  '--color-border-strong':     '#C8D0CE',
  '--color-text':              '#111827',
  '--color-text-sub':          '#374151',
  '--color-muted':             '#6B7280',
  '--color-muted-2':           '#9CA3AF',
  '--color-text-on-primary':   '#FFFFFF',
  '--color-text-on-accent':    '#0B3B33',

  '--font-family-base':        "'Inter', system-ui, -apple-system, sans-serif",
  '--font-family-display':     "'Manrope', system-ui, -apple-system, sans-serif",

  '--radius-xs':               '4px',
  '--radius-sm':               '8px',
  '--radius-md':               '14px',
  '--radius-lg':               '22px',
  '--radius-xl':               '32px',
  '--radius-full':             '9999px',
  '--radius-button':           'var(--radius-md)',
  '--radius-card':             'var(--radius-lg)',
  '--radius-input':            'var(--radius-sm)',
  '--radius-badge':            'var(--radius-full)',
  '--radius-sheet':            'var(--radius-xl)',
} as const;

export type TokenKey = keyof typeof DEFAULT_TOKENS;

/** Required tokens that every theme MUST define */
export const REQUIRED_TOKENS: TokenKey[] = [
  '--color-primary',
  '--color-secondary',
  '--color-accent',
  '--color-bg',
  '--color-surface',
  '--color-text',
];

/** Validate that a submitted token map has all required tokens */
export function validateTokens(tokens: Record<string, string>): {
  valid: boolean;
  missing: string[];
} {
  const missing = REQUIRED_TOKENS.filter((key) => !tokens[key]);
  return { valid: missing.length === 0, missing };
}

/** Generate a CSS :root { ... } string from a token map */
export function tokensToRootCss(tokens: Record<string, string>): string {
  const entries = Object.entries(tokens)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');
  return `:root {\n${entries}\n}`;
}
