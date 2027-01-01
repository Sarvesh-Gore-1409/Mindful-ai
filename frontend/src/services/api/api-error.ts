import axios, { AxiosHeaders, type AxiosResponse } from 'axios';
import { z } from 'zod';

export const requestIdSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/);

export function responseRequestId(headers: AxiosResponse['headers']): string | undefined {
  const value =
    headers instanceof AxiosHeaders
      ? headers.get('X-Request-ID')
      : Object.entries(headers).find(([key]) => key.toLowerCase() === 'x-request-id')?.[1];
  return requestIdSchema.safeParse(value).data;
}

const statusMessages: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Authentication is required to access this resource.',
  403: 'Access to this service is restricted.',
  404: 'The requested resource was not found.',
  405: 'This request method is unsupported.',
  409: 'This request conflicts with existing data.',
  429: 'Too many requests. Please wait and try again.',
  500: 'The server encountered an error. Please try again later.',
  503: 'The service is temporarily unavailable. Please try again.',
};

const errorEnvelope = z.object({
  success: z.literal(false),
  errorCode: z.string().regex(/^[A-Z][A-Z0-9_]{0,47}$/),
  requestId: requestIdSchema,
});

export class ApiError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly requestId?: string;
  readonly durationMs?: number;

  constructor(
    message: string,
    code: string,
    status?: number,
    requestId?: string,
    durationMs?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.durationMs = durationMs;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error)) return new ApiError('The request was canceled.', 'CANCELED');
  if (!axios.isAxiosError(error))
    return new ApiError('An unexpected error occurred.', 'CLIENT_ERROR');
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ApiError('Request timed out. Please try again.', 'TIMEOUT');
  }
  const response = error.response;
  if (!response) {
    return new ApiError(
      'Unable to reach MindfulStep AI services. Check your connection.',
      'NETWORK_ERROR',
    );
  }
  const body = errorEnvelope.safeParse(response.data);
  const header = responseRequestId(response.headers);
  return new ApiError(
    statusMessages[response.status] ?? 'The request failed. Please try again.',
    body.data?.errorCode ?? 'HTTP_ERROR',
    response.status,
    header ?? body.data?.requestId,
  );
}
