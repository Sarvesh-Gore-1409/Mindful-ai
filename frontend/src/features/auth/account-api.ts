import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';
import { experienceIds, type Experience } from '@/features/onboarding/experience-data';

const success = <T extends z.ZodType>(data: T) => z.object({ success: z.literal(true), data });
const accountSchema = z.object({
  role: z.enum(['USER', 'ADMIN']).optional(),
  shareWithAi: z.boolean().optional(),
  privacyVersion: z.number().int().nonnegative().optional(),
  email: z.email(),
  name: z.string().min(1),
  experience: z.enum(experienceIds),
  workspace: z.record(z.string(), z.unknown()),
});
export type Account = z.infer<typeof accountSchema>;
export const accountLanding = '/dashboard';
export type Section =
  | 'profile'
  | 'timetable'
  | 'games'
  | 'progress'
  | 'browsing'
  | 'companion'
  | 'dailyUsage'
  | 'mochi'
  | 'routine';
export const accountKey = ['account', 'current'] as const;
const availabilityKey = ['account', 'availability'] as const;

function data<T>(schema: z.ZodType<T>, response: unknown) {
  const parsed = success(schema).safeParse(response);
  if (!parsed.success)
    throw new ApiError('Account service returned an invalid response.', 'INVALID_RESPONSE');
  return parsed.data.data;
}

export function useAccountAccess() {
  const availability = useQuery({
    queryKey: availabilityKey,
    queryFn: async ({ signal }) => {
      try {
        const response = await apiClient.get<unknown>('/auth/status', { signal });
        return data(z.object({ available: z.boolean() }), response.data).available;
      } catch (error) {
        if (error instanceof ApiError && (error.status === 403 || error.status === 404))
          return false;
        throw error;
      }
    },
  });
  const account = useQuery({
    queryKey: accountKey,
    enabled: availability.data === true,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      try {
        const response = await apiClient.get<unknown>('/auth/me', {
          signal,
          withCredentials: true,
        });
        return data(accountSchema, response.data);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
  return { availability, account };
}

export function writeAccount(path: string, value?: unknown, method: 'POST' | 'PUT' = 'POST') {
  return writeWithSession('/auth/' + path, value, method);
}

export async function writeWithSession(
  path: string,
  value?: unknown,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST',
  timeout?: number,
) {
  const response = await apiClient.get<unknown>('/auth/csrf', { withCredentials: true });
  const csrf = data(
    z.object({ header: z.literal('X-CSRF-TOKEN'), token: z.string().min(16) }),
    response.data,
  );
  return apiClient.request<unknown>({
    method,
    url: path,
    timeout,
    data: value,
    headers: { [csrf.header]: csrf.token },
    withCredentials: true,
  });
}

type Credentials = { email: string; password: string };
type Login = Credentials | { name: string; experience: Experience; password: string };
type Registration = Credentials & {
  name: string;
  experience: Experience;
  adult: boolean;
  terms: boolean;
};

export function useSignIn() {
  return useAccountMutation('login');
}
export function useCreateAccount() {
  return useAccountMutation('register');
}
function useAccountMutation<T extends 'login' | 'register'>(path: T) {
  const query = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: T extends 'register' ? Registration : Login) => {
      const response = await writeAccount(path, input);
      return data(accountSchema, response.data);
    },
    onSuccess: (account) => query.setQueryData(accountKey, account),
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: { email: string }) => {
      const response = await writeAccount('forgot-password', input);
      data(z.null(), response.data);
    },
  });
}

export function useResetPassword() {
  const query = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: { token: string; password: string }) => {
      const response = await writeAccount('reset-password', input);
      data(z.null(), response.data);
    },
    onSuccess: () => {
      void query.invalidateQueries({ queryKey: accountKey });
    },
  });
}

export function useSignOut() {
  const query = useQueryClient();
  return useMutation({
    mutationFn: () => writeAccount('logout'),
    onSuccess: () => query.setQueryData(accountKey, null),
  });
}

export function useSaveWorkspace() {
  const query = useQueryClient();
  return useMutation({
    mutationFn: async ({
      section,
      value,
      expectedOwner,
    }: {
      section: Section;
      value: object;
      expectedOwner?: string;
    }) => {
      const current = query.getQueryData<Account | null>(accountKey);
      const owner = current?.email;
      if (!owner || (expectedOwner && owner !== expectedOwner)) {
        throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      }
      const privacyVersion = current?.privacyVersion;
      await writeAccount('workspace/' + section, { value, accountEmail: owner, privacyVersion }, 'PUT');
      return { owner, privacyVersion };
    },
    onError: (error, { section }) => {
      if (error instanceof ApiError && error.status === 409 &&
          (section === 'mochi' || error.code === 'WORKSPACE_SAVE_REJECTED')) {
        return query.invalidateQueries({ queryKey: accountKey });
      }
    },
    onSuccess: ({ owner, privacyVersion }, { section, value }) =>
      query.setQueryData<Account | null>(accountKey, (current) => {
        if (!current || current.email !== owner || current.privacyVersion !== privacyVersion) return current;
        const workspace = { ...current.workspace, [section]: value };
        if (section === 'mochi') {
          delete workspace.companion;
          const profile = workspace.profile;
          if (profile && typeof profile === 'object' && 'genZJourney' in profile) {
            const journey = profile.genZJourney;
            if (journey && typeof journey === 'object' && 'chat' in journey) {
              const next = { ...journey };
              delete next.chat;
              workspace.profile = { ...profile, genZJourney: next };
            }
          }
        }
        return { ...current, workspace };
      }),
  });
}

export function accountError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'RECOVERY_UNAVAILABLE')
      return 'Password recovery is temporarily unavailable. Try again later.';
    if (error.code === 'RESET_RATE_LIMITED')
      return 'Too many reset attempts. Wait a few minutes before trying again.';
    if (error.code === 'INVALID_PASSWORD') return 'Enter a password of 72 UTF-8 bytes or fewer.';
    if (error.code === 'INVALID_CREDENTIALS')
      return 'We couldn’t sign you in with those details. Check your selection or use your email address.';
    if (error.code === 'EMAIL_IN_USE') return 'An account already uses this email. Try signing in.';
    if (error.code === 'FORBIDDEN' || error.status === 401)
      return 'Your session may have expired. Sign in again or retry the form.';
    return error.message;
  }
  return 'We could not complete that request. Try again.';
}
