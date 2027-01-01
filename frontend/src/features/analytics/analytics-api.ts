import { useQuery, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';

export const periods = ['daily', 'weekly', 'monthly'] as const;
export type AnalyticsPeriod = (typeof periods)[number];
const formatMinutes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const minuteLabel = (value: number | null) =>
  value == null ? 'No record' : `${formatMinutes.format(value)} min`;

const minutes = z.number().nonnegative();
const count = z.number().int().nonnegative();
const measured = minutes.nullish().transform((value) => value ?? null);
const optionalScore = z
  .number()
  .min(0)
  .max(100)
  .nullish()
  .transform((value) => value ?? null);
const totals = z.object({
  browserMinutes: measured,
  productiveMinutes: measured,
  recreationalMinutes: measured,
  learningMinutes: minutes,
  focusMinutes: minutes,
  reportedFocusMinutes: minutes.default(0),
  focusSessions: count,
  plannedTasks: count,
  completedTasks: count,
  skippedTasks: count,
  manualPhoneMinutes: measured,
  gameRounds: count,
  bestGameScore: measured,
  roadmapCompletions: count.default(0),
});

const response = z.object({
  success: z.literal(true),
  data: z.object({
    period: z.enum(periods),
    timezone: z.string(),
    from: z.iso.date(),
    through: z.iso.date(),
    totals,
    days: z.array(totals.extend({ date: z.iso.date() })),
    topWebsites: z.array(
      z.object({ domain: z.string(), category: z.string(), activeMilliseconds: minutes }),
    ),
    focusScore: z.object({
      value: optionalScore,
      components: z.array(
        z.object({
          label: z.string(),
          weight: minutes.max(100),
          percent: optionalScore,
          detail: z.string(),
        }),
      ),
    }),
    roadmap: z.object({ completed: count, total: count, completedInPeriod: count.default(0) }),
    detox: z.object({
      baselineMinutes: measured,
      currentAverageMinutes: measured,
      improvementPercent: z.number().nullish(),
      measuredDays: count,
    }),
    games: z
      .array(
        z.object({
          name: z.string(),
          rounds: count,
          bestScore: measured,
          correct: count.nullish(),
          answered: count.nullish(),
        }),
      )
      .default([]),
    report: z.object({
      achievements: z.array(z.string()),
      recommendations: z.array(z.string()),
      focusChangePercent: z.number().nullish(),
      learningChangePercent: z.number().nullish(),
      recreationReductionPercent: z.number().nullish(),
    }),
  }),
});

export type Analytics = z.infer<typeof response>['data'];

function isAnalyticsWrite(url: string, method: string) {
  return (
    method !== 'GET' &&
    /^(?:\/auth\/workspace\/(?:progress|games|timetable|dailyUsage|browsing|routine|profile)$|\/focus(?:\/|$)|\/rewards(?:\/|$)|\/gamification(?:\/|$)|\/activity\/(?:categories|history)$|\/detox\/(?:approve|plan)$|\/timetable$|\/timetable\/activities\/|\/career\/select$|\/roadmap(?:\/|$))/.test(
      url,
    )
  );
}

const finishedTimer = z.object({
  success: z.literal(true),
  data: z.object({ completed: z.literal(true) }),
});

export function watchAnalyticsWrites(cache: QueryClient) {
  const interceptor = apiClient.interceptors.response.use((result) => {
    const url = result.config.url ?? '';
    const method = result.config.method?.toUpperCase() ?? 'GET';
    if (isAnalyticsWrite(url, method) || (url === '/auth/rewards/timer' &&
          method === 'POST' && finishedTimer.safeParse(result.data).success)) {
      void cache.invalidateQueries({ queryKey: ['analytics'] });
    }
    return result;
  });
  return () => apiClient.interceptors.response.eject(interceptor);
}

export function useAnalytics(period: AnalyticsPeriod, enabled = true) {
  const { account, signedIn } = useWorkspaceSync();
  const email = account?.email;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return useQuery({
    queryKey: ['analytics', email, period, timezone],
    enabled: signedIn && Boolean(email) && enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 30_000,
    meta: { suppressErrorToast: true },
    queryFn: async ({ signal }) => {
      const result = await apiClient.get<unknown>('/analytics', {
        withCredentials: true,
        params: { period, timezone },
        signal,
      });
      const parsed = response.safeParse(result.data);
      if (!parsed.success) {
        throw new ApiError('Analytics returned an invalid response.', 'INVALID_RESPONSE');
      }
      return parsed.data.data;
    },
  });
}
