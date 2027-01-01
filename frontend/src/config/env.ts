import { z } from 'zod';

const envSchema = z
  .object({
    VITE_APP_NAME: z.string().trim().min(1).default('MindfulStep AI'),
    VITE_APP_VERSION: z.string().trim().min(1).default('0.1.0'),
    VITE_APP_ENV: z.enum(['development', 'test', 'production']).default('development'),
    VITE_API_BASE_URL: z
      .url({ protocol: /^https?$/ })
      .refine((value) => {
        const url = new URL(value);
        return !url.username && !url.password && !url.search && !url.hash;
      }, 'VITE_API_BASE_URL must omit credentials, query parameters and fragments')
      .optional(),
    VITE_ENABLE_INTEGRATION_DIAGNOSTICS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    VITE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).optional(),
    VITE_API_TIMEOUT: z.coerce
      .number()
      .int()
      .min(1000, 'VITE_API_TIMEOUT must be at least 1000 ms')
      .max(60000, 'VITE_API_TIMEOUT must not exceed 60000 ms')
      .default(10000),
  })
  .superRefine((data, ctx) => {
    if (data.VITE_APP_ENV === 'production' && !data.VITE_API_BASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['VITE_API_BASE_URL'],
        message: 'VITE_API_BASE_URL is required in production',
      });
    }
  });

export interface AppEnv {
  appName: string;
  appVersion: string;
  appEnv: 'development' | 'test' | 'production';
  apiBaseUrl: string;
  apiTimeout: number;
  enableDiagnostics: boolean;
}

export function parseEnv(rawEnv: Record<string, unknown>): AppEnv {
  const parsed = envSchema.parse(rawEnv);
  return {
    appName: parsed.VITE_APP_NAME,
    appVersion: parsed.VITE_APP_VERSION,
    appEnv: parsed.VITE_APP_ENV,
    apiBaseUrl: parsed.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
    apiTimeout: parsed.VITE_API_TIMEOUT_MS ?? parsed.VITE_API_TIMEOUT,
    enableDiagnostics: parsed.VITE_ENABLE_INTEGRATION_DIAGNOSTICS,
  };
}

export const env: AppEnv = parseEnv({
  VITE_APP_ENV: import.meta.env.PROD
    ? 'production'
    : import.meta.env.MODE === 'test'
      ? 'test'
      : 'development',
  ...import.meta.env,
});

export const diagnosticsEnabled =
  import.meta.env.DEV && env.appEnv === 'development' && env.enableDiagnostics;
