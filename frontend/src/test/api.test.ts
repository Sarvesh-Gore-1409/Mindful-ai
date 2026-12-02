import { AxiosError, AxiosHeaders, CanceledError, type AxiosAdapter } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, normalizeApiError } from '@/services/api/client';
import { getBackendHealth, getSystemReadiness } from '@/services/api/system.api';

const body = {
  success: true,
  message: 'Backend is operational',
  data: { application: 'MindfulStep AI', service: 'Backend', status: 'UP', version: '0.1.0' },
  timestamp: '2026-12-01T12:00:00Z',
  requestId: 'service-id',
};

afterEach(() => vi.restoreAllMocks());

describe('API client and system service', () => {
  it('configures the base URL, timeout, and anonymous requests', () => {
    expect(apiClient.defaults.baseURL).toBe('http://localhost:8080/api/v1');
    expect(apiClient.defaults.timeout).toBe(10000);
    expect(apiClient.defaults.withCredentials).toBe(false);
  });

  it('adds a correlation ID without a default content type on GET', async () => {
    const adapter: AxiosAdapter = async (config) => {
      expect(config.headers.get('X-Request-ID')).toMatch(/^[a-f0-9-]{36}$/);
      expect(config.headers.has('Content-Type')).toBe(false);
      return { config, data: body, headers: {}, status: 200, statusText: 'OK' };
    };
    await apiClient.get('/health', { adapter });
  });

  it('classifies timeout, network and canceled requests', () => {
    expect(normalizeApiError(new AxiosError('timeout', 'ECONNABORTED')).code).toBe('TIMEOUT');
    expect(normalizeApiError(new AxiosError('network', 'ERR_NETWORK')).code).toBe('NETWORK_ERROR');
    expect(normalizeApiError(new CanceledError()).code).toBe('CANCELED');
  });

  it('normalizes HTTP errors without exposing server internals', () => {
    const error = new AxiosError('Service Unavailable', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 503,
      statusText: 'Service Unavailable',
      headers: new AxiosHeaders({ 'X-Request-ID': 'server-id' }),
      config: { headers: new AxiosHeaders() },
      data: { message: 'Internal SQL trace' },
    });
    expect(normalizeApiError(error)).toMatchObject({
      status: 503,
      requestId: 'server-id',
      code: 'HTTP_ERROR',
      message: 'The service is temporarily unavailable. Please try again.',
    });
  });

  it('validates and returns the health envelope and request metadata', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: body,
      status: 200,
      headers: { 'x-request-id': body.requestId },
    });
    await expect(getBackendHealth()).resolves.toMatchObject({
      body,
      httpStatus: 200,
      durationMs: expect.any(Number),
    });
  });

  it.each([
    { unexpected: true },
    { ...body, requestId: undefined },
    { ...body, data: { ...body.data, status: 'DOWN' } },
    { ...body, requestId: 'mismatched' },
  ])('rejects malformed or uncorrelated health payloads', async (data) => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data,
      status: 200,
      headers: { 'x-request-id': body.requestId },
    });
    await expect(getBackendHealth()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    });
  });

  it('returns a typed database failure when the backend responds with 503', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      status: 503,
      headers: {},
      data: {
        ...body,
        success: false,
        errorCode: 'DATABASE_UNAVAILABLE',
        data: {
          application: 'UP',
          database: 'DOWN',
          status: 'NOT_READY',
        },
      },
    });
    await expect(getSystemReadiness()).resolves.toMatchObject({
      httpStatus: 503,
      body: { data: { database: 'DOWN' } },
    });
  });

  it('preserves request cancellation through Axios', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(getBackendHealth(controller.signal)).rejects.toMatchObject({ code: 'CANCELED' });
  });
});
