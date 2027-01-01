import { BriefcaseBusiness, Coffee, Sparkles, Zap } from 'lucide-react';

export const cohortCards = {
  genZ: {
    title: 'Gen Z / Student',
    login: 'Gen Z Login',
    detail: 'Study, explore careers and build skills.',
    icon: Zap,
  },
  millennial: {
    title: 'Gen Millennial / Professional',
    login: 'Gen Millennial Login',
    detail: 'Grow your career and protect time outside work.',
    icon: Coffee,
  },
  genX: {
    title: 'Gen X / Mid-Career & Executive',
    login: 'Gen X Login',
    detail: 'Lead, learn and make room for balance.',
    icon: BriefcaseBusiness,
  },
  freely: {
    title: 'Explore Freely / Guest Learner',
    login: 'Explore Freely Login',
    detail: 'Follow your interests without an age label.',
    icon: Sparkles,
  },
} as const;
