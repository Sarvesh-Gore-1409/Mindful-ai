import { QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/services/api/api-error';

const transientStatuses = new Set([502, 503, 504]);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 300_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: (failureCount, error) => {
          const apiError = error as Partial<ApiError>;
          if (failureCount !== 0 || apiError.name !== 'ApiError') return false;
          return (
            apiError.code === 'NETWORK_ERROR' ||
            apiError.code === 'TIMEOUT' ||
            (apiError.code !== 'INVALID_RESPONSE' && transientStatuses.has(apiError.status ?? 0))
          );
        },
      },
      mutations: { retry: false },
    },
  });
}
