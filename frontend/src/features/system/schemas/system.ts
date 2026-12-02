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
