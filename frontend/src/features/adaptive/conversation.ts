import { z } from 'zod';
import { careerPaths, type CareerPath } from '@/features/career/paths';
import type { Experience } from '@/features/onboarding/experience-data';

const actionSchema = z.enum(['goal', 'interests', 'roadmap', 'schedule']);
export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        speaker: z.enum(['user', 'bot']),
        text: z.string().min(1).max(400),
        action: actionSchema.optional(),
        subject: z.string().min(1).max(140).optional(),
      }),
    )
    .max(20),
});
export type Message = z.infer<typeof chatSchema>['messages'][number];

export const coaching = {
  genZ: {
    goal: 'What skill, career or study goal would you like to try?',
    commitment: 'School or college',
    interests: ['Coding and tech', 'Art and design', 'Games and problem-solving'],
  },
  millennial: {
    goal: 'What skill, career move or personal project would make the biggest difference right now?',
    commitment: 'Work',
    interests: ['Data analytics', 'Project management', 'Digital marketing'],
  },
  genX: {
    goal: 'Would you like to build a leadership skill, explore a career change or make room for a personal goal?',
    commitment: 'Work or leadership',
    interests: ['Project management', 'Digital skills', 'Art and design'],
  },
  freely: {
    goal: 'What hobby, skill or career would you like to explore at your own pace?',
    commitment: 'Regular commitment',
    interests: ['Art and design', 'Coding and tech', 'Photography'],
  },
} as const;

export function makeReply(
  text: string,
  name: string,
  cohort: Experience,
  previous?: Message['action'],
): Message {
  const reply = (text: string, action?: Message['action'], subject?: string): Message => ({
    speaker: 'bot',
    text,
    action,
    subject,
  });
  const guidance = coaching[cohort];
  if (/^(?:h[ie]+|hey+|hello+|yo)[!.\s👋]*$/iu.test(text))
    return reply('Hii ' + name + '! 👋 So good to see you! How was your day today?');
  if (/\b(timetable|schedule|timings|school hours|college hours|work hours)\b/i.test(text))
    return reply(
      'What time does your ' +
        guidance.commitment.toLowerCase() +
        ' start and end? Pick the days it repeats and I’ll draft a timetable around it.',
      'schedule',
    );
  if (/\b(confused|unsure|no idea|don.t know|not sure|explore interests)\b/i.test(text))
    return reply(
      'Let’s start with an interest. Pick an option below or tell me what you enjoy doing, making or figuring out.',
      'interests',
    );
  const requested = text.match(
    /^(?:roadmap for|plan to learn|i (?:want|would like) to (?:learn|study|explore)|help me learn)\s+(.+)/i,
  )?.[1];
  const path = matchCareer(text);
  if (
    requested ||
    path ||
    ((previous === 'goal' || previous === 'interests') &&
      !/^\s*(?:yes|no|okay|thanks|good|fine)[!.]?\s*$/i.test(text) &&
      !/^(?:roadmap|career|goal)s?$/i.test(text))
  ) {
    const subject = (path?.title ?? requested ?? text).slice(0, 140);
    return reply(
      'Here’s a concept-based roadmap for ' +
        subject +
        '. Work through each milestone at your own pace.',
      'roadmap',
      subject,
    );
  }
  if (/\b(roadmap|career|goal|learn)\b/i.test(text))
    return reply(guidance.goal + ' If you’re unsure, tell me what you enjoy.', 'goal');
  return reply(guidance.goal, 'goal');
}

function matchCareer(value: string) {
  const paths: [RegExp, CareerPath['id']][] = [
    [/\b(game(?:s| development)?|game design)\b/i, 'games'],
    [/\b(ui|ux|figma|design|wirefram\w*)\b/i, 'design'],
    [/\b(data|sql|analytics|spreadsheet\w*)\b/i, 'data'],
    [/\b(leadership|project management|scrum)\b/i, 'projects'],
    [/\b(marketing|seo)\b/i, 'marketing'],
    [/\b(cybersecurity|digital safety|security awareness)\b/i, 'cyber'],
    [
      /\b(tech|digital skills|software|program\w*|coding|javascript|python|web development)\b/i,
      'software',
    ],
  ];
  const id = paths.find(([pattern]) => pattern.test(value))?.[1];
  return careerPaths.find((path) => path.id === id);
}

export function buildRoadmap(subject: string) {
  const path = matchCareer(subject);
  return (
    path ?? {
      title: subject,
      topics: [
        'Learn the basic terms and tools',
        'Follow an example and explain the steps',
        'Create a small project and review the result',
      ],
    }
  );
}
