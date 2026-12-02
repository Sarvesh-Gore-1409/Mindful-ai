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

  it('rejects protocols, credentials, and invalid diagnostics flags', () => {
    for (const url of [
      'ftp://localhost/api/v1',
      'https://user:pass@localhost/api/v1',
      'https://localhost/api/v1?secret=1',
    ]) {
      expect(() => parseEnv({ VITE_API_BASE_URL: url })).toThrow();
    }
    expect(() => parseEnv({ VITE_ENABLE_INTEGRATION_DIAGNOSTICS: 'yes' })).toThrow();
    expect(
      parseEnv({ VITE_ENABLE_INTEGRATION_DIAGNOSTICS: 'false', VITE_API_TIMEOUT_MS: '4500' }),
    ).toMatchObject({ enableDiagnostics: false, apiTimeout: 4500 });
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
