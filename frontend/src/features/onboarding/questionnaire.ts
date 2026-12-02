import { interests, recommend } from '@/features/career/paths';
import { experienceOptions, type Experience } from './experience-data';
import type { JourneyAnswers, Situation } from './journey.store';

export const prompts = [
  ['How are you doing today?', 'Take a moment to check in with yourself.', 0],
  [
    'What do you enjoy doing in your free time?',
    'Choose as many as you like. We’ll use your interests to suggest things to explore.',
    1,
  ],
  [
    'What are you currently doing in your academic or professional life?',
    'This helps us choose the dashboard layout that fits your day.',
    2,
  ],
  ['What would you like to improve?', 'Start with one thing you can take a small step toward.', 3],
  [
    'Have you decided on a career direction?',
    'You can bring a goal or leave room to discover one.',
    2,
  ],
  ['What usually distracts you?', 'Choose what you’d like to be more intentional about.', 0],
  [
    'How much time can you dedicate to meaningful learning?',
    'Pick a pace that feels realistic.',
    1,
  ],
  [
    'What would your ideal daily routine look like?',
    'Choose a preferred time or keep your schedule flexible.',
    3,
  ],
] as const;

export const feelings = [
  'Ready to go',
  'A little distracted',
  'Taking it slowly',
  'Curious about what’s next',
];
export const situations: readonly Exclude<Situation, ''>[] = [
  'Studying',
  'Working',
  'Studying and working',
  'Exploring independently',
];
export const studyGoal = 'Focus on studying and learning';
export const commonGoals = [
  'Use screens more intentionally',
  'Explore a career direction',
  'Build a consistent learning habit',
  studyGoal,
];
export const directions = ['Yes, I have a target', 'I’m exploring'] as const;
export const distractions = [
  'Social feeds',
  'Video browsing',
  'Notifications',
  'Too many open tasks',
  'It depends on the day',
];
export const dailyTimes = [15, 20, 30] as const;
export const routines = [
  'Focused mornings',
  'Afternoon learning',
  'Quiet evenings',
  'Flexible day',
] as const;

const formats = {
  'Focused mornings': 'Morning focus time',
  'Afternoon learning': 'Afternoon learning time',
  'Quiet evenings': 'Evening learning time',
  'Flexible day': 'Flexible hours',
} as const;

export function prepareProfile(nickname: string, experience: Experience, answers: JourneyAnswers) {
  const career = answers.direction === directions[0] ? answers.career.trim() : '';
  const optedForStudy =
    answers.situation === 'Studying' ||
    (answers.situation === 'Studying and working' && answers.goal === studyGoal);
  const work = answers.goal === studyGoal ? 'Exploring new ideas' : '';
  const path = recommend(answers.interests, work)[0]?.id ?? '';
  return {
    cohort: optedForStudy ? ('student' as const) : ('professional' as const),
    previewName: nickname,
    previewExperience: experienceOptions[experience].title,
    distraction: answers.distraction,
    target: career,
    interests: [...answers.interests],
    work,
    path,
    goals: answers.goal,
    duration: answers.duration ?? 20,
    hours: formats[answers.routine as keyof typeof formats] ?? '',
  };
}

export { interests };
