import { useState } from 'react';
import { useAccountAccess } from '@/features/auth/account-api';
import { useWorkspace } from '@/features/auth/workspace';
import { chatSchema } from '@/features/adaptive/conversation';
import { useGenZWorkspace } from '../useGenZWorkspace';
import {
  emptyMochi,
  maxMessages,
  mochiSchema,
  newThread,
  redactSensitive,
  type Message,
  type MochiWorkspace,
} from './conversation';

export function useMochi() {
  const { account } = useAccountAccess();
  const { journey } = useGenZWorkspace();
  const [initial] = useState<MochiWorkspace>(() => {
    const earlier = chatSchema.safeParse(account.data?.workspace.companion).data?.messages ?? [];
    const groups = [
      {
        title: 'Earlier Gen Z chat',
        lines: (journey.chat ?? []).map((item) => ({
          role: item.role === 'You' ? 'user' : 'mochi',
          text: item.content,
        })),
      },
      {
        title: 'Earlier dashboard chat',
        lines: earlier.map((item) => ({
          role: item.speaker === 'user' ? 'user' : 'mochi',
          text: item.text,
        })),
      },
    ] as const;
    return {
      ...emptyMochi,
      threads: groups
        .filter(({ lines }) => lines.length > 0)
        .map(({ title, lines }) => ({
          ...newThread(),
          title,
          messages: lines.slice(-maxMessages).map((line): Message => ({
            id: crypto.randomUUID(),
            role: line.role === 'user' ? 'user' : 'mochi',
            text: redactSensitive(line.text) || 'Message unavailable',
            at: new Date().toISOString(),
          })),
        })),
    };
  });
  const workspace = useWorkspace('mochi', mochiSchema, initial);
  return {
    ...workspace,
    save: (value: MochiWorkspace) =>
      workspace.save({ ...value, revision: (workspace.value.revision ?? 0) + 1 }),
  };
}
