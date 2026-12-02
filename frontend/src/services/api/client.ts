import axios from 'axios';
import { env } from '@/config/env';
import { normalizeApiError } from './api-error';

export { normalizeApiError } from './api-error';

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeout,
  headers: { Accept: 'application/json' },
  withCredentials: false,
  allowAbsoluteUrls: false,
});

apiClient.interceptors.request.use((config) => {
  const id = globalThis.crypto?.randomUUID?.();
  if (id) config.headers.set('X-Request-ID', id, false);
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeApiError(error)),
);
