import { z } from 'zod';

export const gameNames = [
  'Logic Master',
  'Memory Match',
  'Code Quest',
  'Brain Puzzle',
  'Career Quiz',
  'Knowledge Flashcards',
  'Decision Master',
  'Focus Challenge',
  'Sudoku',
  'Word Puzzles',
  'Quick Maths',
  'Pattern Recognition',
  'Reaction Time',
  'Snakes & Ladders',
  'Knowledge Flyer',
  'Cloud Jump Trivia',
  '3D Skill Runner',
  'Battle the Doomscroll Dragon',
] as const;
export const gameRoutes = [
  'logic-master',
  'memory-match',
  'code-quest',
  'brain-puzzle',
  'career-quiz',
  'flashcards',
  'decision-master',
  'focus-challenge',
  'sudoku',
  'word-puzzles',
  'quick-maths',
  'pattern-recognition',
  'reaction-time',
  'snake-ladders',
  'knowledge-flyer',
  'cloud-jump',
  'skill-runner',
  'doomscroll-dragon',
] as const;
export const gameLink = (name: Game) => '/dashboard/games/' + gameRoutes[gameNames.indexOf(name)];
export type Game = (typeof gameNames)[number];
const results = z.object({
  played: z.number().int().nonnegative(),
  best: z.number().int().min(0).max(100),
  lastRound: z
    .object({
      at: z.iso.datetime(),
      day: z.iso.date(),
      score: z.number().int().min(0).max(100),
      correct: z.number().int().min(0).max(100_000),
      answered: z.number().int().min(0).max(100_000),
      concepts: z.array(z.string().min(1).max(80)).max(20),
      missed: z.array(z.string().min(1).max(80)).max(20).optional(),
      xp: z.union([z.literal(0), z.literal(20)]),
    })
    .refine((round) => round.correct <= round.answered)
    .optional(),
  days: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .max(60)
    .optional(),
});
export const gamesSchema = z.partialRecord(z.enum(gameNames), results);
export type GameResults = z.infer<typeof gamesSchema>;
export const gameDescriptions: Record<Game, string> = {
  'Logic Master': 'Work through short reasoning problems.',
  'Memory Match': 'Turn over cards and remember where the pairs are.',
  'Code Quest': 'Predict program output and choose small code fixes.',
  'Brain Puzzle': 'Solve number patterns and a Sudoku-style clue.',
  'Career Quiz': 'Explore the skills behind different roles.',
  'Knowledge Flashcards': 'Practice recalling ideas about learning and technology.',
  'Decision Master': 'Practice making choices when priorities compete.',
  'Focus Challenge': 'Give close attention to details and patterns.',
  Sudoku: 'Fill a four-by-four number grid.',
  'Word Puzzles': 'Unscramble words and spot letter patterns.',
  'Quick Maths': 'Warm up with three short sums.',
  'Pattern Recognition': 'Find the missing piece in each sequence.',
  'Reaction Time': 'Wait for the cue and test your reflexes.',
  'Snakes & Ladders':
    'Roll across a 100-square board. Answer questions to climb ladders and avoid slides.',
  'Knowledge Flyer': 'Fly through gates and pause at knowledge checkpoints.',
  'Cloud Jump Trivia': 'Jump from cloud to cloud by answering questions at your own pace.',
  '3D Skill Runner': 'Choose lanes, avoid notification obstacles and race through knowledge gates.',
  'Battle the Doomscroll Dragon':
    'Answer concept questions to power up a turn-based fantasy battle.',
};
type Question = { prompt: string; options: string[]; correct: number; explain: string };
export const questions: Record<
  Exclude<
    Game,
    | 'Memory Match'
    | 'Knowledge Flashcards'
    | 'Sudoku'
    | 'Reaction Time'
    | 'Snakes & Ladders'
    | 'Knowledge Flyer'
    | 'Cloud Jump Trivia'
    | '3D Skill Runner'
    | 'Battle the Doomscroll Dragon'
  >,
  Question[]
> = {
  'Word Puzzles': [
    {
      prompt: 'Unscramble HPAEC to name a fruit.',
      options: ['Peach', 'Cheap', 'Each'],
      correct: 0,
      explain: 'The clue is a stone fruit with a soft skin.',
    },
    {
      prompt: 'Which word is spelled the same forwards and backwards?',
      options: ['Mint', 'Level', 'Peach'],
      correct: 1,
      explain: 'LEVEL reads identically in both directions.',
    },
    {
      prompt: 'Find the word that shares a root with “replay”.',
      options: ['Repeat', 'Layer', 'Playful'],
      correct: 2,
      explain: 'Replay and playful both use “play”.',
    },
  ],
  'Quick Maths': [
    {
      prompt: 'What is 18 + 27?',
      options: ['35', '45', '55'],
      correct: 1,
      explain: '18 + 20 + 7 equals 45.',
    },
    {
      prompt: 'What is 7 × 8?',
      options: ['54', '64', '56'],
      correct: 2,
      explain: 'Seven groups of eight add up to 56.',
    },
    {
      prompt: 'What is one quarter of 80?',
      options: ['20', '16', '25'],
      correct: 0,
      explain: '80 divided by 4 equals 20.',
    },
  ],
  'Pattern Recognition': [
    {
      prompt: '2, 4, 8, 16… What comes next?',
      options: ['24', '32', '36'],
      correct: 1,
      explain: 'Each number doubles.',
    },
    {
      prompt: 'Circle, triangle, square, circle… What comes next?',
      options: ['Triangle', 'Circle', 'Square'],
      correct: 0,
      explain: 'The same three shapes repeat.',
    },
    {
      prompt: 'A, C, F, J… What comes next?',
      options: ['L', 'M', 'O'],
      correct: 2,
      explain: 'Move 2, 3, 4, then 5 positions along the alphabet.',
    },
  ],
  'Logic Master': [
    {
      prompt: 'All roses are flowers. A tulip is a flower. Does it follow that a tulip is a rose?',
      options: ['Yes', 'No', 'Only in summer'],
      correct: 1,
      explain: 'The statement only tells you that roses belong to the larger group of flowers.',
    },
    {
      prompt: 'Mira arrived before Jo. Jo arrived before Sam. Who arrived last?',
      options: ['Mira', 'Sam', 'Jo'],
      correct: 1,
      explain: 'Sam arrived after both Mira and Jo.',
    },
    {
      prompt: 'A ticket is needed to enter. Alex entered. What follows?',
      options: ['Alex bought the ticket', 'Alex had a ticket', 'Alex arrived first'],
      correct: 1,
      explain: 'You know Alex had a ticket, but you do not know how they obtained it.',
    },
  ],
  'Code Quest': [
    {
      prompt: 'What does console.log([2, 4, 6].length) print?',
      options: ['6', '3', '2'],
      correct: 1,
      explain: 'The length is the number of items in the array.',
    },
    {
      prompt: 'Which expression checks whether points is at least 10?',
      options: ['points === 10', 'points < 10', 'points >= 10'],
      correct: 2,
      explain: 'The greater-than-or-equal operator includes both 10 and larger values.',
    },
    {
      prompt: 'What does Python print for len("peach")?',
      options: ['4', '5', 'peach'],
      correct: 1,
      explain: 'The string has five characters.',
    },
  ],
  'Brain Puzzle': [
    {
      prompt: 'A 4×4 Sudoku row contains 1, 4, _, 2. Which number must fill the blank?',
      options: ['4', '3', '1'],
      correct: 1,
      explain: 'Each row uses the numbers 1 through 4 once.',
    },
    {
      prompt: 'Find the next number in 1, 4, 9, 16, __.',
      options: ['23', '32', '25'],
      correct: 2,
      explain: 'The sequence uses consecutive squares: 1², 2², 3², 4², and 5².',
    },
    {
      prompt: 'Find the number that completes 6 + __ = 3 × 5.',
      options: ['12', '9', '15'],
      correct: 1,
      explain: 'Three times five is 15, and 15 minus 6 is 9.',
    },
  ],
  'Career Quiz': [
    {
      prompt: 'Which activity is typical of a user experience researcher?',
      options: [
        'Managing a database backup',
        'Interviewing people about a prototype',
        'Reconciling invoices',
      ],
      correct: 1,
      explain:
        'Researchers observe and interview people to understand where a product is hard to use.',
    },
    {
      prompt: 'What is an example of a data analyst’s work?',
      options: [
        'Comparing monthly trends in a report',
        'Ordering new laptops',
        'Recording a voiceover',
      ],
      correct: 0,
      explain: 'Analysts interpret patterns and communicate what the data supports.',
    },
    {
      prompt: 'Which small project would help you explore software development?',
      options: [
        'Memorizing company logos',
        'Building a calculator and testing its inputs',
        'Skimming job titles',
      ],
      correct: 1,
      explain:
        'Building a small working feature gives you experience with writing, testing and debugging code.',
    },
  ],
  'Decision Master': [
    {
      prompt:
        'Your colleague is waiting for one detail from you, and you have ten minutes before a long meeting. What should you try first?',
      options: [
        'Rewrite the whole project plan',
        'Wait until the meeting ends',
        'Share the needed detail or say when you can confirm it',
      ],
      correct: 2,
      explain: 'A short update can unblock the colleague or give them a reliable expectation.',
    },
    {
      prompt:
        'Two deadlines conflict and you cannot finish both. What is a constructive next step?',
      options: [
        'Agree on priorities and communicate the trade-off',
        'Keep quiet and work on the easier task',
        'Promise to finish both immediately',
      ],
      correct: 0,
      explain: 'Discussing priorities allows people to change scope or timing based on the impact.',
    },
    {
      prompt:
        'Someone suggests a change that seems unhelpful. Which response best opens a discussion?',
      options: [
        'Ignore it',
        'Ask what problem they hope to solve',
        'Reject it before hearing the context',
      ],
      correct: 1,
      explain:
        'Understanding the problem can reveal better options and clarify what the suggestion is trying to achieve.',
    },
  ],
  'Focus Challenge': [
    {
      prompt: 'Which option matches the order exactly: Moon · Leaf · Sun · Leaf?',
      options: ['Moon · Sun · Leaf · Leaf', 'Moon · Leaf · Leaf · Sun', 'Moon · Leaf · Sun · Leaf'],
      correct: 2,
      explain: 'Both leaves and their positions matter.',
    },
    {
      prompt: 'In “peach, pear, plum, peach, pear”, which fruit appears once?',
      options: ['Plum', 'Pear', 'Peach'],
      correct: 0,
      explain: 'Peach and pear each appear twice.',
    },
    {
      prompt: 'Find the only code with two consecutive 7s.',
      options: ['7272', '2772', '2727'],
      correct: 1,
      explain: '2772 has 7 in both middle positions.',
    },
  ],
};
export const flashcards = [
  ['What is spaced repetition?', 'Reviewing at intervals that grow as you remember the material.'],
  [
    'What is active recall?',
    'Trying to retrieve an answer from memory before checking your notes.',
  ],
  [
    'How can you verify a link before signing in?',
    'Review the web address and open the official site yourself if you are unsure.',
  ],
  [
    'What makes a practice goal measurable?',
    'It states a result you can check, such as finishing and running one example.',
  ],
] as const;

export function recommendGames(experience?: string, interests: string[] = []): Game[] {
  if (
    interests.some((interest) => /code|software|technology|computer|gaming|program/i.test(interest))
  )
    return ['Code Quest', 'Logic Master'];
  if (interests.some((interest) => /writing|business|manage|career|communicat/i.test(interest)))
    return ['Decision Master', 'Career Quiz'];
  if (experience === 'Gen Z') return ['Logic Master', 'Brain Puzzle'];
  if (experience === 'Millennials') return ['Decision Master', 'Career Quiz'];
  if (experience === 'Gen X') return ['Knowledge Flashcards', 'Memory Match'];
  return ['Focus Challenge', 'Memory Match'];
}
