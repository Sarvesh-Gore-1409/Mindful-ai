import { z } from 'zod';

const envSchema = z
  .object({
    VITE_APP_NAME: z.string().trim().min(1).default('MindfulStep AI'),
    VITE_APP_VERSION: z.string().trim().min(1).default('0.1.0'),
    VITE_APP_ENV: z.enum(['development', 'test', 'production']).default('development'),
    VITE_API_BASE_URL: z.string().trim().url('VITE_API_BASE_URL must be a valid URL').optional(),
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
}

export function parseEnv(rawEnv: Record<string, unknown>): AppEnv {
  const parsed = envSchema.parse(rawEnv);
  return {
    appName: parsed.VITE_APP_NAME,
    appVersion: parsed.VITE_APP_VERSION,
    appEnv: parsed.VITE_APP_ENV,
    apiBaseUrl: parsed.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
    apiTimeout: parsed.VITE_API_TIMEOUT,
  };
}

export const env: AppEnv = parseEnv(import.meta.env as Record<string, unknown>);
