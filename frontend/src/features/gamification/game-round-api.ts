import { createContext, useContext } from 'react';
import { z } from 'zod';
import { writeWithSession } from '@/features/auth/account-api';

const displayedQuestion = z.object({
  concept: z.string(),
  prompt: z.string(),
  options: z.array(z.string()),
});
const roundSchema = z.object({
  id: z.uuid(),
  expiresAt: z.iso.datetime(),
  questions: z.array(displayedQuestion),
  board: z.array(z.number().int()).nullish(),
  dice: z.array(z.number().int()).nullish(),
});
const feedbackSchema = z.object({
  correct: z.boolean(),
  correctIndex: z.number().int(),
  explanation: z.string(),
});
const resultSchema = z.object({ score: z.number().int(), xp: z.number().int() });
export type Round = z.infer<typeof roundSchema>;
export type RoundOptions = { topic?: string; path?: string; advanced?: boolean };

async function request<T>(path: string, schema: z.ZodType<T>, body: object) {
  const response = await writeWithSession('/auth/game-rounds' + path, body);
  return z.object({ success: z.literal(true), data: schema }).parse(response.data).data;
}

export function startGameRound(accountEmail: string, game: string, lease: string | undefined, options: RoundOptions) {
  return request('', roundSchema, { accountEmail, game, lease, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...options });
}

export function gradeGameAnswer(accountEmail: string, id: string, index: number, choice: number, attack?: number) {
  return request('/' + id + '/answer', feedbackSchema, { accountEmail, index, choice, attack });
}

export function revealGameCard(accountEmail: string, id: string, index: number, position: number) {
  return request('/' + id + '/card', z.object({ value: z.number().int().min(0).max(3) }), { accountEmail, index, position });
}

export function finishGameRound(accountEmail: string, id: string, moves?: number[]) {
  return request('/' + id + '/finish', resultSchema, { accountEmail, moves });
}

export function serverDeck(round: Round) {
  return round.questions.map((question) => ({ ...question, correct: -1, explanation: '' }));
}

export const GameRoundContext = createContext<{
  round?: Round;
  start: (options?: RoundOptions) => Promise<Round>;
  reveal: (position: number) => Promise<number>;
  grade: (choice: number, attack?: number) => ReturnType<typeof gradeGameAnswer>;
} | null>(null);

export function useGameRound() {
  return useContext(GameRoundContext);
}
