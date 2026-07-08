'use client';

/**
 * DropdownMenu — lightweight accessible dropdown built without Radix/shadcn.
 *
 * Uses a click-outside + Escape-key pattern. Positions the panel below the
 * trigger (align="end" puts the right edge flush with the trigger).
 *
 * All colours reference CSS variables — never hardcoded.
 *
 * Usage:
 *   <DropdownMenu trigger={<button>Open</button>} align="end">
 *     <DropdownMenuItem icon={<User />} onClick={...}>Profile</DropdownMenuItem>
 *     <DropdownMenuSeparator />
 *     <DropdownMenuItem icon={<LogOut />} onClick={...} variant="danger">Log out</DropdownMenuItem>
 *   </DropdownMenu>
 */

import {
  useRef,
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import { cn } from '@/lib/utils';

// ── Context ───────────────────────────────────────────────────────────────────

interface DropdownCtx {
  close: () => void;
}
const DropdownContext = createContext<DropdownCtx>({ close: () => {} });

// ── DropdownMenu ──────────────────────────────────────────────────────────────

interface DropdownMenuProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  className?: string;
}

export function DropdownMenu({
  trigger,
  children,
  align = 'end',
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, close]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, close]);

  return (
    <DropdownContext.Provider value={{ close }}>
      <div ref={containerRef} className={cn('relative inline-flex', className)}>
        {/* Trigger wrapper — forwards click to the child */}
        <div
          onClick={toggle}
          onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
          }}
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={open}
          className="cursor-pointer outline-none"
        >
          {trigger}
        </div>

        {/* Panel */}
        {open && (
          <div
            role="menu"
            aria-orientation="vertical"
            className={cn(
              'absolute top-full mt-2 z-[var(--z-modal)]',
              'min-w-[11rem] rounded-[var(--radius-md)]',
              'bg-[var(--color-surface)] border border-[var(--color-border)]',
              'shadow-[0_8px_24px_var(--color-shadow)]',
              'py-1 animate-in fade-in slide-in-from-top-2 duration-[var(--duration-fast)]',
              align === 'end' ? 'right-0' : 'left-0',
            )}
          >
            {children}
          </div>
        )}
      </div>
    </DropdownContext.Provider>
  );
}

// ── DropdownMenuItem ──────────────────────────────────────────────────────────

interface DropdownMenuItemProps {
  children: ReactNode;
  onClick?: () => void;
  icon?: ReactNode;
  variant?: 'default' | 'danger';
  href?: string;
  className?: string;
}

export function DropdownMenuItem({
  children,
  onClick,
  icon,
  variant = 'default',
  href,
  className,
}: DropdownMenuItemProps) {
  const { close } = useContext(DropdownContext);

  const handleClick = () => {
    onClick?.();
    close();
  };

  const base = cn(
    'flex w-full items-center gap-2.5 px-3 py-2 text-sm',
    'cursor-pointer select-none outline-none',
    'transition-colors duration-[var(--duration-fast)]',
    'focus-visible:bg-[var(--color-surface-2)]',
    variant === 'danger'
      ? 'text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10'
      : 'text-[var(--color-text)] hover:bg-[var(--color-surface-2)]',
    className,
  );

  if (href) {
    return (
      <a href={href} role="menuitem" className={base} onClick={close}>
        {icon && <span className="size-4 shrink-0 opacity-70">{icon}</span>}
        {children}
      </a>
    );
  }

  return (
    <button
      type="button"
      role="menuitem"
      className={base}
      onClick={handleClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } }}
    >
      {icon && <span className="size-4 shrink-0 opacity-70">{icon}</span>}
      {children}
    </button>
  );
}

// ── DropdownMenuSeparator ─────────────────────────────────────────────────────

export function DropdownMenuSeparator() {
  return (
    <div
      role="separator"
      className="my-1 h-px bg-[var(--color-border)]"
    />
  );
}

// ── DropdownMenuLabel ─────────────────────────────────────────────────────────

export function DropdownMenuLabel({ children }: { children: ReactNode }) {
  return (
    <div className="px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider select-none">
      {children}
    </div>
  );
}
