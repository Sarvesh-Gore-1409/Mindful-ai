import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/config/env';

describe('parseEnv', () => {
  it('accepts valid development configuration with defaults', () => {
    const result = parseEnv({
      VITE_APP_NAME: 'MindfulStep AI',
      VITE_APP_VERSION: '0.1.0',
      VITE_APP_ENV: 'development',
    });

    expect(result.appName).toBe('MindfulStep AI');
    expect(result.apiBaseUrl).toBe('http://localhost:8080/api/v1');
    expect(result.apiTimeout).toBe(10000);
  });

  it('rejects invalid API URLs', () => {
    expect(() =>
      parseEnv({
        VITE_API_BASE_URL: 'not-a-valid-url',
      }),
    ).toThrow();
  });

  it('rejects out-of-range timeout values', () => {
    expect(() =>
      parseEnv({
        VITE_API_TIMEOUT: '100',
      }),
    ).toThrow();
  });

  it('requires VITE_API_BASE_URL in production', () => {
    expect(() =>
      parseEnv({
        VITE_APP_ENV: 'production',
      }),
    ).toThrow(/VITE_API_BASE_URL is required in production/);
  });
});
