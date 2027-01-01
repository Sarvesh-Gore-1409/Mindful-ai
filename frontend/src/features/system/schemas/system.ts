import { z } from 'zod';
import { requestIdSchema } from '@/services/api/api-error';

export const envelope = {
  message: z.string().min(1),
  timestamp: z.iso.datetime(),
  requestId: requestIdSchema,
};

export const health = z.object({
  ...envelope,
  success: z.literal(true),
  data: z.object({
    application: z.string(),
    service: z.string(),
    status: z.literal('UP'),
    version: z.string(),
  }),
});

export const info = z.object({
  ...envelope,
  success: z.literal(true),
  data: z.object({
    applicationName: z.string(),
    apiVersion: z.literal('v1'),
    status: z.literal('AVAILABLE'),
  }),
});

const aiFailure = z.object({
  ...envelope,
  success: z.literal(false),
  errorCode: z.enum([
    'AI_SERVICE_DISABLED',
    'AI_SERVICE_NOT_CONFIGURED',
    'AI_SERVICE_UNAVAILABLE',
    'AI_SERVICE_TIMEOUT',
    'AI_SERVICE_INVALID_RESPONSE',
    'AI_SERVICE_AUTH_REJECTED',
  ]),
  data: z.null(),
});

export const aiStatus = z.discriminatedUnion('success', [
  z.object({
    ...envelope,
    success: z.literal(true),
    data: health.shape.data.extend({ service: z.literal('ai-service') }),
  }),
  aiFailure,
]);

export const aiInfo = z.discriminatedUnion('success', [
  z.object({
    ...envelope,
    success: z.literal(true),
    data: z.object({
      serviceName: z.string().min(1),
      version: z.string().min(1),
      environment: z.enum(['development', 'test', 'staging', 'production']),
      apiVersion: z.literal('v1'),
      status: z.literal('AVAILABLE'),
    }),
  }),
  aiFailure,
]);

export const readiness = z.discriminatedUnion('success', [
  z.object({
    ...envelope,
    success: z.literal(true),
    data: z.object({
      application: z.literal('UP'),
      database: z.literal('UP'),
      status: z.literal('READY'),
    }),
  }),
  z.object({
    ...envelope,
    success: z.literal(false),
    errorCode: z.literal('DATABASE_UNAVAILABLE'),
    data: z.object({
      application: z.literal('UP'),
      database: z.enum(['DOWN', 'UNKNOWN']),
      status: z.literal('NOT_READY'),
    }),
  }),
]);
