import { createContext, useContext } from 'react';
import { z } from 'zod';
import type { Account } from '@/features/auth/account-api';
import { browsingSchema } from '@/features/workspace/browsing';
import type { Profile } from '@/store/onboarding-preview.store';
import { useWellness } from '@/store/wellness-preview.store';

export const standardPrivacySchema = z.object({
  consent: z.boolean().default(false),
  collectDuration: z.boolean().default(false),
  paused: z.boolean().default(true),
  shareWithAi: z.boolean().default(false),
  retentionDays: z.union([z.literal(30), z.literal(90)]).default(30),
  excluded: z.array(z.string().max(200)).max(30).default([]),
});

export type StandardPrivacy = z.infer<typeof standardPrivacySchema>;

export const defaultStandardPrivacy: StandardPrivacy = standardPrivacySchema.parse({});

export const sitePreferencesSchema = z.record(z.string(), z.enum(['learning', 'recreation']));

export const detoxPlanSchema = z.object({
  targets: z.tuple([
    z.number().int().min(0).max(240),
    z.number().int().min(0).max(240),
    z.number().int().min(0).max(240),
  ]),
  completed: z.array(z.number().int().min(0).max(2)).max(3),
  paused: z.boolean(),
});

export type DetoxPlanState = z.infer<typeof detoxPlanSchema>;

export type ProfilePatch = Partial<Profile> & {
  privacy?: StandardPrivacy;
  sitePreferences?: Record<string, 'learning' | 'recreation'>;
};

export type WorkspaceSyncValue = {
  signedIn: boolean;
  account: Account | null;
  pending: boolean;
  error: unknown;
  notice: string;
  retryLast: (() => Promise<boolean>) | null;
  clearError: () => void;
  saveProfilePatch: (patch: ProfilePatch, notice?: string) => Promise<boolean>;
  saveDetox: (next: DetoxPlanState) => Promise<boolean>;
  saveSitePreference: (name: string, category: 'learning' | 'recreation') => Promise<boolean>;
  clearActivityData: () => Promise<boolean>;
};

export function rawRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {};
}

export const WorkspaceSyncContext = createContext<WorkspaceSyncValue>({
  signedIn: false,
  account: null,
  pending: false,
  error: null,
  notice: '',
  retryLast: null,
  clearError: () => {},
  saveProfilePatch: async () => true,
  saveDetox: async () => true,
  saveSitePreference: async () => true,
  clearActivityData: async () => true,
});

export function useWorkspaceSync() {
  return useContext(WorkspaceSyncContext);
}

export function hydrateWellnessFromAccount(account: Account, lastOfflineId: number) {
  const savedBrowsing = browsingSchema.safeParse(account.workspace.browsing).data;
  const rawProfile = rawRecord(account.workspace.profile);
  const parsedSites = sitePreferencesSchema.safeParse(rawProfile.sitePreferences).data;
  const fallbackTargets: [number, number, number] | undefined =
    !savedBrowsing?.detox && typeof rawProfile.reduction === 'number'
      ? [
          Math.min(240, rawProfile.reduction + 15),
          Math.max(0, Math.min(240, rawProfile.reduction)),
          Math.max(0, rawProfile.reduction - 10),
        ]
      : undefined;

  useWellness.setState({
    breakId: lastOfflineId,
    ...(savedBrowsing?.detox
      ? {
          targets: savedBrowsing.detox.targets,
          completedWeeks: savedBrowsing.detox.completed,
          planPaused: savedBrowsing.detox.paused,
        }
      : fallbackTargets
        ? { targets: fallbackTargets }
        : {}),
    ...(parsedSites ? { preferences: parsedSites } : {}),
  });
}
