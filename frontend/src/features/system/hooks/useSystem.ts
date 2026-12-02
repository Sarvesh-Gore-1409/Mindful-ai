import { useQuery } from '@tanstack/react-query';
import { getSystemReadiness, getSystemInfo } from '@/services/api/system.api';

export const readinessKey = ['system', 'readiness'] as const;
export const infoKey = ['system', 'info'] as const;

export function useSystemReadiness(enabled = false) {
  return useQuery({
    queryKey: readinessKey,
    queryFn: ({ signal }) => getSystemReadiness(signal),
    enabled,
  });
}

export function useSystemInfo() {
  return useQuery({
    queryKey: infoKey,
    queryFn: ({ signal }) => getSystemInfo(signal),
    enabled: false,
  });
}
