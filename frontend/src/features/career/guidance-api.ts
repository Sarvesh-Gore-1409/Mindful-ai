import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/config/env';
import { useAccountAccess, writeWithSession } from '@/features/auth/account-api';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';

export const education = z.enum([
  'school',
  'secondary',
  'diploma',
  'undergraduate',
  'postgraduate',
  'unspecified',
]);
export const method = z.enum(['video', 'reading', 'practice']);
const questionnaire = z.object({
  education,
  subjects: z.array(z.string()),
  interests: z.array(z.string()),
  skills: z.array(z.string()),
  aspiration: z.string(),
  weeklyMinutes: z.number().int().min(15).max(1200),
  method,
});
export type Questionnaire = z.infer<typeof questionnaire>;

const source = z.enum(['rules', 'gemini']);
const resource = z.object({
  provider: z.string(),
  title: z.string(),
  url: z.url({ protocol: /^https$/ }),
  method,
});
const concept = z.object({
  id: z.string(),
  title: z.string(),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  preparation: z.string(),
  exercise: z.string(),
  assessment: z.object({ question: z.string(), answer: z.string() }),
  resources: z.array(resource),
  milestone: z.string(),
  prerequisiteIds: z.array(z.string()),
});
export type Concept = z.infer<typeof concept>;
export const progress = z.enum(['not_started', 'in_progress', 'completed']);
const view = z.object({
  questionnaire: questionnaire.nullable(),
  selectedCareerId: z.string().nullable(),
  recommendations: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        suitability: z.string(),
        skills: z.array(z.string()),
        gaps: z.array(z.string()),
        qualifications: z.string(),
        degrees: z.array(
          z.object({
            field: z.string(),
            route: z.string(),
            eligibility: z.string(),
            status: z.enum(['future', 'verify', 'unknown']),
          }),
        ),
        resources: z.array(resource),
        project: z.string(),
      }),
    )
    .max(2),
  recommendationSource: source.nullable(),
  roadmap: z
    .object({
      careerId: z.string(),
      title: z.string(),
      weeklyMinutes: z.number().int().positive(),
      sessionMinutes: z.number().int().positive(),
      method: z.string(),
      emphasis: z.enum(['short-sessions', 'balanced', 'project-sessions']),
      estimatedWeeks: z.number().int().positive(),
      source,
      lessons: z.array(
        z.object({
          concept,
          estimatedMinutes: z.number().int().positive(),
          sessions: z.number().int().positive(),
          review: z.boolean(),
          status: progress,
        }),
      ),
    })
    .nullable(),
  careers: z.array(z.object({ id: z.string(), title: z.string() })),
  skills: z.array(z.string()),
});
const envelope = z.object({ success: z.literal(true), data: view });
export type Guidance = z.infer<typeof view>;

function parse(input: unknown) {
  const parsed = envelope.safeParse(input);
  if (!parsed.success)
    throw new ApiError('Career guidance returned an unusable response.', 'INVALID_RESPONSE');
  return parsed.data.data;
}

type Request =
  | { path: '/career/recommendations'; input: { questionnaire: Questionnaire; useGemini: boolean } }
  | {
      path: '/career/select';
      input: { careerId: string; previousCareerId: string | null; confirmed: true };
    }
  | { path: '/roadmap/generate'; input: { careerId: string; useGemini: boolean } }
  | {
      path: `/roadmap/concepts/${string}/progress`;
      input: { status: z.infer<typeof progress> };
      method: 'PATCH';
    };

export function useCareerGuidance(enabled = true) {
  const { account } = useAccountAccess();
  const owner = account.data?.email;
  const cache = useQueryClient();
  const key = ['career-guidance', owner];
  const query = useQuery({
    queryKey: key,
    enabled: enabled && !!owner,
    queryFn: async () =>
      parse((await apiClient.get<unknown>('/roadmap', { withCredentials: true })).data),
    meta: { suppressErrorToast: true },
  });
  const action = useMutation({
    mutationFn: async (request: Request) => {
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      return parse(
        (
          await writeWithSession(
            request.path,
            { ...request.input, accountEmail: owner },
            'method' in request ? request.method : 'POST',
            Math.max(env.apiTimeout, 20_000),
          )
        ).data,
      );
    },
    onSuccess: (data) => cache.setQueryData(key, data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void cache.invalidateQueries({ queryKey: key });
    },
  });
  return { account: account.data, query, action };
}
