import { create } from 'zustand';
import { experienceOptions, type Experience } from '@/features/onboarding/experience-data';
import { resetGuestWorkspace } from './workspace';
import { resetDemoJourney } from '@/features/genz/useGenZWorkspace';
import { useProfile } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { useFocus } from '@/store/focus-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { useJourney } from '@/features/onboarding/journey.store';

export const useDemoAccess = create<{ active: boolean; enable: () => void; disable: () => void }>(
  (set) => ({
    active: false,
    enable: () => set({ active: true }),
    disable: () => set({ active: false }),
  }),
);

export const useHydratedAccount = create<{ email: string | null }>(() => ({ email: null }));

export function resetDashboardPreview() {
  useHydratedAccount.setState({ email: null });
  useProfile.setState(useProfile.getInitialState(), true);
  useRewards.setState(useRewards.getInitialState(), true);
  useFocus.setState(useFocus.getInitialState(), true);
  useWellness.setState(useWellness.getInitialState(), true);
  useJourney.setState(useJourney.getInitialState(), true);
  resetGuestWorkspace();
  resetDemoJourney();
}

export function openDashboardDemo(experience: Experience, nickname: string) {
  resetDashboardPreview();
  useDemoAccess.getState().enable();
  useJourney.getState().selectExperience(experience);
  useJourney.getState().createProfile(nickname);
  useProfile.getState().update({
    previewName: nickname,
    previewExperience: experienceOptions[experience].title,
    cohort: experience === 'genZ' ? 'student' : 'professional',
  });
}
