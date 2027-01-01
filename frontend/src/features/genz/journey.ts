import { z } from 'zod';
import { interests, recommend } from '@/features/career/paths';
import { genZCareerPaths as careerPaths, animationPath } from './careerPaths';
import { initialSettings, settingsSchema, type Settings } from '@/features/workspace/timetable';

const short = z.string().max(240);
export const journeySchema = z.object({
  step: z.number().int().min(0).max(10),
  started: z.boolean().optional(),
  chat: z
    .array(
      z.object({
        role: z.enum(['You', 'Mira']),
        content: z.string().min(1).max(400),
        actionId: z
          .enum(['timetable', 'career', 'roadmap', 'browsing', 'progress', 'games', 'focus'])
          .optional(),
      }),
    )
    .max(16)
    .optional(),
  paused: z.boolean(),
  approved: z.boolean(),
  answers: z.record(z.string(), short),
  settings: settingsSchema,
  careerNotes: z.object({ style: short, shortGoal: short, longGoal: short }).optional(),
  estimated: z.number().int().min(0).max(1440).optional(),
  appearance: z.enum(['peach', 'campus', 'robot']).optional(),
  petSkin: z.enum(['peach', 'sage', 'orchid']).optional(),
  concepts: z
    .record(
      z.string().regex(/^[a-z]+-\d+$/),
      z.object({
        stage: z.enum(['not-started', 'started', 'practiced', 'demonstrated', 'completed']),
        saved: z.boolean(),
      }),
    )
    .optional(),
  privacy: z
    .object({
      consent: z.boolean(),
      started: z.boolean().optional(),
      chat: z
        .array(
          z.object({
            role: z.enum(['You', 'Mira']),
            content: z.string().min(1).max(400),
            actionId: z
              .enum(['timetable', 'career', 'roadmap', 'browsing', 'progress', 'games', 'focus'])
              .optional(),
          }),
        )
        .max(16)
        .optional(),
      paused: z.boolean(),
      excluded: z.array(z.string().max(200)).max(30),
    })
    .optional(),
});
export type Journey = z.infer<typeof journeySchema>;
export const initialJourney: Journey = {
  step: 0,
  paused: false,
  approved: false,
  answers: {},
  settings: initialSettings,
};

export const chatSteps = [
  {
    key: 'mood',
    label: 'Check-in',
    question: "Hiiii! What's upppp? How's your day going? Don't say just fine, I need the tea! 😂",
    suggestions: ['Doing well', 'Feeling a little tired', 'Ready to explore'],
  },
  {
    key: 'interests',
    label: 'Interests',
    question: 'What do you enjoy doing in your free time?',
    suggestions: [
      'Gaming and problem-solving',
      'Technology and programming',
      'Art and visual creativity',
      'Logic and mathematics',
    ],
  },
  {
    key: 'skills',
    label: 'Interests',
    question:
      'What do you like most about those activities, and what skills would you like to learn?',
    suggestions: [
      'Solving challenges',
      'Making things',
      'Working with people',
      'Researching new ideas',
    ],
  },
  {
    key: 'situation',
    label: 'Daily life',
    question: 'Are you studying, working, preparing for an exam, or exploring other opportunities?',
    suggestions: [
      'School student',
      'College student',
      'Exam preparation',
      'Internship seeker',
      'Job seeker',
      'Early-career professional',
      'Exploring independently',
    ],
  },
  {
    key: 'career',
    label: 'Career direction',
    question: 'Have you thought about what you would like to do in the future?',
    suggestions: [
      'I’m still exploring',
      'Software development',
      'Game development',
      'UI / UX design',
      'Data analytics',
    ],
  },
  {
    key: 'sleep',
    label: 'Daily routine',
    question: 'When do you usually wake up and get ready for sleep?',
    suggestions: [],
  },
  {
    key: 'commitments',
    label: 'Daily routine',
    question:
      'What fixed commitment should I work around? Add your main one here and any others in the timetable.',
    suggestions: [],
  },
  {
    key: 'learning',
    label: 'Daily routine',
    question: 'How much time can you set aside for learning, and when does it suit you?',
    suggestions: [],
  },
  {
    key: 'estimate',
    label: 'Digital habits',
    question: 'About how many minutes do you spend on recreational apps or websites each day?',
    suggestions: [],
  },
  {
    key: 'target',
    label: 'Digital habits',
    question:
      'How much recreational browsing would you like to plan for each day? Which apps or sites tend to distract you?',
    suggestions: [],
  },
] as const;

const categoryPatterns = [
  /gam(e|es|ing)|puzzle|problem.solv/i,
  /art|creativ|draw|design|music|photo/i,
  /logic|math|data|science|research/i,
  /communicat|team|sport|read|writ|content/i,
  /technolog|coding|computer|software|program|engineer/i,
  /business|entrepreneur|marketing|organiz/i,
];

export function interestCategories(answers: Journey['answers']) {
  const text = [answers.interests, answers.skills, answers.career].filter(Boolean).join(' ');
  return interests.filter((_, index) => categoryPatterns[index]?.test(text));
}

export function journeyCareers(answers: Journey['answers'], workStyle?: string) {
  const styles: Record<string, string> = {
    Creative: 'Designing creative experiences',
    Analytical: 'Analyzing information',
    'People and management': 'Managing projects',
    Technical: 'Building technology',
  };
  const regular = recommend(interestCategories(answers), styles[workStyle ?? ''] ?? '');
  const creative = /(?:animation|blender|3d art|motion design)/i.test(
    [answers.interests, answers.skills, answers.career].join(' '),
  );
  const choices = creative ? [animationPath, ...regular].slice(0, 3) : regular;
  const named = careerPaths.find(
    (path) => path.title.toLowerCase() === answers.career?.trim().toLowerCase(),
  );
  return named ? [named, ...choices.filter(({ id }) => id !== named.id)].slice(0, 3) : choices;
}

export function acceptJourneyAnswer(
  journey: Journey,
  value: string,
  settings: Settings,
  estimate?: number,
) {
  const prompt = chatSteps[journey.step];
  if (!prompt) return journey;
  const nextAnswers = { ...journey.answers };
  if (value.trim() && prompt.key !== 'mood') nextAnswers[prompt.key] = value.trim().slice(0, 240);
  else delete nextAnswers[prompt.key];
  return {
    ...journey,
    answers: nextAnswers,
    settings,
    estimated: estimate,
    step: journey.step + 1,
    paused: false,
  };
}

export const avatarLabels = {
  idle: 'Ready',
  greeting: 'Greeting',
  listening: 'Listening',
  playing: 'Playing',
  thinking: 'Preparing',
  speaking: 'Speaking',
  explaining: 'Explaining',
  encouraging: 'Encouraging',
  celebrating: 'Celebrating',
  error: 'Ready to retry',
  resting: 'Paused',
} as const;
export type AvatarState = keyof typeof avatarLabels;
