import { create } from 'zustand';

interface Intervention {
  reason: 'focus' | 'restricted' | 'preview';
  trigger: HTMLElement | null;
  context: string;
}

export const useIntervention = create<{
  active: Intervention | null;
  open: (reason: Intervention['reason'], trigger: HTMLElement | null, context: string) => void;
  close: () => void;
}>((set) => ({
  active: null,
  open: (reason, trigger, context) => set({ active: { reason, trigger, context } }),
  close: () => set({ active: null }),
}));
