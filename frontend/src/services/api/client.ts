import axios, { AxiosError } from 'axios';
import { env } from '@/config/env';
import type { ApiError } from '@/types/api.types';

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Authentication is required to access this resource.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'This request conflicts with existing data.',
  429: 'Too many requests. Please wait and try again.',
  500: 'An internal server error occurred. Please try again later.',
  503: 'The service is temporarily unavailable. Please try again later.',
};

export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ message?: string }>;
    if (axiosErr.code === 'ECONNABORTED') {
      return { message: 'Request timed out. Please try again.', code: 'TIMEOUT' };
    }
    if (!axiosErr.response) {
      return {
        message: 'Unable to reach the server. Check your network connection.',
        code: 'NETWORK_ERROR',
      };
    }
    const status = axiosErr.response.status;
    return {
      status,
      message: STATUS_MESSAGES[status] ?? 'An unexpected error occurred.',
      code: axiosErr.code,
    };
  }

  if (error instanceof Error) {
    return { message: error.message || 'An unexpected error occurred.', code: 'CLIENT_ERROR' };
  }

  return { message: 'An unexpected error occurred.', code: 'UNKNOWN_ERROR' };
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeout,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  withCredentials: false,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
