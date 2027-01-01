import { genZCareerPaths } from './careerPaths';

export const discoveryQuestions = [
  {
    key: 'subjects',
    label: 'Which subjects or fields excite you?',
    choices: [
      'Computers & coding',
      'Mathematics & logic',
      'Art & design',
      'Science & research',
      'Biology & healthcare',
      'Engineering & technology',
      'Business & management',
      'Psychology',
      'Gaming & animation',
      'Media & communication',
      'Literature & writing',
    ],
  },
  {
    key: 'hobbies',
    label: 'What do you enjoy in your free time?',
    choices: [
      'Playing games',
      'Drawing or designing',
      'Solving puzzles',
      'Exploring technology',
      'Helping people',
      'Organizing activities',
      'Fixing things',
      'Reading and writing',
      'Creating videos',
      'Exploring business ideas',
    ],
  },
  {
    key: 'activities',
    label: 'Which activities feel most rewarding?',
    choices: [
      'Creating something new',
      'Solving difficult problems',
      'Understanding how things work',
      'Helping other people',
      'Expressing creativity',
      'Leading a team',
      'Starting a business',
    ],
  },
  {
    key: 'style',
    label: 'How do you like to learn?',
    choices: [
      'Watching videos',
      'Practical projects',
      'Reading',
      'Interactive games',
      'Experimenting',
      'Learning with examples',
    ],
  },
  {
    key: 'priorities',
    label: 'What matters most in a future career?',
    choices: [
      'Creativity',
      'Technology',
      'Research',
      'Helping others',
      'Financial stability',
      'Entrepreneurship',
      'Flexibility',
      'Continuous learning',
    ],
  },
] as const;

export const courses = {
  cs50: {
    title: 'CS50’s Introduction to Computer Science',
    provider: 'Harvard OpenCourseWare',
    url: 'https://cs50.harvard.edu/x/',
    topics: 'Programming, algorithms, data structures and web development',
    entry: 'Beginner · no prior programming required',
    credential:
      'Free CS50 certificate on completion. Optional verified edX credential may cost extra.',
  },
  python: {
    title: 'CS50’s Introduction to Programming with Python',
    provider: 'Harvard OpenCourseWare',
    url: 'https://cs50.harvard.edu/python/',
    topics: 'Python, testing, file handling and a final project',
    entry: 'Beginner · no prior programming required',
    credential:
      'Free CS50 certificate on completion. Optional verified edX credential may cost extra.',
  },
  mlcc: {
    title: 'Machine Learning Crash Course',
    provider: 'Google for Developers',
    url: 'https://developers.google.com/machine-learning/crash-course',
    topics: 'Regression, classification, datasets and evaluation',
    entry: 'Foundational · basic Python, algebra and statistics are helpful',
    credential: 'Free learning material. See the provider for credential options.',
  },
  wai: {
    title: 'Accessibility Fundamentals',
    provider: 'W3C Web Accessibility Initiative',
    url: 'https://www.w3.org/WAI/fundamentals/',
    topics: 'Inclusive design, accessible interactions and WCAG foundations',
    entry: 'Beginner · no prerequisite',
    credential: 'Free readings and videos. This resource collection has no course certificate.',
  },
  godot: {
    title: 'Your first 2D game',
    provider: 'Godot Engine documentation',
    url: 'https://docs.godotengine.org/en/stable/getting_started/first_2d_game/index.html',
    topics: 'Scenes, input, movement and scoring',
    entry: 'Beginner project · basic scripting helps',
    credential: 'Free official tutorial. No certificate.',
  },
  keyframes: {
    title: 'Animation Level 0 — Time & Keyframes',
    provider: 'Blender Education',
    url: 'https://education.blender.org/blender_education_badges/animation/foundation-badge-level-0/',
    topics: 'Timeline, keyframes and animating simple objects',
    entry: 'Beginner · optional Blender setup',
    credential: 'Free lesson and practice material. See the provider for badge requirements.',
  },
  mdn: {
    title: 'Learn web development',
    provider: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    topics: 'HTML, CSS, JavaScript and accessible websites',
    entry: 'Beginner · basic computer skills',
    credential: 'Free guides and exercises. No certificate.',
  },
  cisa: {
    title: 'Secure Our World',
    provider: 'Cybersecurity and Infrastructure Security Agency',
    url: 'https://www.cisa.gov/secure-our-world',
    topics: 'Account security, phishing awareness and safer devices',
    entry: 'Beginner · no prerequisite',
    credential: 'Free learning resources. No course certificate.',
  },
} as const;
export type CourseId = keyof typeof courses;

export function focusScore(parts: {
  learning?: number;
  focus?: number;
  routine?: number;
  browsing?: number;
}) {
  const weighted = [
    [parts.learning, 40],
    [parts.focus, 30],
    [parts.routine, 20],
    [parts.browsing, 10],
  ] as const;
  let earned = 0;
  let total = 0;
  for (const [ratio, weight] of weighted) {
    if (ratio === undefined) continue;
    earned += Math.max(0, Math.min(1, ratio)) * weight;
    total += weight;
  }
  return total ? Math.round((100 * earned) / total) : undefined;
}

const pathDetails: Record<
  string,
  { tags: RegExp; degree: string; courseIds: CourseId[]; project: string }
> = {
  software: {
    tags: /coding|technology|fixing|computers|understand|problems/i,
    degree: 'Computer science, software engineering or computer applications',
    courseIds: ['cs50', 'mdn'],
    project: 'Build a small web tool that solves a problem you encounter each week.',
  },
  games: {
    tags: /games|gaming|interactive|animation|creativity/i,
    degree: 'Computer science, game development or interactive media',
    courseIds: ['godot', 'cs50'],
    project: 'Prototype a one-screen game with a clear objective and one mechanic.',
  },
  design: {
    tags: /design|art|creating|creativ|helping/i,
    degree: 'Interaction design, visual communication or human-computer interaction',
    courseIds: ['wai', 'mdn'],
    project: 'Design and test an accessible screen for a simple task.',
  },
  data: {
    tags: /math|logic|research|puzzles|data|experiment|science/i,
    degree: 'Statistics, data science, mathematics or computer science',
    courseIds: ['python', 'mlcc'],
    project: 'Explain a pattern in a small public dataset with a chart and a reproducible method.',
  },
  cyber: {
    tags: /security|fixing|puzzles|networks|technology/i,
    degree: 'Computer science, information technology or cybersecurity',
    courseIds: ['cisa', 'cs50'],
    project: 'Document a personal account security checklist and explain the purpose of each step.',
  },
  projects: {
    tags: /organizing|leading|business|helping|financial/i,
    degree: 'Business, operations or project management',
    courseIds: ['wai'],
    project: 'Plan a small event with a budget, roles and a realistic timeline.',
  },
  marketing: {
    tags: /business|entrepreneur|media|writing|videos|communication/i,
    degree: 'Marketing, communication or business administration',
    courseIds: ['mdn', 'wai'],
    project: 'Write a campaign brief and test it with two different audiences.',
  },
  animation: {
    tags: /animation|art|drawing|videos|creativ/i,
    degree: 'Animation, digital arts or interactive media',
    courseIds: ['keyframes', 'godot'],
    project: 'Animate a short scene and test whether the poses read clearly.',
  },
};
export function pathways(answers: Record<string, string[]>) {
  const selected = Object.values(answers).flat();
  return genZCareerPaths
    .map((path) => {
      const details = pathDetails[path.id]!;
      const matches = selected.filter((name) => details.tags.test(name));
      return { ...path, ...details, matches };
    })
    .sort((a, b) => b.matches.length - a.matches.length);
}
