import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';
import { experienceIds, type Experience } from '@/features/onboarding/experience-data';

const success = <T extends z.ZodType>(data: T) => z.object({ success: z.literal(true), data });
const accountSchema = z.object({
  email: z.email(),
  name: z.string().min(1),
  experience: z.enum(experienceIds),
  workspace: z.record(z.string(), z.unknown()),
});
export type Account = z.infer<typeof accountSchema>;
export function accountLanding(account: Account) {
  return account.experience === 'genZ' || account.workspace.profile
    ? '/dashboard'
    : '/onboarding/welcome';
}
export type Section = 'profile' | 'timetable' | 'games' | 'progress' | 'browsing';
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

async function write(path: string, value?: unknown, method: 'POST' | 'PUT' = 'POST') {
  const response = await apiClient.get<unknown>('/auth/csrf', { withCredentials: true });
  const csrf = data(
    z.object({ header: z.literal('X-CSRF-TOKEN'), token: z.string().min(16) }),
    response.data,
  );
  return apiClient.request<unknown>({
    method,
    url: '/auth/' + path,
    data: value,
    headers: { [csrf.header]: csrf.token },
    withCredentials: true,
  });
}

type Login = { email: string; password: string };
type Registration = Login & {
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
      const response = await write(path, input);
      return data(accountSchema, response.data);
    },
    onSuccess: (account) => query.setQueryData(accountKey, account),
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: { email: string }) => {
      const response = await write('forgot-password', input);
      data(z.null(), response.data);
    },
  });
}

export function useResetPassword() {
  const query = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: { token: string; password: string }) => {
      const response = await write('reset-password', input);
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
    mutationFn: () => write('logout'),
    onSuccess: () => query.setQueryData(accountKey, null),
  });
}

export function useSaveWorkspace() {
  const query = useQueryClient();
  return useMutation({
    mutationFn: async ({ section, value }: { section: Section; value: object }) => {
      const owner = query.getQueryData<Account | null>(accountKey)?.email;
      if (!owner) throw new ApiError('Sign in to continue.', 'SIGN_IN_REQUIRED', 401);
      await write('workspace/' + section, { value, accountEmail: owner }, 'PUT');
      return owner;
    },
    onSuccess: (owner, { section, value }) =>
      query.setQueryData<Account | null>(accountKey, (current) =>
        current?.email === owner
          ? { ...current, workspace: { ...current.workspace, [section]: value } }
          : current,
      ),
  });
}

export function accountError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'RECOVERY_UNAVAILABLE')
      return 'Password recovery is temporarily unavailable. Try again later.';
    if (error.code === 'RESET_RATE_LIMITED')
      return 'Too many reset attempts. Wait a few minutes before trying again.';
    if (error.code === 'INVALID_PASSWORD') return 'Enter a password of 72 UTF-8 bytes or fewer.';
    if (error.code === 'INVALID_CREDENTIALS') return 'Email or password was incorrect.';
    if (error.code === 'EMAIL_IN_USE') return 'An account already uses this email. Try signing in.';
    if (error.code === 'FORBIDDEN' || error.status === 401)
      return 'Your session may have expired. Sign in again or retry the form.';
    return error.message;
  }
  return 'We could not complete that request. Try again.';
}
