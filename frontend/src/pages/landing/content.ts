export const navigation = [
  ['Home', '#home'],
  ['About Us', '#about'],
  ['Features', '#features'],
  ['How It Works', '#how'],
  ['Contact Us', '#contact'],
] as const;

export const pillars = [
  ['Digital wellness', 'Make deliberate choices around screens and take breaks that fit your day.'],
  [
    'Artificial intelligence',
    'Explore how a conversational companion could help you reflect and move forward.',
  ],
  ['Career discovery', 'Connect interests to strengths, skills and possible career paths.'],
  ['Personal growth', 'Practice small habits and keep track of the skills you want to build.'],
] as const;

export const journey = [
  'Create your profile',
  'Tell us about your interests',
  'Meet your animated AI companion',
  'Discover your career possibilities',
  'Build your personalized timetable',
  'Understand your digital habits',
  'Learn, play and track your progress',
];

export const careers = {
  Gaming: ['Pattern recognition', 'Game design', 'Prototyping', 'Sketch a playable game loop'],
  Technology: ['Problem-solving', 'Software development', 'Programming', 'Build a simple web page'],
  'Art and design': [
    'Visual storytelling',
    'UI design',
    'Wireframing',
    'Sketch an accessible screen',
  ],
  Mathematics: [
    'Quantitative reasoning',
    'Data analytics',
    'Data visualization',
    'Chart a small sample dataset',
  ],
  Business: [
    'Strategic thinking',
    'Project management',
    'Planning',
    'Draft a one-page project brief',
  ],
  Communication: [
    'Active listening',
    'Digital marketing',
    'Audience research',
    'Write a campaign brief',
  ],
} as const;

export const wellness = [
  ['Awareness', 'Notice when and why you reach for a screen.', 64],
  ['Gentle Nudges', 'Try one focused block and an optional offline break.', 43],
  ['Intentional Habits', 'Review what helped and keep the practices that fit.', 29],
] as const;

export const games = {
  'Code Quest': [
    'Which value does 3 + 4 return?',
    ['7', '34', '1'],
    0,
    'The plus operator adds two numbers.',
  ],
  'Logic Master': [
    'What comes next in 2, 4, 8, 16?',
    ['20', '24', '32'],
    2,
    'Each number is twice the previous number.',
  ],
  'Career Quiz': [
    'Which task is typical of a data analyst?',
    ['Repair a screen', 'Look for patterns in a dataset', 'Set a site password'],
    1,
    'Analysts organize and interpret data to answer questions.',
  ],
  'Skill Match': [
    'Which skill helps you test a design idea quickly?',
    ['Prototyping', 'Bookkeeping', 'Filing'],
    0,
    'A prototype makes an idea concrete enough to try and refine.',
  ],
  'Knowledge Flashcards': [
    'What does HTML describe?',
    ['Page structure', 'Network speed', 'Database security'],
    0,
    'HTML gives content its structure and meaning.',
  ],
  'Career Scenario Challenge': [
    'A project is unclear. What is a useful first step?',
    ['Pick colors', 'Define the desired outcome', 'Schedule a launch'],
    1,
    'A clear outcome helps the team prioritize decisions.',
  ],
} as const;

export const questions = [
  [
    'What is MindfulStep AI?',
    'A digital wellness and learning prototype with focus timers, career exploration, and sample wellness tools.',
  ],
  [
    'Does the animated companion use live AI?',
    'The landing companion uses scripted demo responses. The page does not capture audio.',
  ],
  [
    'How does career discovery work?',
    'The interactive preview connects your choices to illustrative career pathways and beginner skills.',
  ],
  [
    'Which experience should I pick?',
    'Choose the Student or Knowledge Worker experience that fits your goals. You can change it under Settings.',
  ],
  [
    'Does it monitor my browser?',
    'This demo uses example data. Live browser activity monitoring would require consent and a supported extension.',
  ],
  [
    'Can I customize the timetable?',
    'The landing preview lets you explore example days. Onboarding lets you set preferred work or study hours.',
  ],
  [
    'Can I try the educational games?',
    'Yes. Choose a game on this page to try a sample question and see an explanation.',
  ],
  [
    'What happens to my data?',
    'Landing interactions stay in page memory. The live service connection checks use health endpoints.',
  ],
] as const;
