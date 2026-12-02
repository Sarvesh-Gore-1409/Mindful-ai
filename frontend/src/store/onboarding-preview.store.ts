import { create } from 'zustand';

export const experiences = {
  student: 'Gen Z / Student',
  professional: 'Millennial / Knowledge Worker',
};
export const activities = ['Movement', 'Rest', 'Creative', 'Reading'] as const;
export type Cohort = keyof typeof experiences;
export type Duration = 15 | 20 | 30;

export interface Profile {
  cohort: Cohort;
  previewName?: string;
  hiddenModules?: string[];
  previewExperience?: string;
  distraction?: string;
  target: string;
  goals: string;
  skills: string;
  interests: string[];
  work: string;
  duration: Duration;
  focus: number;
  hours: string;
  reduction: number;
  offline: string;
  reminders: boolean;
  path: string;
}

export const defaultProfile: Profile = {
  cohort: 'student',
  target: '',
  goals: '',
  skills: '',
  interests: [],
  work: '',
  duration: 20,
  focus: 25,
  hours: '',
  reduction: 30,
  offline: '',
  reminders: false,
  path: '',
};

export const useProfile = create<{ profile: Profile; update: (draft: Partial<Profile>) => void }>(
  (set) => ({
    profile: defaultProfile,
    update: (draft) => set(({ profile }) => ({ profile: { ...profile, ...draft } })),
  }),
);
