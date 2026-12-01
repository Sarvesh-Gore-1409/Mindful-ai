import { QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/types/api.types';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409]);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 300_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const apiError = error as Partial<ApiError> | null;
          if (apiError?.status && NON_RETRYABLE_STATUSES.has(apiError.status)) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}
