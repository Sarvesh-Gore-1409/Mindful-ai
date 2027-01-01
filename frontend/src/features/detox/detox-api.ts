import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/config/env';
import { writeWithSession } from '@/features/auth/account-api';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';

const minutes = z.number().nonnegative();
const plan = z.object({
  targets: z.tuple([minutes, minutes, minutes]),
  startDate: z.iso.date(),
  week: z.number().int().positive(),
  paused: z.boolean(),
  completed: z.boolean(),
});
const status = z.object({
  monitoring: z.boolean(),
  timezone: z.string(),
  baselineMinutes: minutes.nullish(),
  observedDays: z.number().int().nonnegative(),
  proposedTargets: z.array(minutes).max(3).default([]),
  plan: plan.nullish(),
  today: z.object({
    targetMinutes: minutes.nullish(),
    actualMinutes: minutes.nullish(),
    remainingMinutes: minutes.nullish(),
  }),
  weeks: z.array(
    z.object({
      week: z.number().int().positive(),
      targetMinutes: minutes,
      reportedDays: z.number().int().nonnegative(),
      daysWithinTarget: z.number().int().nonnegative(),
      actualMinutes: minutes,
    }),
  ),
  suggestion: z.string().nullish(),
  distractionHours: z.array(z.string()),
  learningCompletions: z.number().int().nonnegative(),
});
const advice = z.object({ suggestion: z.string(), source: z.enum(['gemini', 'rules']) });

const envelope = z.object({ success: z.literal(true), data: z.unknown() });

function unwrap<T extends z.ZodType>(schema: T, payload: unknown): z.infer<T> {
  const response = envelope.safeParse(payload);
  const parsed = schema.safeParse(response.success ? response.data.data : undefined);
  if (!parsed.success)
    throw new ApiError('Digital detox returned an invalid response.', 'INVALID_RESPONSE');
  return parsed.data;
}

export function useDetox(owner: string) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const key = ['detox', owner, timezone];
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      unwrap(
        status,
        (
          await apiClient.get<unknown>('/detox', {
            params: { timezone },
            signal,
            withCredentials: true,
          })
        ).data,
      ),
    staleTime: 30_000,
    refetchInterval: 60_000,
    meta: { suppressErrorToast: true },
  });
  const update = useMutation({
    mutationFn: async (change: { targets: number[] } | { paused: boolean }) => {
      const response =
        'targets' in change
          ? await writeWithSession('/detox/approve', { ...change, timezone, accountEmail: owner })
          : await writeWithSession('/detox/plan', { ...change, accountEmail: owner }, 'PATCH');
      return unwrap(status, response.data);
    },
    onMutate: async () => cache.cancelQueries({ queryKey: key }),
    onSuccess: (data) => cache.setQueryData(key, data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void cache.invalidateQueries({ queryKey: key });
    },
  });
  const suggest = useMutation({
    mutationFn: async () =>
      unwrap(
        advice,
        (
          await writeWithSession(
            '/detox/suggestion',
            { timezone, accountEmail: owner, shareWithAi: true },
            'POST',
            Math.max(env.apiTimeout, 20_000),
          )
        ).data,
      ),
  });
  return { query, update, suggest };
}
