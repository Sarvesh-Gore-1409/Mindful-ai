import { create } from 'zustand';
import type { Duration } from '@/store/onboarding-preview.store';
import type { Experience } from './experience-data';

export type Situation =
  '' | 'Studying' | 'Working' | 'Studying and working' | 'Exploring independently';

export interface JourneyAnswers {
  feeling: string;
  interests: string[];
  situation: Situation;
  goal: string;
  direction: '' | 'Yes, I have a target' | 'I’m exploring';
  career: string;
  distraction: string;
  duration: Duration | null;
  routine: string;
}

export const emptyAnswers: JourneyAnswers = {
  feeling: '',
  interests: [],
  situation: '',
  goal: '',
  direction: '',
  career: '',
  distraction: '',
  duration: null,
  routine: '',
};

interface Journey {
  experience: Experience | null;
  nickname: string;
  answers: JourneyAnswers;
  onboardingFinished: boolean;
  selectExperience: (experience: Experience) => void;
  createProfile: (nickname: string) => void;
  answer: (patch: Partial<JourneyAnswers>) => void;
  finish: () => void;
}

export const useJourney = create<Journey>((set) => ({
  experience: null,
  nickname: '',
  answers: emptyAnswers,
  onboardingFinished: false,
  selectExperience: (experience) => set({ experience }),
  createProfile: (nickname) =>
    set(({ experience }) => ({
      nickname,
      experience: experience ?? 'freely',
      answers: emptyAnswers,
      onboardingFinished: false,
    })),
  answer: (patch) => set(({ answers }) => ({ answers: { ...answers, ...patch } })),
  finish: () => set({ onboardingFinished: true }),
}));
