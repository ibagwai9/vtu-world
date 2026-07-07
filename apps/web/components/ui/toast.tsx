/**
 * Toast provider + hook
 * Built on @radix-ui/react-toast.
 * Usage:
 *   const { toast } = useToast();
 *   toast({ title: 'Done!', variant: 'success' });
 *
 * Place <Toaster /> once in root layout.
 */

'use client';

import * as React from 'react';
import * as ToastPrimitives from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Provider ──────────────────────────────────────────────────────────────────

const ToastProvider = ToastPrimitives.Provider;
const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    className={cn(
      'fixed bottom-4 right-4 z-[var(--z-toast)] flex max-h-screen flex-col gap-2',
      'w-[calc(100vw-2rem)] max-w-sm',
      'lg:bottom-6 lg:right-6',
      className
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitives.Viewport.displayName;

// ── Variants ──────────────────────────────────────────────────────────────────

const toastVariants = cva(
  [
    'group relative flex w-full items-start gap-3 overflow-hidden',
    'rounded-[var(--radius-md)] p-4',
    'shadow-[var(--shadow-lg)]',
    'border border-[var(--color-border)]',
    'bg-[var(--color-surface)]',
    'transition-all duration-[var(--duration-moderate)]',
    'data-[swipe=cancel]:translate-x-0',
    'data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=end]:opacity-0',
    'data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)]',
    'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-4',
    'data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right-full data-[state=closed]:opacity-0',
  ],
  {
    variants: {
      variant: {
        default: '',
        success: 'border-l-4 border-l-[var(--color-success)]',
        danger:  'border-l-4 border-l-[var(--color-danger)]',
        warning: 'border-l-4 border-l-[var(--color-warning)]',
        info:    'border-l-4 border-l-[var(--color-info)]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

// ── Toast ─────────────────────────────────────────────────────────────────────

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> &
    VariantProps<typeof toastVariants>
>(({ className, variant, ...props }, ref) => (
  <ToastPrimitives.Root
    ref={ref}
    className={cn(toastVariants({ variant }), className)}
    {...props}
  />
));
Toast.displayName = ToastPrimitives.Root.displayName;

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn('text-[var(--font-size-sm)] font-semibold text-[var(--color-text)]', className)}
    {...props}
  />
));
ToastTitle.displayName = ToastPrimitives.Title.displayName;

const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn('text-[var(--font-size-xs)] text-[var(--color-muted)]', className)}
    {...props}
  />
));
ToastDescription.displayName = ToastPrimitives.Description.displayName;

const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Close
    ref={ref}
    className={cn(
      'ml-auto shrink-0 rounded-sm opacity-70 hover:opacity-100',
      'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]',
      className
    )}
    aria-label="Close notification"
    {...props}
  >
    <X className="h-4 w-4" aria-hidden="true" />
  </ToastPrimitives.Close>
));
ToastClose.displayName = ToastPrimitives.Close.displayName;

// ── useToast hook ─────────────────────────────────────────────────────────────

type ToastOptions = {
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  duration?: number;
};

type ToastState = ToastOptions & { id: string; open: boolean };

const ToastContext = React.createContext<{
  toast: (opts: ToastOptions) => void;
} | null>(null);

export function ToastContextProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastState[]>([]);

  const toast = React.useCallback((opts: ToastOptions) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...opts, id, open: true }]);
  }, []);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, open: false } : t))
    );
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      <ToastProvider>
        {children}
        {toasts.map((t) => (
          <Toast
            key={t.id}
            variant={t.variant}
            open={t.open}
            duration={t.duration ?? 4000}
            onOpenChange={(open) => { if (!open) dismiss(t.id); }}
          >
            <div className="flex flex-1 flex-col gap-1">
              <ToastTitle>{t.title}</ToastTitle>
              {t.description && <ToastDescription>{t.description}</ToastDescription>}
            </div>
            <ToastClose />
          </Toast>
        ))}
        <ToastViewport />
      </ToastProvider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastContextProvider>');
  return ctx;
}

export { Toast, ToastTitle, ToastDescription, ToastClose, ToastViewport, ToastProvider };
