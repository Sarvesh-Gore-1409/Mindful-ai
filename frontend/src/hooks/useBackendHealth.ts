import { useQuery } from '@tanstack/react-query';
import { getBackendHealth } from '@/services/api/health.service';

export function useBackendHealth(enabled = false) {
  return useQuery({
    queryKey: ['backend', 'health'],
    queryFn: ({ signal }) => getBackendHealth(signal),
    enabled,
    retry: false,
  });
}
