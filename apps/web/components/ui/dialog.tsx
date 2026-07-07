/**
 * Dialog — modal overlay atom
 * Built on @radix-ui/react-dialog.
 * Used by FundWalletModal and any confirmation dialogs.
 */

'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-[var(--z-overlay)] bg-black/60 backdrop-blur-sm',
      'data-[state=open]:animate-in data-[state=open]:fade-in-0',
      'data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // Mobile: bottom sheet style
        'fixed bottom-0 left-0 right-0 z-[var(--z-modal)]',
        'bg-[var(--color-surface)] rounded-t-[var(--radius-sheet)]',
        'p-6 w-full max-h-[90dvh] overflow-y-auto',
        'shadow-[var(--shadow-xl)]',
        // Desktop: centered dialog
        'lg:inset-auto lg:left-1/2 lg:top-1/2',
        'lg:-translate-x-1/2 lg:-translate-y-1/2',
        'lg:rounded-[var(--radius-lg)] lg:max-w-md lg:max-h-[85vh]',
        // Animations
        'data-[state=open]:animate-in',
        'data-[state=open]:slide-in-from-bottom lg:data-[state=open]:slide-in-from-bottom-0',
        'lg:data-[state=open]:fade-in-0 lg:data-[state=open]:zoom-in-95',
        'data-[state=closed]:animate-out',
        'data-[state=closed]:slide-out-to-bottom lg:data-[state=closed]:slide-out-to-bottom-0',
        'lg:data-[state=closed]:fade-out-0 lg:data-[state=closed]:zoom-out-95',
        'duration-[var(--duration-moderate)]',
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        className={cn(
          'absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]',
          'transition-opacity'
        )}
        aria-label="Close dialog"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col gap-1.5 pb-4 pr-6', className)}
    {...props}
  />
);
DialogHeader.displayName = 'DialogHeader';

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      'font-display text-[var(--font-size-xl)] font-bold text-[var(--color-text)]',
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-[var(--font-size-sm)] text-[var(--color-muted)]', className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
};
