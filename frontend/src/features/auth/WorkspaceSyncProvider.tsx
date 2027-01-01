import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { accountError, useSaveWorkspace, writeWithSession, type Account } from '@/features/auth/account-api';
import {
  detoxPlanSchema,
  rawRecord,
  sitePreferencesSchema,
  WorkspaceSyncContext,
  type DetoxPlanState,
  type ProfilePatch,
} from '@/features/auth/workspace-sync';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { useProfile, type Profile } from '@/store/onboarding-preview.store';
import { useWellness } from '@/store/wellness-preview.store';

function extractProfileUpdate(patch: ProfilePatch): Partial<Profile> {
  const { privacy: _privacy, sitePreferences: _sites, ...profileFields } = patch;
  void _privacy;
  void _sites;
  return profileFields;
}

export function WorkspaceSyncProvider({
  account,
  progressError,
  progressPending,
  onRetryProgress,
  children,
}: {
  account: Account;
  progressError: unknown;
  progressPending: boolean;
  onRetryProgress: () => void;
  children: ReactNode;
}) {
  const mutation = useSaveWorkspace();
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const lastAttemptRef = useRef<{ attempt: () => Promise<void>; successNotice?: string } | null>(
    null,
  );
  const profileRef = useRef<Record<string, unknown>>(rawRecord(account.workspace.profile));
  const browsingRef = useRef(
    browsingSchema.safeParse(account.workspace.browsing).data ?? { ...baseBrowsing },
  );

  useEffect(() => {
    profileRef.current = { ...profileRef.current, ...rawRecord(account.workspace.profile) };
  }, [account.workspace.profile]);

  useEffect(() => {
    const parsed = browsingSchema.safeParse(account.workspace.browsing).data;
    if (parsed) browsingRef.current = { ...baseBrowsing, ...parsed };
  }, [account.workspace.browsing]);

  const runAction = useCallback(
    async (attempt: () => Promise<void>, successNotice?: string): Promise<boolean> => {
      lastAttemptRef.current = { attempt, successNotice };
      setNotice('');
      try {
        await attempt();
        setActionError(null);
        setNotice(successNotice ?? '');
        return true;
      } catch (err) {
        setActionError(err);
        return false;
      }
    },
    [],
  );

  const saveProfilePatch = useCallback(
    async (patch: ProfilePatch, successNotice?: string): Promise<boolean> => {
      const profileFields = extractProfileUpdate(patch);
      if (Object.keys(profileFields).length > 0) {
        useProfile.getState().update(profileFields);
      }
      const nextValue = {
        ...rawRecord(account.workspace.profile),
        ...profileRef.current,
        ...patch,
      };
      profileRef.current = nextValue;
      return runAction(async () => {
        await mutation.mutateAsync({ section: 'profile', value: nextValue });
      }, successNotice);
    },
    [account.workspace.profile, mutation, runAction],
  );

  const saveDetox = useCallback(
    async (next: DetoxPlanState): Promise<boolean> => {
      const parsed = detoxPlanSchema.safeParse(next);
      if (!parsed.success) return false;
      const base = browsingSchema.safeParse(account.workspace.browsing).data ?? browsingRef.current;
      const nextBrowsing = { ...baseBrowsing, ...base, detox: parsed.data };
      browsingRef.current = nextBrowsing;
      return runAction(async () => {
        await mutation.mutateAsync({ section: 'browsing', value: nextBrowsing });
      });
    },
    [account.workspace.browsing, mutation, runAction],
  );

  const saveSitePreference = useCallback(
    async (name: string, category: 'learning' | 'recreation'): Promise<boolean> => {
      useWellness.getState().categorize(name, category);
      const currentSites =
        sitePreferencesSchema.safeParse(profileRef.current.sitePreferences).data ?? {};
      const nextSites = { ...currentSites, [name]: category };
      return saveProfilePatch({ sitePreferences: nextSites });
    },
    [saveProfilePatch],
  );

  const clearActivityData = useCallback(async (): Promise<boolean> => {
    const base = browsingSchema.safeParse(account.workspace.browsing).data ?? browsingRef.current;
    const nextBrowsing = { ...baseBrowsing, ...base, estimates: {}, apps: [] };
    browsingRef.current = nextBrowsing;
    return runAction(async () => {
      await mutation.mutateAsync({ section: 'browsing', value: nextBrowsing });
      await mutation.mutateAsync({ section: 'dailyUsage', value: { days: {} } });
      await writeWithSession('/activity/history', undefined, 'DELETE');
    });
  }, [account.workspace.browsing, mutation, runAction]);

  const retryLast = useCallback(async () => {
    if (!lastAttemptRef.current) return true;
    return runAction(lastAttemptRef.current.attempt, lastAttemptRef.current.successNotice);
  }, [runAction]);

  const value = useMemo(
    () => ({
      signedIn: true,
      account,
      pending: mutation.isPending,
      error: actionError,
      notice,
      retryLast,
      clearError: () => setActionError(null),
      saveProfilePatch,
      saveDetox,
      saveSitePreference,
      clearActivityData,
    }),
    [
      account,
      actionError,
      clearActivityData,
      mutation.isPending,
      notice,
      retryLast,
      saveDetox,
      saveProfilePatch,
      saveSitePreference,
    ],
  );

  return (
    <WorkspaceSyncContext.Provider value={value}>
      {Boolean(progressError) && (
        <div className="panel inset action-row" role="alert">
          <span>Could not sync recent activity progress: {accountError(progressError)}</span>
          <button
            type="button"
            className="btn-secondary"
            disabled={progressPending}
            onClick={onRetryProgress}
          >
            {progressPending ? 'Retrying…' : 'Retry save'}
          </button>
        </div>
      )}
      {children}
    </WorkspaceSyncContext.Provider>
  );
}
