import { create } from 'zustand';
import { useAccountAccess, useSaveWorkspace } from '@/features/auth/account-api';
import { useProfile, type Profile } from '@/store/onboarding-preview.store';
import { initialJourney, journeySchema, type Journey } from './journey';

const useDemoJourney = create<{ journey: Journey }>(() => ({ journey: initialJourney }));
export function resetDemoJourney() {
  useDemoJourney.setState({ journey: initialJourney });
}

export function useGenZ() {
  return useProfile((state) => state.profile.previewExperience === 'Gen Z');
}

export function useGenZWorkspace() {
  const { account } = useAccountAccess();
  const mutation = useSaveWorkspace();
  const profile = useProfile((state) => state.profile);
  const demoJourney = useDemoJourney((state) => state.journey);
  const saved = account.data?.workspace.profile;
  const record: Record<string, unknown> =
    saved && typeof saved === 'object' && !Array.isArray(saved)
      ? (saved as Record<string, unknown>)
      : {};
  const migrated =
    record.previewExperience === 'Gen Z' && ('goals' in record || 'interests' in record);
  const journey = account.data
    ? (journeySchema.safeParse(record.genZJourney).data ??
      (migrated ? { ...initialJourney, step: 10, approved: true } : initialJourney))
    : demoJourney;
  const save = async (next: Journey, profileChanges?: Partial<Profile>) => {
    if (account.data) {
      await mutation.mutateAsync({
        section: 'profile',
        value: { ...profile, ...record, ...profileChanges, genZJourney: next },
      });
    } else {
      useDemoJourney.setState({ journey: next });
    }
    if (profileChanges) useProfile.getState().update(profileChanges);
  };
  return { journey, save, pending: mutation.isPending, error: mutation.error, profile };
}
