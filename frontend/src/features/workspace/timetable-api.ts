import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/config/env';
import { accountKey, useAccountAccess, writeWithSession, type Account } from '@/features/auth/account-api';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';
import { planSchema, settingsSchema, studyResourceSchema, type Activity, type Plan } from './timetable';

const resourceRefSchema = studyResourceSchema;

const activityItemSchema = planSchema.shape.week.element.element;

const backendActivitySchema = activityItemSchema.extend({
  activityId: z.string().nullable().optional(),
  slotKey: z.string().nullable().optional(),
  resource: resourceRefSchema.nullable().optional(),
  status: z.enum(['scheduled', 'completed', 'skipped']).nullable().optional(),
});

const warningSchema = z.object({
  day: z.number().int().min(0).max(6),
  category: z.string(),
  requested: z.number().int(),
  scheduled: z.number().int(),
  reason: z.string().optional(),
});

const goldenRecommendationSchema = z.object({
  careerId: z.string(),
  careerTitle: z.string(),
  conceptId: z.string(),
  conceptTitle: z.string(),
  milestone: z.string(),
  preferredPeriod: z.enum(['morning', 'afternoon', 'evening']),
  recommendedMinutes: z.number().int(),
  learningCourse: z.string().nullable().optional(),
  learningVideo: z.string().nullable().optional(),
  resources: z.array(resourceRefSchema),
  reason: z.string(),
});

const backendSettingsSchema = settingsSchema.extend({
  goal: z.string().nullable().optional(),
  timeZone: z.string().nullable().optional(),
  learningCourse: settingsSchema.shape.learningCourse.nullable().optional(),
  learningVideo: settingsSchema.shape.learningVideo.nullable().optional(),
});

export const timetableResponseSchema = z.object({
  experience: z.string(),
  approved: z.boolean(),
  draft: z.boolean(),
  requiresConfirmation: z.boolean(),
  sufficientTime: z.boolean(),
  settings: backendSettingsSchema,
  week: z.array(z.array(backendActivitySchema)).length(7),
  activityLog: z.record(z.string(), z.enum(['completed', 'skipped'])).optional(),
  reschedules: z.record(z.string(), z.number().int()).optional(),
  warnings: z.array(warningSchema),
  goldenRecommendation: goldenRecommendationSchema.nullable().optional(),
  explanation: z.string().optional(),
  focusNote: z.string().optional(),
  aiSource: z.enum(['gemini', 'rules']),
});

export type BackendTimetableResponse = z.infer<typeof timetableResponseSchema>;
export type BackendActivity = z.infer<typeof backendActivitySchema>;
export type GoldenRecommendation = z.infer<typeof goldenRecommendationSchema>;

export const timetableQueryKey = (email?: string) => ['timetable', 'backend', email ?? 'guest'] as const;

const unwrap = <T extends z.ZodType>(schema: T, payload: unknown): z.infer<T> => {
  const envelope = z.object({ success: z.literal(true), data: z.unknown() }).safeParse(payload);
  if (!envelope.success) {
    throw new ApiError('Timetable service returned an invalid response.', 'INVALID_RESPONSE');
  }
  const parsed = schema.safeParse(envelope.data.data);
  if (!parsed.success) {
    throw new ApiError('Timetable service returned an invalid response.', 'INVALID_RESPONSE');
  }
  return parsed.data;
};

export function toWorkspaceSettings(settings: BackendTimetableResponse['settings']) {
  const next: Record<string, unknown> = {
    wake: settings.wake,
    sleep: settings.sleep,
    learning: settings.learning,
    recreation: settings.recreation,
    commute: settings.commute,
    preferred: settings.preferred,
    commitments: settings.commitments,
  };
  if (settings.goal) next.goal = settings.goal;
  if (settings.timeZone) next.timeZone = settings.timeZone;
  if (settings.learningCourse) next.learningCourse = settings.learningCourse;
  if (settings.learningVideo) next.learningVideo = settings.learningVideo;
  return settingsSchema.parse(next);
}

export function toPlan(response: BackendTimetableResponse): Plan {
  const week = response.week.map((dayRows) =>
    dayRows.map((row) => {
      const next: Activity = {
        start: row.start,
        end: row.end,
        label: row.label,
        kind: row.kind,
      };
      if (row.category) next.category = row.category;
      if (row.learningConcept) next.learningConcept = row.learningConcept;
      if (row.resource) next.resource = row.resource;
      return next;
    }),
  );
  return planSchema.parse({
    settings: toWorkspaceSettings(response.settings),
    week,
    activityLog: response.activityLog,
    reschedules: response.reschedules,
  });
}

function syncTimetableIntoAccount(
  queryClient: ReturnType<typeof useQueryClient>,
  owner: string,
  response: BackendTimetableResponse,
) {
  if (!response.approved) return;
  const plan = toPlan(response);
  queryClient.setQueryData(timetableQueryKey(owner), response);
  queryClient.setQueryData<Account | null>(accountKey, (current) => {
    if (!current || current.email !== owner) return current;
    return {
      ...current,
      workspace: {
        ...current.workspace,
        timetable: plan,
      },
    };
  });
}

export function useBackendTimetable() {
  const { account } = useAccountAccess();
  const email = account.data?.email;
  return useQuery({
    queryKey: timetableQueryKey(email),
    enabled: Boolean(email),
    staleTime: 15_000,
    queryFn: async ({ signal }) => {
      const response = await apiClient.get<unknown>('/timetable', {
        signal,
        withCredentials: true,
      });
      return unwrap(timetableResponseSchema, response.data);
    },
  });
}

export function useGenerateBackendTimetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      settings?: BackendTimetableResponse['settings'];
      routineAnswers?: Record<string, unknown>;
      preferred?: 'morning' | 'afternoon' | 'evening';
      preserveCompleted?: boolean;
      useGemini?: boolean;
    }) => {
      const owner = queryClient.getQueryData<Account | null>(accountKey)?.email;
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      const response = await writeWithSession('/timetable/generate', { ...input, accountEmail: owner }, 'POST',
        input.useGemini ? Math.max(env.apiTimeout, 20_000) : undefined);
      return unwrap(timetableResponseSchema, response.data);
    },
  });
}

export function useRegenerateBackendTimetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      instruction?: string;
      preferred?: 'morning' | 'afternoon' | 'evening';
      learning?: number;
      recreation?: number;
      game?: number;
      study?: number;
      weekend?: string;
      weekendMinutes?: { saturday: number; sunday: number };
      routineAnswers?: Record<string, unknown>;
      settings?: BackendTimetableResponse['settings'];
      preserveCompleted?: boolean;
      useGemini?: boolean;
    }) => {
      const owner = queryClient.getQueryData<Account | null>(accountKey)?.email;
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      const response = await writeWithSession('/timetable/regenerate', { ...input, accountEmail: owner }, 'POST',
        input.useGemini ? Math.max(env.apiTimeout, 20_000) : undefined);
      return unwrap(timetableResponseSchema, response.data);
    },
  });
}

export function useApproveBackendTimetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      confirmed: boolean;
      settings: BackendTimetableResponse['settings'] | Plan['settings'];
      week: BackendTimetableResponse['week'] | Plan['week'];
      activityLog?: Plan['activityLog'];
      reschedules?: Plan['reschedules'];
      routineAnswers?: Record<string, unknown>;
      trackReschedule?: boolean;
    }) => {
      const owner = queryClient.getQueryData<Account | null>(accountKey)?.email;
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      const response = await writeWithSession('/timetable', { ...input, accountEmail: owner }, 'PUT');
      return { owner, result: unwrap(timetableResponseSchema, response.data) };
    },
    onSuccess: ({ owner, result }) => {
      syncTimetableIntoAccount(queryClient, owner, result);
      void queryClient.invalidateQueries({ queryKey: accountKey });
      void queryClient.invalidateQueries({ queryKey: ['arcade'] });
    },
  });
}

export function useUpdateActivityStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      activityId: string;
      status: 'completed' | 'skipped' | 'scheduled';
      date?: string;
    }) => {
      const owner = queryClient.getQueryData<Account | null>(accountKey)?.email;
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      const response = await writeWithSession(
        '/timetable/activities/' + encodeURIComponent(input.activityId) + '/status',
        { accountEmail: owner, status: input.status, date: input.date },
        'PATCH',
      );
      return { owner, result: unwrap(timetableResponseSchema, response.data) };
    },
    onSuccess: ({ owner, result }) => {
      syncTimetableIntoAccount(queryClient, owner, result);
      void queryClient.invalidateQueries({ queryKey: accountKey });
      void queryClient.invalidateQueries({ queryKey: ['arcade'] });
    },
  });
}
