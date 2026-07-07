'use client';

/**
 * QueryProvider
 *
 * Wraps the app in a TanStack Query client.
 * ReactQueryDevtools is included only in development builds.
 */

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Do not retry on 4xx errors — only on network failures / 5xx
        retry: (failureCount, error) => {
          if (error instanceof Error && error.message.includes('40')) return false;
          return failureCount < 2;
        },
        staleTime: 60_000, // 1 min default
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  // Create client inside useState so each server render gets a fresh instance
  // while browser gets a stable singleton across re-renders.
  const [queryClient] = useState<QueryClient>(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      )}
    </QueryClientProvider>
  );
}
