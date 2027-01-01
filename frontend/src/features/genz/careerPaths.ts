import { careerPaths } from '@/features/career/paths';

export const animationPath = {
  id: 'animation',
  title: '3D animation',
  description: 'Bring characters and objects to life through posing, timing and movement.',
  skills: ['Keyframes', 'Storyboarding', 'Posing', 'Timing'],
  topics: [
    'Set up a scene and add keyframes',
    'Control timing and spacing',
    'Pose a simple character',
    'Animate and review a short scene',
  ],
  interests: [0, 1],
  work: [1, 5],
} as const;

export const genZCareerPaths = [...careerPaths, animationPath] as const;
export type GenZCareerPath = (typeof genZCareerPaths)[number];

export const careerResources: Record<GenZCareerPath['id'], [string, string]> = {
  software: [
    'MDN web development course',
    'https://developer.mozilla.org/en-US/docs/Learn_web_development',
  ],
  games: [
    'Godot getting started',
    'https://docs.godotengine.org/en/stable/getting_started/introduction/index.html',
  ],
  design: ['W3C accessibility fundamentals', 'https://www.w3.org/WAI/fundamentals/'],
  data: ['PostgreSQL SQL tutorial', 'https://www.postgresql.org/docs/current/tutorial-sql.html'],
  projects: ['Scrum Guide', 'https://scrumguides.org/'],
  marketing: ['Google Search Central documentation', 'https://developers.google.com/search/docs'],
  cyber: ['CISA Secure Our World', 'https://www.cisa.gov/secure-our-world'],
  animation: [
    'Blender Education keyframe exercises',
    'https://education.blender.org/blender_education_badges/animation/foundation-badge-level-0/',
  ],
};
