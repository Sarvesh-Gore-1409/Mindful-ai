import { z } from 'zod';
import { apiClient } from '@/services/api/client';
import type { ApiResponse, BackendHealthData } from '@/types/api.types';

const backendHealthResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.object({
    application: z.string(),
    service: z.string(),
    status: z.string(),
    version: z.string(),
  }),
  timestamp: z.string(),
});

export async function getBackendHealth(signal?: AbortSignal): Promise<BackendHealthData> {
  const response = await apiClient.get<ApiResponse<BackendHealthData>>('/health', { signal });
  const parsed = backendHealthResponseSchema.safeParse(response.data);
  if (!parsed.success) {
    throw new Error('Invalid health response format received from backend');
  }
  return parsed.data.data;
}
