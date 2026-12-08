import { useQuery } from '@tanstack/react-query';
import {
  getAiInfo,
  getAiStatus,
  getSystemReadiness,
  getSystemInfo,
} from '@/services/api/system.api';

export const readinessKey = ['system', 'readiness'] as const;
export const infoKey = ['system', 'info'] as const;
export const aiStatusKey = ['system', 'ai-status'] as const;
export const aiInfoKey = ['system', 'ai-info'] as const;

export function useAiStatus() {
  return useQuery({
    queryKey: aiStatusKey,
    queryFn: ({ signal }) => getAiStatus(signal),
    enabled: false,
  });
}

export function useAiInfo() {
  return useQuery({
    queryKey: aiInfoKey,
    queryFn: ({ signal }) => getAiInfo(signal),
    enabled: false,
  });
}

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
