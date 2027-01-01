import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { env } from '@/config/env';
import { accountKey, writeWithSession } from '@/features/auth/account-api';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';

const preferences = z.object({
  monitoring: z.boolean(),
  paused: z.boolean(),
  excludedDomains: z.array(z.string()),
  shareWithAi: z.boolean(),
  revision: z.number().int().nonnegative(),
});
const success = z.object({ success: z.literal(true) });
const preferencesReply = success.extend({ data: preferences });
export type PrivacyPreferences = z.infer<typeof preferences>;

function unwrapPreferences(body: unknown) {
  const result = preferencesReply.safeParse(body);
  if (!result.success) {
    throw new ApiError('The privacy service returned an invalid response.', 'INVALID_RESPONSE');
  }
  return result.data.data;
}

const queryKey = (owner: string | undefined) => ['privacy', owner] as const;

export function usePrivacyPreferences(owner: string | undefined) {
  return useQuery({
    queryKey: queryKey(owner),
    queryFn: async ({ signal }) =>
      unwrapPreferences((await apiClient.get('/privacy', { signal, withCredentials: true })).data),
    enabled: Boolean(owner),
    retry: false,
    meta: { suppressErrorToast: true },
  });
}

export function useUpdatePrivacyPreferences(owner: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (value: PrivacyPreferences) =>
      unwrapPreferences((await writeWithSession('/privacy', { ...value, accountEmail: owner }, 'PATCH')).data),
    onMutate: async () => cache.cancelQueries({ queryKey: queryKey(owner) }),
    onSuccess: async (value) => {
      cache.setQueryData(queryKey(owner), value);
      await Promise.all([
        cache.invalidateQueries({ queryKey: accountKey }),
        cache.invalidateQueries({ queryKey: ['analytics'] }),
        cache.invalidateQueries({ queryKey: ['detox'] }),
      ]);
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) {
        await cache.invalidateQueries({ queryKey: queryKey(owner) });
      }
    },
  });
}

export async function deletePrivateData(owner: string, section: 'browsing' | 'conversations') {
  const response = await writeWithSession('/privacy/' + section, { accountEmail: owner }, 'DELETE');
  success.parse(response.data);
}

export async function deletePrivateAccount(owner: string, password: string) {
  const response = await writeWithSession('/privacy/account', { accountEmail: owner, password }, 'DELETE');
  success.parse(response.data);
}

export async function downloadPrivateData() {
  const { data } = await apiClient.get<Blob>('/privacy/export', {
    responseType: 'blob',
    timeout: Math.max(env.apiTimeout, 30_000),
    withCredentials: true,
  });
  if (!(data instanceof Blob) || data.size === 0) {
    throw new ApiError('The privacy service returned an empty export.', 'INVALID_RESPONSE');
  }
  const url = URL.createObjectURL(data);
  const download = document.createElement('a');
  download.href = url;
  download.download = 'mindfulstep-account-' + new Date().toISOString().slice(0, 10) + '.json';
  download.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function useRefreshPrivacyRecords() {
  const cache = useQueryClient();
  return async (section: 'browsing' | 'conversations') => {
    await cache.cancelQueries({ queryKey: accountKey });
    await Promise.all([
      cache.invalidateQueries({ queryKey: accountKey }),
      ...(section === 'browsing'
        ? [
            cache.invalidateQueries({ queryKey: ['activity'] }),
            cache.invalidateQueries({ queryKey: ['analytics'] }),
            cache.invalidateQueries({ queryKey: ['detox'] }),
          ]
        : []),
    ]);
  };
}
