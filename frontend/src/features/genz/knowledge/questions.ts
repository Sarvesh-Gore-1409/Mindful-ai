import { z } from 'zod';

const question = z
  .object({
    concept: z.string().trim().min(1).max(80),
    prompt: z.string().trim().min(1).max(240),
    options: z.array(z.string().trim().min(1).max(100)).min(2).max(4),
    correct: z.number().int().nonnegative(),
    explanation: z.string().trim().min(1).max(400),
  })
  .refine(
    (item) =>
      item.correct < item.options.length && new Set(item.options).size === item.options.length,
  );
export const knowledgeQuestionsSchema = z.array(question).min(1).max(30);
export type Question = z.infer<typeof question>;
export const topics = [
  'General knowledge',
  'Mathematics',
  'Logical reasoning',
  'Science',
  'Programming',
  'Career concepts',
  'Digital literacy',
] as const;
export type Topic = (typeof topics)[number];
type Cards = [string, string, string[], number, string][];
const general: Cards = [
  [
    'Active recall',
    'Which approach practices active recall?',
    ['Reread the same page', 'Explain the idea from memory', 'Highlight every sentence'],
    1,
    'Retrieving an idea without looking shows what you can recall independently.',
  ],
  [
    'Learning habits',
    'What makes a next step actionable?',
    ['A specific task you can finish', 'An indefinite ambition', 'A promise to be perfect'],
    0,
    'A specific task makes it easy to start and recognize progress.',
  ],
  [
    'Information literacy',
    'What is a primary source?',
    ['A summary of several articles', 'An original record or work', 'An opinion about a review'],
    1,
    'Primary sources offer firsthand evidence or the original material.',
  ],
  [
    'Reflection',
    'What should you record after a practice session?',
    ['Only your final score', 'Every word you read', 'One thing learned and one question'],
    2,
    'A short reflection gives you material for the next practice session.',
  ],
];
const math: Cards = [
  ['Ratios', 'What is 25% of 64?', ['16', '8', '48'], 0, 'A quarter of 64 is 64 ÷ 4 = 16.'],
  [
    'Order of operations',
    'Calculate 3 + 4 × 2.',
    ['14', '11', '9'],
    1,
    'Multiply first, then add.',
  ],
  [
    'Coordinates',
    'In (3, 5), what is the x-coordinate?',
    ['5', '3', '8'],
    1,
    'The first value gives horizontal position.',
  ],
  [
    'Averages',
    'What is the mean of 3, 5 and 10?',
    ['5', '6', '9'],
    1,
    'The sum is 18. Divide by the three values.',
  ],
];
const programming: Cards = [
  [
    'Variables',
    'What is a variable useful for?',
    ['Giving a value a name', 'Replacing all functions', 'Preventing output'],
    0,
    'A variable lets a program refer to a stored value.',
  ],
  [
    'Loops',
    'Which tool repeats a step while a condition holds?',
    ['A comment', 'A loop', 'A constant'],
    1,
    'A loop evaluates whether to repeat its body.',
  ],
  [
    'Inheritance',
    'Which OOP concept lets a subclass inherit behavior?',
    ['Encapsulation', 'Inheritance', 'Abstraction', 'Polymorphism'],
    1,
    'Inheritance lets a subclass reuse or extend behavior defined by a superclass.',
  ],
  [
    'Databases',
    'Which SQL keyword retrieves rows?',
    ['DELETE', 'INSERT', 'SELECT'],
    2,
    'SELECT returns rows that match the query.',
  ],
];
const digital: Cards = [
  [
    'Authentication',
    'Which adds a second verification step?',
    ['Two-factor authentication', 'A longer screen timeout', 'A different display name'],
    0,
    'A second factor adds a separate check beyond a password.',
  ],
  [
    'Privacy',
    'Which data should an app ask for first?',
    ['Every detail possible', 'Only what is needed', 'All browser activity'],
    1,
    'Data minimization collects only information needed for the task.',
  ],
  [
    'Digital wellbeing',
    'How can you protect a planned focus block?',
    [
      'Open more tabs',
      'Disable important accessibility controls',
      'Silence optional interruptions',
    ],
    2,
    'Reducing notifications creates fewer interruptions while leaving useful controls available.',
  ],
  [
    'Trustworthy links',
    'What should you verify in a sign-in link?',
    ['The hostname', 'The font', 'Only the logo'],
    0,
    'The hostname identifies where the credentials would be sent.',
  ],
];
const design: Cards = [
  [
    'Visual hierarchy',
    'Which change helps an important heading stand out?',
    [
      'Give every element the same weight',
      'Use scale and spacing intentionally',
      'Add extra navigation',
    ],
    1,
    'Differences in size, color and space guide the eye.',
  ],
  [
    'Accessibility',
    'What should a control have besides color?',
    ['A text or shape cue', 'An invisible label', 'A second background'],
    0,
    'An additional cue helps users who cannot distinguish the colors.',
  ],
  [
    'Typography',
    'Which typically improves paragraph readability?',
    ['Very long lines', 'A readable line length', 'Random line spacing'],
    1,
    'Moderate line length makes the next line easier to find.',
  ],
  [
    'Prototyping',
    'Why test a basic prototype?',
    [
      'To avoid user feedback',
      'To confirm a final color palette',
      'To find confusing interactions early',
    ],
    2,
    'An early test identifies problems before detailed implementation.',
  ],
];
const science: Cards = [
  [
    'Gravity',
    'What causes a freely released object to fall near Earth?',
    ['Gravity', 'Friction', 'Magnetism'],
    0,
    'Earth’s gravity accelerates it toward the ground.',
  ],
  [
    'Energy',
    'Which energy is associated with motion?',
    ['Chemical', 'Kinetic', 'Sound only'],
    1,
    'Kinetic energy depends on mass and speed.',
  ],
  [
    'Experiment design',
    'Why change one factor at a time?',
    ['To hide results', 'To test its effect', 'To remove the need for observations'],
    1,
    'Holding other factors steady makes the effect easier to isolate.',
  ],
  [
    'Light',
    'Why can you see a non-glowing object?',
    [
      'It creates its own sunlight',
      'It stays at a constant temperature',
      'It reflects light toward your eyes',
    ],
    2,
    'Reflected light reaches your eyes and lets you see the object.',
  ],
];
const logic: Cards = [
  [
    'Sequences',
    'What follows 2, 4, 8, 16?',
    ['24', '32', '30'],
    1,
    'Each term doubles the previous one.',
  ],
  [
    'Deduction',
    'All blue circles are shapes. Which must be true?',
    ['Every shape is blue', 'A blue circle is a shape', 'Every shape is a circle'],
    1,
    'The statement applies only to blue circles.',
  ],
  [
    'Ordering',
    'A is before B. B is before C. Which is first?',
    ['A', 'B', 'C'],
    0,
    'A is earlier than B, and B precedes C.',
  ],
  [
    'Complements',
    'There are 12 cards and 5 are red. How many are not red?',
    ['5', '6', '7'],
    2,
    'Subtract 5 from the total of 12.',
  ],
];
const games: Cards = [
  [
    'Game loops',
    'What happens in a game loop?',
    [
      'State updates and rendering repeat',
      'The game restarts after every input',
      'A level is exported',
    ],
    0,
    'A loop updates the simulation and displays the current state.',
  ],
  [
    'Collision detection',
    'What does collision detection determine?',
    ['The screen brightness', 'Whether objects overlap', 'The length of the soundtrack'],
    1,
    'Collision checks detect when objects touch or overlap.',
  ],
  [
    'Physics',
    'Which action moves a falling player upwards in a typical game?',
    ['Reduce display size', 'Remove all controls', 'Apply a jump impulse'],
    2,
    'An impulse changes the player’s velocity immediately.',
  ],
  [
    'Playtesting',
    'Why observe a new player?',
    ['To spot where the rules are confusing', 'To skip level design', 'To decide the game title'],
    0,
    'A new player reveals friction that the designer may miss.',
  ],
];
const animation: Cards = [
  [
    'Keyframes',
    'What does a keyframe record?',
    ['A scene setting at a specific frame', 'The final video file', 'Every move of the mouse'],
    0,
    'A keyframe records a value such as position at a chosen frame.',
  ],
  [
    'Timing and spacing',
    'What usually makes an object appear to move faster?',
    [
      'Equal poses on every frame',
      'More distance between consecutive positions',
      'Turning off the timeline',
    ],
    1,
    'More distance per frame increases apparent speed.',
  ],
  [
    'Posing',
    'Why test a pose as a silhouette?',
    ['To change the scene scale', 'To replace textures', 'To see whether the action reads clearly'],
    2,
    'A clear silhouette helps viewers read the pose without relying on details.',
  ],
  [
    'Animation review',
    'What can you check by replaying a short test?',
    ['Timing and readability', 'The brand of the computer', 'Whether the file has a shorter name'],
    0,
    'Reviewing a test helps you adjust timing and clarity before polishing.',
  ],
];
const careerBanks: Record<string, Cards> = {
  animation,
  software: programming,
  games,
  design,
  cyber: digital,
  data: [...math.slice(0, 3), programming[3]!],
  marketing: design,
  projects: general,
};
export function chooseQuestions(topic: Topic, path: string, advanced: boolean) {
  const byTopic: Record<Topic, Cards> = {
    'General knowledge': general,
    Mathematics: math,
    'Logical reasoning': logic,
    Science: science,
    Programming: programming,
    'Career concepts': careerBanks[path] ?? general,
    'Digital literacy': digital,
  };
  const selected = byTopic[topic];
  const deck = advanced
    ? [
        ...selected.slice(2),
        ...logic.filter((card) => !selected.includes(card)).slice(0, 2),
        ...selected.slice(0, 2),
      ]
    : selected;
  return knowledgeQuestionsSchema.parse(
    deck.map(([concept, prompt, options, correct, explanation]) => ({
      concept,
      prompt,
      options,
      correct,
      explanation,
    })),
  );
}
