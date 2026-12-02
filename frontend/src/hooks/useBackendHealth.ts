import { useQuery } from '@tanstack/react-query';
import { getBackendHealth } from '@/services/api/health.service';

export const healthKey = ['system', 'health'] as const;

export function useBackendHealth(enabled = false) {
  return useQuery({
    queryKey: healthKey,
    queryFn: ({ signal }) => getBackendHealth(signal),
    enabled,
  });
}
