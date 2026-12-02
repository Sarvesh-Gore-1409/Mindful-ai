import { useAccountAccess } from '@/features/auth/account-api';
import { useJourney } from './journey.store';

export function useJourneyIdentity() {
  const { account } = useAccountAccess();
  const journey = useJourney();
  return {
    ...journey,
    nickname: account.data?.name ?? journey.nickname,
    experience: account.data?.experience ?? journey.experience,
    account: account.data ?? null,
    loading: account.isFetching && account.data === undefined,
  };
}
