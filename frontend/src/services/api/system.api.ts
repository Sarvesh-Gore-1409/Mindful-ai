import type { output, ZodType } from 'zod';
import { aiInfo, aiStatus, health, info, readiness } from '@/features/system/schemas/system';
import { env } from '@/config/env';
import type { ApiResult } from '@/types/api.types';
import { ApiError, normalizeApiError, responseRequestId } from './api-error';
import { apiClient } from './client';

async function check<T>(
  path: string,
  schema: ZodType<ApiResult<T>['body']>,
  signal?: AbortSignal,
  failureStatuses: readonly number[] = [],
  timeout?: number,
): Promise<ApiResult<T>> {
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  const response = await apiClient
    .get<unknown>(path, {
      signal,
      timeout,
      validateStatus: (status) => status === 200 || failureStatuses.includes(status),
    })
    .catch((error: unknown) => {
      const apiError = normalizeApiError(error);
      throw new ApiError(
        apiError.message,
        apiError.code,
        apiError.status,
        apiError.requestId,
        elapsed(),
      );
    });
  const id = responseRequestId(response.headers);
  const parsed = schema.safeParse(response.data);
  if (
    !parsed.success ||
    parsed.data.success !== (response.status === 200) ||
    (id !== undefined && parsed.data.requestId !== id)
  ) {
    throw new ApiError(
      'The service returned an invalid response.',
      'INVALID_RESPONSE',
      response.status,
      id,
      elapsed(),
    );
  }
  return { body: parsed.data, httpStatus: response.status, durationMs: elapsed() };
}

export const getBackendHealth = (signal?: AbortSignal) => check('/health', health, signal);
export const getSystemReadiness = (signal?: AbortSignal) =>
  check<output<typeof readiness>['data']>('/system/readiness', readiness, signal, [503]);
export const getSystemInfo = (signal?: AbortSignal) => check('/system/info', info, signal);

const aiFailureStatuses = [502, 503, 504];
const aiDiagnosticTimeout = Math.max(env.apiTimeout, 15_000);

export const getAiStatus = (signal?: AbortSignal) =>
  check<output<typeof aiStatus>['data']>(
    '/ai/status',
    aiStatus,
    signal,
    aiFailureStatuses,
    aiDiagnosticTimeout,
  );
export const getAiInfo = (signal?: AbortSignal) =>
  check<output<typeof aiInfo>['data']>(
    '/ai/info',
    aiInfo,
    signal,
    aiFailureStatuses,
    aiDiagnosticTimeout,
  );
