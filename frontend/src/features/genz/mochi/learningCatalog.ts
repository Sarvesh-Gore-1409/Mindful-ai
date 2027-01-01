import { careerResources, genZCareerPaths } from '../careerPaths';

type TrackId = 'software' | 'games' | 'design' | 'cyber' | 'ml';
type Video = {
  id: string;
  title: string;
  channel: string;
  seconds: number;
  topic: string;
  description: string;
};
const video = (
  id: string,
  title: string,
  seconds: number,
  topic: string,
  description: string,
  channel = 'Fireship',
): Video => ({ id, title, seconds, topic, description, channel });

const javascript = video(
  'DHjqpvDnNGE',
  'JavaScript in 100 Seconds',
  156,
  'Programming fundamentals',
  'A short preview of the JavaScript language.',
);
const git = video(
  'hwP7WQkmECE',
  'Git Explained in 100 Seconds',
  117,
  'Version control',
  'See how commits and branches track changes.',
);
const flexbox = video(
  'phWxA89Dy94',
  'Learn Flexbox in 8 Minutes',
  540,
  'HTML and CSS',
  'CSS layout for responsive designs.',
  'Slaying The Dragon',
);
const introJs = video(
  'W6NZfCO5SIk',
  'JavaScript Tutorial for Beginners: Learn JavaScript in 1 Hour',
  2897,
  'Programming fundamentals',
  'Work through variables, types, functions and objects.',
  'Programming with Mosh',
);
const godot = video(
  'QKgTZWbwD1U',
  'Godot in 100 Seconds',
  160,
  'Game engines',
  'See how scenes and nodes fit together.',
);
const bias = video(
  'EuBBz3bI-aA',
  'Machine Learning Fundamentals: Bias and Variance',
  396,
  'Model evaluation',
  'Learn why a model can underfit or overfit.',
  'StatQuest with Josh Starmer',
);
const python = video(
  'x7X9w_GIm1s',
  'Python in 100 Seconds',
  144,
  'Python programming',
  'A quick introduction to Python and its syntax.',
);
const dns = video(
  '5o8CwafCxnU',
  'The Internet: IP Addresses & DNS',
  404,
  'Network fundamentals',
  'Learn how names and addresses help computers find one another.',
  'Code.org',
);
const tracks = {
  software: {
    topics: [
      'Programming fundamentals',
      'HTML and CSS',
      'JavaScript',
      'React',
      'Java and Spring Boot',
      'SQL and MySQL',
      'REST APIs',
      'Version control',
      'Testing',
      'Deployment',
    ],
    videos: [javascript, introJs, flexbox, git],
    book: ['Eloquent JavaScript', 'Marijn Haverbeke', 'https://eloquentjavascript.net/'],
    practice: [
      'MDN Learn Web Development',
      'https://developer.mozilla.org/en-US/docs/Learn_web_development',
      'Build a page with a form, then add input validation and test it.',
    ],
  },
  games: {
    topics: [
      'Game loops',
      'Scenes and nodes',
      'Input and movement',
      'Game physics',
      'Level design',
      'Animation',
      'Playtesting',
    ],
    videos: [godot],
    book: ['Game Programming Patterns', 'Robert Nystrom', 'https://gameprogrammingpatterns.com/'],
    practice: [
      'Godot getting started',
      'https://docs.godotengine.org/en/stable/getting_started/introduction/index.html',
      'Make a small scene and move one character with keyboard input.',
    ],
  },
  design: {
    topics: [
      'User research',
      'Wireframing',
      'Visual hierarchy',
      'Accessibility',
      'Responsive layout',
      'Usability testing',
    ],
    videos: [flexbox],
    book: [
      'The Design of Everyday Things',
      'Don Norman',
      'https://openlibrary.org/isbn/9780465050659',
    ],
    practice: [
      'W3C accessibility fundamentals',
      'https://www.w3.org/WAI/fundamentals/',
      'Sketch one task flow, then test whether each control is understandable without color.',
    ],
  },
  cyber: {
    topics: [
      'Network fundamentals',
      'Operating systems',
      'Account security',
      'Access control',
      'Secure design',
      'Defensive monitoring',
    ],
    videos: [dns],
    book: ['Security Engineering', 'Ross Anderson', 'https://www.cl.cam.ac.uk/~rja14/book.html'],
    practice: [
      'CISA Secure Our World',
      'https://www.cisa.gov/secure-our-world',
      'Review a personal account’s security settings and explain the purpose of multifactor authentication.',
    ],
  },
  ml: {
    topics: [
      'Python programming',
      'Probability and statistics',
      'Data preparation',
      'Model evaluation',
      'Machine learning',
      'Neural networks',
      'Practical projects',
    ],
    videos: [python, bias],
    book: [
      'An Introduction to Statistical Learning',
      'Gareth James, Daniela Witten, Trevor Hastie, Robert Tibshirani and Jonathan Taylor',
      'https://www.statlearning.com/',
    ],
    practice: [
      'Google Machine Learning Crash Course',
      'https://developers.google.com/machine-learning/crash-course',
      'Compare training and validation scores and write down what an overfit model would look like.',
    ],
  },
} as const;

export function learningTrackKey(value: string): TrackId | undefined {
  const source = value.toLowerCase();
  return /machine learning|ai.?ml|artificial intelligence/.test(source)
    ? 'ml'
    : /game/.test(source)
      ? 'games'
      : /cyber|security/.test(source)
        ? 'cyber'
        : /design|ux/.test(source)
          ? 'design'
          : /software|program|full.?stack|coding|web dev/.test(source)
            ? 'software'
            : undefined;
}

export function learningTrack(goal: string, path: string, interests = '') {
  const source = (goal || path || interests).toLowerCase();
  const match = learningTrackKey(source);
  if (match) return tracks[match];
  const career = genZCareerPaths.find(
    (item) => item.id === path || item.title.toLowerCase() === source,
  );
  if (career)
    return {
      topics: career.topics,
      videos: [] as Video[],
      book: undefined,
      practice: [
        ...careerResources[career.id],
        'Work through a small example, then try it again with one change.',
      ] as [string, string, string],
    };
  return {
    topics: [
      'Choose a first skill',
      'Practice the fundamentals',
      'Build a small project',
      'Review and share your work',
    ],
    videos: [] as Video[],
    book: undefined,
    practice: undefined,
  };
}

export function matchVideos(videos: readonly Video[], concept: string, duration: number) {
  const keywords = concept
    .toLowerCase()
    .split(/\W+/)
    .filter((word) => word.length > 3);
  const seconds = Math.max(0, duration * 60 - 60);
  return [...videos].sort((a, b) => {
    const relevance = (entry: Video) =>
      keywords.filter((word) => entry.topic.toLowerCase().includes(word)).length;
    return (
      relevance(b) - relevance(a) ||
      Number(b.seconds <= seconds) - Number(a.seconds <= seconds) ||
      a.seconds - b.seconds
    );
  });
}

export function videoPlan(seconds: number, minutes: number) {
  if (!minutes) return { fits: false, watch: 0, practice: 0, parts: 0 };
  const watch = Math.min(
    Math.ceil(seconds / 60),
    Math.max(1, minutes - Math.min(5, Math.floor(minutes / 3))),
  );
  const fits = watch * 60 >= seconds;
  return { fits, watch, practice: minutes - watch, parts: Math.ceil(seconds / (watch * 60)) };
}
