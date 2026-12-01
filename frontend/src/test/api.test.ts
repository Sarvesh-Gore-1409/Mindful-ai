import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, normalizeApiError } from '@/services/api/client';
import { getBackendHealth } from '@/services/api/health.service';

describe('API client and Health service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('configures expected baseURL and headers', () => {
    expect(apiClient.defaults.baseURL).toBe('http://localhost:8080/api/v1');
    expect(apiClient.defaults.timeout).toBe(10000);
    expect(apiClient.defaults.withCredentials).toBe(false);
  });

  it('normalizes network and timeout errors safely', () => {
    const timeoutErr = new AxiosError('timeout', 'ECONNABORTED');
    expect(normalizeApiError(timeoutErr)).toEqual({
      message: 'Request timed out. Please try again.',
      code: 'TIMEOUT',
    });

    const networkErr = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(normalizeApiError(networkErr)).toEqual({
      message: 'Unable to reach the server. Check your network connection.',
      code: 'NETWORK_ERROR',
    });
  });

  it('normalizes HTTP 503 status errors without exposing server internals', () => {
    const err = new AxiosError('Service Unavailable', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 503,
      statusText: 'Service Unavailable',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data: { message: 'Internal SQL trace' },
    });

    expect(normalizeApiError(err)).toEqual({
      status: 503,
      message: 'The service is temporarily unavailable. Please try again later.',
      code: 'ERR_BAD_RESPONSE',
    });
  });

  it('extracts response.data.data in getBackendHealth', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'MindfulStep AI backend is running',
        data: {
          application: 'MindfulStep AI',
          service: 'Backend',
          status: 'UP',
          version: '0.1.0',
        },
        timestamp: '2026-12-01T12:00:00Z',
      },
    });

    const health = await getBackendHealth();

    expect(getSpy).toHaveBeenCalledWith('/health', { signal: undefined });
    expect(health).toEqual({
      application: 'MindfulStep AI',
      service: 'Backend',
      status: 'UP',
      version: '0.1.0',
    });
  });

  it('throws on invalid backend health payload', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { unexpected: true },
    });

    await expect(getBackendHealth()).rejects.toThrow(
      'Invalid health response format received from backend',
    );
  });
});
