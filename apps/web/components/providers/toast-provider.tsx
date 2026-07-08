'use client';

/**
 * ToastProvider — re-exports the ToastContextProvider from the ui/toast component.
 * Placed in layout.tsx to make useToast() available app-wide.
 */
export { ToastContextProvider as ToastProvider } from '@/components/ui/toast';
