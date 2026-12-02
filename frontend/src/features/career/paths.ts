export const interests = [
  'Gaming and problem-solving',
  'Art and visual creativity',
  'Logic and mathematics',
  'Communication and teamwork',
  'Technology and programming',
  'Business and entrepreneurship',
];
export const workOptions = [
  'Building technology',
  'Designing creative experiences',
  'Analyzing information',
  'Helping people',
  'Managing projects',
  'Exploring new ideas',
];

export const careerPaths = [
  {
    id: 'software',
    title: 'Software development',
    description: 'Build practical software through programming and small projects.',
    skills: ['Programming', 'Debugging', 'Version control'],
    topics: [
      'Programming fundamentals',
      'Variables and control structures',
      'Functions and problem-solving',
      'Object-oriented programming',
      'Database fundamentals',
      'Web development fundamentals',
      'Build a beginner project',
    ],
    interests: [0, 4],
    work: [0],
  },
  {
    id: 'games',
    title: 'Game development',
    description: 'Turn problem-solving into playable experiences.',
    skills: ['Game logic', 'Prototyping', 'Playtesting'],
    topics: ['Sketch a simple game loop', 'Build a playable level', 'Playtest and refine'],
    interests: [0],
    work: [0, 5],
  },
  {
    id: 'design',
    title: 'UI / UX design',
    description: 'Design accessible experiences around real user needs.',
    skills: ['Wireframing', 'User research', 'Accessibility'],
    topics: [
      'Sketch a simple wireframe',
      'Prototype an accessible flow',
      'Test and refine the design',
    ],
    interests: [1],
    work: [1, 3],
  },
  {
    id: 'data',
    title: 'Data analytics',
    description: 'Use a dataset to answer a concrete question.',
    skills: ['Spreadsheets', 'SQL', 'Data visualization'],
    topics: ['Summarize a sample dataset', 'Write a SQL query', 'Build and explain a chart'],
    interests: [2],
    work: [2],
  },
  {
    id: 'projects',
    title: 'Project management',
    description: 'Help a team plan, communicate, and deliver work.',
    skills: ['Planning', 'Communication', 'Prioritization'],
    topics: ['Draft a one-page project brief', 'Set milestones and owners', 'Run a retrospective'],
    interests: [3, 5],
    work: [3, 4],
  },
  {
    id: 'marketing',
    title: 'Digital marketing',
    description: 'Research audiences and plan a clear campaign.',
    skills: ['Audience research', 'Copywriting', 'Measurement'],
    topics: ['Write a campaign brief', 'Design a message test', 'Review campaign outcomes'],
    interests: [3, 5],
    work: [1, 5],
  },
  {
    id: 'cyber',
    title: 'Cybersecurity fundamentals',
    description: 'Explore how organizations safeguard systems and information.',
    skills: ['Risk assessment', 'Networking basics', 'Security awareness'],
    topics: [
      'Map everyday security risks',
      'Review account security settings',
      'Draft a security checklist',
    ],
    interests: [4],
    work: [0, 2],
  },
] as const;

export type CareerPath = (typeof careerPaths)[number];

export function recommend(selectedInterests: string[], work: string) {
  const matches = careerPaths
    .map((path) => ({
      path,
      score:
        path.interests.filter((index) => selectedInterests.includes(interests[index] ?? ''))
          .length *
          2 +
        Number(path.work.some((index) => workOptions[index] === work)),
    }))
    .sort((a, b) => b.score - a.score);
  const results = matches
    .filter(({ score }) => score > 0)
    .map(({ path }) => path)
    .slice(0, 3);
  return results.length ? results : [careerPaths[0], careerPaths[2], careerPaths[3]];
}
