import { z } from 'zod';
import { timeSchema, type Settings } from './timetable';

export const statuses = ['school', 'college', 'exam', 'work', 'self', 'exploring'] as const;
export const studyPeriods = [
  'early morning',
  'afternoon',
  'evening',
  'night',
  'find a time',
] as const;
export const personalOptions = [
  'Walking',
  'Exercise',
  'Meditation',
  'Reading',
  'Drawing',
  'Music',
  'Outdoor sports',
  'Family time',
  'Relaxation',
] as const;
const duration = z.number().int().min(0).max(240);
const days = z.array(z.number().int().min(0).max(6)).min(1).max(7);
const commitment = z.object({
  label: z.string().trim().min(1).max(70),
  start: timeSchema,
  end: timeSchema,
  days,
});
export const routineAnswersSchema = z
  .object({
    goal: z.string().trim().max(80),
    interests: z.string().trim().max(160),
    level: z.enum(['beginner', 'some practice', 'project experience']),
    status: z.enum(statuses),
    wake: timeSchema,
    morning: duration,
    commitments: z.array(commitment).max(6),
    commute: z.number().int().min(0).max(180),
    home: z.union([timeSchema, z.literal('')]),
    lunch: duration,
    coaching: z.enum(['no', 'in person', 'online', 'selected days']),
    sessions: z.array(commitment.extend({ travel: z.number().int().min(0).max(120) })).max(6),
    study: duration,
    exam: z.boolean(),
    career: duration,
    period: z.enum(studyPeriods),
    browsing: duration,
    game: z.number().int().min(0).max(30),
    personal: z.object({
      labels: z.array(z.string().trim().min(1).max(30)).max(6),
      minutes: duration,
      period: z.enum(studyPeriods),
    }),
    dinner: z.union([timeSchema, z.literal('')]),
    sleep: timeSchema,
    weekend: z.enum(['same', 'more learning', 'more rest', 'custom']),
    weekendMinutes: z.object({ saturday: duration, sunday: duration }),
  })
  .partial();
export type RoutineAnswers = z.infer<typeof routineAnswersSchema>;
export type RoutineKey = keyof RoutineAnswers;
export const routineSchema = z.object({
  answers: routineAnswersSchema,
  cursor: z.string().max(24),
  done: z.array(z.string().max(24)).max(25),
  timeZone: z.string().max(80),
  review: z.object({ day: z.iso.date(), choice: z.string().trim().max(80) }).optional(),
  resources: z
    .record(z.string().max(20), z.object({ saved: z.boolean(), watched: z.boolean() }))
    .optional(),
});
export type Routine = z.infer<typeof routineSchema>;
export const initialRoutine: Routine = { answers: {}, cursor: 'intro', done: [], timeZone: '' };
export const workDays = [0, 1, 2, 3, 4];

export function activeQuestions(answers: RoutineAnswers): RoutineKey[] {
  const hasTravel = Boolean(answers.commitments?.length);
  return [
    'goal',
    ...(!answers.goal ? ['interests' as const] : []),
    'level',
    'status',
    'wake',
    'morning',
    'commitments',
    ...(hasTravel ? (['commute', 'home'] as const) : []),
    'lunch',
    'coaching',
    ...(answers.coaching && answers.coaching !== 'no' ? ['sessions' as const] : []),
    'study',
    ...(answers.status !== 'work' ? ['exam' as const] : []),
    'career',
    'period',
    'browsing',
    'game',
    'personal',
    'dinner',
    'sleep',
    'weekend',
    ...(answers.weekend === 'custom' ? ['weekendMinutes' as const] : []),
  ];
}

export function recordRoutineAnswer<K extends RoutineKey>(
  routine: Routine,
  key: K,
  value: RoutineAnswers[K],
): Routine {
  const answers = { ...routine.answers, [key]: value };
  let invalidated: RoutineKey[] = [];
  if (key === 'status' && value !== routine.answers.status)
    invalidated = ['commitments', 'commute', 'home', 'exam'];
  if (key === 'commitments') invalidated = ['home'];
  if (key === 'coaching' && value !== routine.answers.coaching) invalidated = ['sessions'];
  if (key === 'weekend' && value !== routine.answers.weekend) invalidated = ['weekendMinutes'];
  for (const field of invalidated) delete answers[field];
  const keys = activeQuestions(answers);
  const done = [
    ...new Set([
      ...routine.done.filter((item) => !invalidated.some((field) => field === item)),
      key,
    ]),
  ].filter((item) => keys.some((field) => field === item));
  return {
    ...routine,
    answers,
    done,
    cursor: keys.find((item) => !done.includes(item)) ?? 'preview',
  };
}

export function routineIssue(answers: RoutineAnswers, key: RoutineKey, fallbackWake: string) {
  const wake = answers.wake ?? fallbackWake;
  const onDay = (time: string) => (time < wake ? '1' + time : '0' + time);
  if (key === 'home' && answers.home) {
    if (answers.commitments?.some((item) => onDay(item.end) > onDay(answers.home!)))
      return 'One of your commitments finishes after that time. When do you usually reach home?';
  }
  if (key === 'sleep' && answers.sleep === wake)
    return 'Choose a bedtime different from your wake-up time.';
  if (key === 'commitments' || key === 'sessions') {
    if (answers[key]?.some((item) => onDay(item.start) >= onDay(item.end)))
      return 'The end time must follow the start time in your waking day.';
  }
  return '';
}

export function withRoutineDefaults(
  answers: RoutineAnswers,
  settings: Settings,
): Required<RoutineAnswers> {
  return {
    goal: settings.goal ?? '',
    interests: '',
    level: 'beginner',
    status: 'exploring',
    wake: settings.wake,
    morning: 30,
    commitments: [],
    commute: 0,
    home: '',
    lunch: 30,
    coaching: 'no',
    sessions: [],
    study: 30,
    exam: false,
    career: settings.learning,
    period: settings.preferred === 'morning' ? 'early morning' : settings.preferred,
    browsing: settings.recreation,
    game: 0,
    personal: { labels: [], minutes: 0, period: 'find a time' },
    dinner: '',
    sleep: settings.sleep,
    weekend: 'same',
    weekendMinutes: { saturday: settings.learning, sunday: settings.learning },
    ...answers,
  };
}

export const statusLabels = {
  school: 'School student',
  college: 'College student',
  exam: 'Competitive exam preparation',
  work: 'Working professional',
  self: 'Self-learning',
  exploring: 'Exploring my options',
};
export const questionLabels: Record<RoutineKey, string> = {
  goal: 'Career goal',
  interests: 'Interests',
  level: 'Learning experience',
  status: 'Current routine',
  wake: 'Wake-up time',
  morning: 'Morning routine',
  commitments: 'Fixed commitments',
  commute: 'Travel to class or work',
  home: 'Home arrival',
  lunch: 'Lunch and rest',
  coaching: 'Coaching plans',
  sessions: 'Coaching times',
  study: 'Academic self-study',
  exam: 'Exam preparation',
  career: 'Career learning',
  period: 'Learning period',
  browsing: 'Recreational time',
  game: 'Knowledge games',
  personal: 'Personal activities',
  dinner: 'Dinner time',
  sleep: 'Bedtime',
  weekend: 'Weekend routine',
  weekendMinutes: 'Weekend learning time',
};

export function describeAnswer(key: RoutineKey, value: unknown) {
  if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0))
    return 'I’ll leave this open.';
  if (Array.isArray(value))
    return value
      .map(
        (item: NonNullable<RoutineAnswers['sessions']>[number]) =>
          item.label + ' ' + item.start + '–' + item.end,
      )
      .join(' · ');
  if (typeof value === 'number') return value + ' min';
  if (typeof value === 'boolean')
    return value ? 'Yes, include revision.' : 'Keep my usual study time.';
  if (key === 'status') return statusLabels[value as keyof typeof statusLabels] ?? String(value);
  if (key === 'personal') {
    const entry = value as RoutineAnswers['personal'];
    return (entry?.labels.join(', ') || 'Personal time') + ' · ' + entry?.minutes + ' min';
  }
  if (key === 'weekendMinutes') {
    const entry = value as RoutineAnswers['weekendMinutes'];
    return 'Saturday ' + entry?.saturday + ' min · Sunday ' + entry?.sunday + ' min';
  }
  return String(value);
}
