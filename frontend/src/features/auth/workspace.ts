import { create } from 'zustand';
import type { ZodType } from 'zod';
import { useAccountAccess, useSaveWorkspace, type Section } from './account-api';

const useGuestWorkspace = create<{ sections: Partial<Record<Section, unknown>> }>(() => ({
  sections: {},
}));

export function resetGuestWorkspace() {
  useGuestWorkspace.setState({ sections: {} });
}

export function useWorkspace<T extends object>(section: Section, schema: ZodType<T>, initial: T) {
  const { account } = useAccountAccess();
  const mutation = useSaveWorkspace();
  const guest = useGuestWorkspace((state) => state.sections[section]);
  const raw = account.data ? account.data.workspace[section] : guest;
  const parsed = schema.safeParse(raw);
  return {
    value: parsed.data ?? initial,
    present: parsed.success,
    pending: mutation.isPending,
    error: mutation.error,
    save: async (next: T) => {
      if (account.data) {
        await mutation.mutateAsync({ section, value: next, expectedOwner: account.data.email });
      } else {
        useGuestWorkspace.setState((state) => ({
          sections: { ...state.sections, [section]: next },
        }));
      }
    },
  };
}
