import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { watchAnalyticsWrites } from '@/features/analytics/analytics-api';
import { apiClient } from '@/services/api/client';

describe('Analytics refresh', () => {
  const cache = new QueryClient();
  const key = ['analytics', 'member@example.test', 'daily', 'UTC'];
  afterEach(() => cache.clear());

  async function write(url: string, data: object) {
    await apiClient.post(url, {}, {
      adapter: async (config) => ({ config, data, status: 200, statusText: 'OK', headers: {} }),
    });
  }

  it('invalidates cached periods after recorded activities and completed timers', async () => {
    cache.setQueryData(key, { focusMinutes: 0 });
    const stop = watchAnalyticsWrites(cache);
    try {
      await write('/auth/rewards/timer', { success: true, data: { completed: false } });
      expect(cache.getQueryState(key)?.isInvalidated).toBe(false);
      await write('/auth/rewards/timer', { success: true, data: { completed: true } });
      expect(cache.getQueryState(key)?.isInvalidated).toBe(true);

      cache.setQueryData(key, { focusMinutes: 15 });
      await write('/roadmap/concepts/example/progress', { success: true });
      expect(cache.getQueryState(key)?.isInvalidated).toBe(true);
    } finally {
      stop();
    }
  });
});
