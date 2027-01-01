import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { accountKey, useAccountAccess, writeWithSession } from '@/features/auth/account-api';
import { timetableQueryKey } from '@/features/workspace/timetable-api';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';

const https = z.url({ protocol: /^https$/ });
const videoSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string(),
  channel: z.string(),
  durationSeconds: z.number().int().positive(),
  thumbnail: https,
  url: https,
  language: z.string().nullish(),
  learningObjective: z.string().nullish(),
});
const courseSchema = z.object({
  id: z.string(),
  title: z.string(),
  provider: z.string(),
  url: https,
  method: z.string(),
  language: z.string(),
  access: z.string(),
  certification: z.string(),
});
const topic = z.object({
  careerId: z.string(),
  conceptId: z.string(),
  title: z.string(),
  level: z.string(),
  learningObjective: z.string(),
});
const videos = z.object({
  topic,
  availableMinutes: z.number(),
  practiceMinutes: z.number(),
  source: z.enum(['youtube', 'disabled', 'unavailable', 'no-fit']),
  videos: z.array(videoSchema).max(2),
  fallbackCourses: z.array(courseSchema),
});
const courses = z.object({ topic, courses: z.array(courseSchema) });
const saved = z.array(
  z.object({
    id: z.uuid(),
    kind: z.enum(['video', 'course']),
    key: z.string(),
    url: https.nullish(),
    title: z.string(),
    provider: z.string(),
    video: videoSchema.nullish(),
    course: courseSchema.nullish(),
    savedAt: z.string(),
    completedAt: z.string().nullish(),
  }),
);
const envelope = z.object({ success: z.literal(true), data: z.unknown() });
export type Video = z.infer<typeof videoSchema>;
export type Course = z.infer<typeof courseSchema>;
export type SavedResource = z.infer<typeof saved>[number];
export type Selection = { kind: SavedResource['kind']; resourceId: string };
export type Criteria = {
  careerId?: string;
  conceptId?: string;
  topicTitle?: string;
  language: string;
  level?: string;
  minutes: number;
  objective: 'learn' | 'practice' | 'revise';
};

function read<T extends z.ZodType>(schema: T, payload: unknown): z.infer<T> {
  const result = envelope.safeParse(payload);
  const parsed = result.success && schema.safeParse(result.data.data);
  if (!parsed || !parsed.success)
    throw new ApiError('Resource service returned an unusable response.', 'INVALID_RESPONSE');
  return parsed.data;
}

type Action =
  | { type: 'save'; selection: Selection }
  | { type: 'delete'; id: string }
  | { type: 'complete'; id: string; completed: boolean }
  | {
      type: 'attach';
      selection: Selection;
      conceptId?: string;
      slotKey: string;
      start: string;
      end: string;
      previousResourceUrl: string | null;
    };

export function useResources(filters?: Criteria, search?: Criteria) {
  const { account } = useAccountAccess();
  const owner = account.data?.email;
  const client = useQueryClient();
  const savedKey = ['resources', 'saved', owner];
  const courseQuery = useQuery({
    queryKey: ['resources', 'courses', owner, filters],
    enabled: Boolean(owner && filters),
    queryFn: async ({ signal }) =>
      read(
        courses,
        (
          await apiClient.get<unknown>('/resources/courses', {
            params: filters,
            signal,
            withCredentials: true,
          })
        ).data,
      ),
  });
  const videoQuery = useQuery({
    queryKey: ['resources', 'videos', owner, search],
    enabled: Boolean(owner && search),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) =>
      read(
        videos,
        (
          await apiClient.get<unknown>('/resources/videos', {
            params: search,
            signal,
            withCredentials: true,
            timeout: 22_000,
          })
        ).data,
      ),
  });
  const library = useQuery({
    queryKey: savedKey,
    enabled: Boolean(owner),
    staleTime: 60_000,
    queryFn: async ({ signal }) =>
      read(
        saved,
        (
          await apiClient.get<unknown>('/resources/saved', {
            signal,
            withCredentials: true,
            timeout: 22_000,
          })
        ).data,
      ),
  });
  const action = useMutation({
    mutationFn: async (request: Action) => {
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      switch (request.type) {
        case 'save':
          return read(
            saved,
            (
              await writeWithSession(
                '/resources/save',
                { ...request.selection, accountEmail: owner },
                'POST',
                22_000,
              )
            ).data,
          );
        case 'delete':
          return read(
            saved,
            (await writeWithSession('/resources/saved/' + request.id, undefined, 'DELETE', 22_000))
              .data,
          );
        case 'complete':
          return read(
            saved,
            (
              await writeWithSession(
                '/resources/saved/' + request.id + '/completion',
                { completed: request.completed, accountEmail: owner },
                'PATCH',
                22_000,
              )
            ).data,
          );
        case 'attach': {
          await writeWithSession(
            '/resources/attach',
            {
              ...request.selection,
              conceptId: request.conceptId,
              slotKey: request.slotKey,
              start: request.start,
              end: request.end,
              previousResourceUrl: request.previousResourceUrl,
              accountEmail: owner,
              confirmed: true,
            },
            'POST',
            22_000,
          );
          return undefined;
        }
      }
    },
    onSuccess: (value, request) => {
      if (value) client.setQueryData(savedKey, value);
      if (request.type === 'attach') {
        void client.invalidateQueries({ queryKey: timetableQueryKey(owner) });
        void client.invalidateQueries({ queryKey: accountKey });
      }
    },
    onError: (_error, request) => {
      if (request.type === 'attach')
        void client.invalidateQueries({ queryKey: timetableQueryKey(owner) });
    },
  });
  return { courseQuery, videoQuery, library, action };
}
