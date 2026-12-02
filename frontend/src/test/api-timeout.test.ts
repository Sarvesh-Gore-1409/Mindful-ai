/// <reference types="node" />
// @vitest-environment node
import { createServer } from 'node:http';
import { once } from 'node:events';
import { expect, it } from 'vitest';
import { createQueryClient } from '@/lib/query-client';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';

it('times out a stalled HTTP connection and limits query retries', async () => {
  const server = createServer(() => {
    // Deliberately leave the connection open without responding.
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP address');

  try {
    await expect(
      apiClient.get('/health', {
        baseURL: 'http://127.0.0.1:' + address.port,
        timeout: 100,
        adapter: 'http',
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }

  const retry = createQueryClient().getDefaultOptions().queries?.retry;
  if (typeof retry !== 'function') throw new Error('Expected an explicit retry policy');
  expect(retry(0, new ApiError('Timed out', 'TIMEOUT'))).toBe(true);
  expect(retry(1, new ApiError('Timed out', 'TIMEOUT'))).toBe(false);
  expect(retry(0, new ApiError('Invalid response', 'INVALID_RESPONSE', 503))).toBe(false);
  expect(retry(0, new ApiError('Forbidden', 'FORBIDDEN', 403))).toBe(false);
});
