export const experienceOptions = {
  genZ: {
    title: 'Gen Z',
    subtitle: 'Discover. Learn. Build Your Future.',
    years: 'Born 1997–2012',
    picture: 'landing-student.webp',
    action: 'Start My Gen Z Journey',
    topics: ['Academic focus', 'Career discovery', 'Skills and learning games', 'Study schedules'],
    welcome: "Let's explore your interests and discover exciting possibilities for your future.",
    goal: 'Plan study time and explore career options',
  },
  millennial: {
    title: 'Millennials',
    subtitle: 'Balance. Achieve. Grow Further.',
    years: 'Born 1981–1996',
    picture: 'landing-professional.webp',
    action: 'Start My Millennial Journey',
    topics: [
      'Professional development',
      'Career transitions',
      'Work-life balance',
      'Digital wellness',
    ],
    welcome: "Let's create a routine that supports your personal and professional goals.",
    goal: 'Develop professional skills and manage competing priorities',
  },
  genX: {
    title: 'Gen X',
    subtitle: 'Rediscover. Adapt. Keep Growing.',
    years: 'Born 1965–1980',
    picture: 'experience-gen-x.webp',
    action: 'Start My Gen X Journey',
    topics: ['Lifelong learning', 'Digital literacy', 'Personal interests', 'Flexible routines'],
    welcome: "Let's explore new opportunities for learning, balance and personal development.",
    goal: 'Keep learning and build confidence with technology',
  },
  freely: {
    title: 'Explore Freely',
    subtitle: 'Your Journey. Your Own Way.',
    years: '',
    picture: 'experience-freely.webp',
    action: 'Create My Own Journey',
    topics: [
      'Personal interests',
      'Hobbies and skills',
      'Career exploration',
      'Intentional screen time',
    ],
    welcome: "Let's build an experience around what matters most to you.",
    goal: '',
  },
} as const;

export type Experience = keyof typeof experienceOptions;
export const experienceRoutes = [
  ['genZ', 'gen-z'],
  ['millennial', 'millennial'],
  ['genX', 'gen-x'],
  ['freely', 'explore'],
] as const;
export function registerPath(id: Experience) {
  if (id === 'genZ') return '/gen-z/auth';
  return (
    '/register/' + (experienceRoutes.find(([experience]) => experience === id)?.[1] ?? 'explore')
  );
}
export const experienceIds = Object.keys(experienceOptions) as Experience[];
