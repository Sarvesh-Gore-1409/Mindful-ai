import { z } from 'zod';
import { env } from '@/config/env';
import { writeWithSession } from '@/features/auth/account-api';
import { ApiError } from '@/services/api/api-error';
import { intentSchema, liveActionSchema, livePoseSchema, type LiveAction } from './conversation';

const liveEnvelope = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.uuid(),
    text: z.string().trim().min(1).max(400),
    at: z.iso.datetime({ offset: true }),
    intent: intentSchema,
    actions: z.array(liveActionSchema).max(4),
    pose: livePoseSchema,
  }),
});

export async function requestLiveMochi(input: {
  conversationId?: string;
  message: string;
  accountEmail: string;
  shareProgress?: boolean;
}) {
  const response = await writeWithSession(
    '/ai/chat',
    input,
    'POST',
    Math.max(env.apiTimeout, 20_000),
  );
  const parsed = liveEnvelope.safeParse(response.data);
  if (!parsed.success)
    throw new ApiError('Live Mochi returned an unusable reply.', 'INVALID_RESPONSE');
  return parsed.data.data;
}

export const followUpText: Record<LiveAction, string> = {
  'explore-careers': 'Help me discover my career',
  'draft-timetable': 'Create my timetable',
  'review-roadmap': 'Show my learning roadmap',
  'plan-focus': 'Help me plan a focus session',
  'take-break': 'I need a break',
  'explain-concept': 'Help me understand a concept',
};

export function liveFallbackReason(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Live Mochi is at capacity. This is a guided reply.';
    if (error.status === 504 || error.code === 'TIMEOUT')
      return 'Live Mochi timed out. This is a guided reply.';
  }
  return 'Live Mochi is unavailable. This is a guided reply.';
}
