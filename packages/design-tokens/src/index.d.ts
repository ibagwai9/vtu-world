/**
 * @vtu/design-tokens
 *
 * Default design token values — the canonical source of truth.
 * These match tokens.css exactly so the server can validate
 * that admin-submitted theme overrides maintain WCAG AA compliance.
 *
 * Usage in server-side theme validation and in Storybook.
 */
export declare const DEFAULT_TOKENS: {
    readonly '--color-primary': "#0F6E5C";
    readonly '--color-secondary': "#0B3B33";
    readonly '--color-accent': "#F2B705";
    readonly '--color-success': "#1E9E5A";
    readonly '--color-danger': "#DC2626";
    readonly '--color-warning': "#D97706";
    readonly '--color-info': "#2563EB";
    readonly '--color-bg': "#F7F9F8";
    readonly '--color-surface': "#FFFFFF";
    readonly '--color-surface-2': "#EEF2F1";
    readonly '--color-border': "#E4E8E7";
    readonly '--color-border-strong': "#C8D0CE";
    readonly '--color-text': "#111827";
    readonly '--color-text-sub': "#374151";
    readonly '--color-muted': "#6B7280";
    readonly '--color-muted-2': "#9CA3AF";
    readonly '--color-text-on-primary': "#FFFFFF";
    readonly '--color-text-on-accent': "#0B3B33";
    readonly '--font-family-base': "'Inter', system-ui, -apple-system, sans-serif";
    readonly '--font-family-display': "'Manrope', system-ui, -apple-system, sans-serif";
    readonly '--radius-xs': "4px";
    readonly '--radius-sm': "8px";
    readonly '--radius-md': "14px";
    readonly '--radius-lg': "22px";
    readonly '--radius-xl': "32px";
    readonly '--radius-full': "9999px";
    readonly '--radius-button': "var(--radius-md)";
    readonly '--radius-card': "var(--radius-lg)";
    readonly '--radius-input': "var(--radius-sm)";
    readonly '--radius-badge': "var(--radius-full)";
    readonly '--radius-sheet': "var(--radius-xl)";
};
export type TokenKey = keyof typeof DEFAULT_TOKENS;
/** Required tokens that every theme MUST define */
export declare const REQUIRED_TOKENS: TokenKey[];
/** Validate that a submitted token map has all required tokens */
export declare function validateTokens(tokens: Record<string, string>): {
    valid: boolean;
    missing: string[];
};
/** Generate a CSS :root { ... } string from a token map */
export declare function tokensToRootCss(tokens: Record<string, string>): string;
//# sourceMappingURL=index.d.ts.map