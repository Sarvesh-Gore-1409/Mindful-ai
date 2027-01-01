import { create } from 'zustand';
import { useRewards } from './gamification-preview.store';
import { beginRewardTimer, rewardTimerCommand, type RewardTimer } from '@/features/gamification/reward-api';

interface WellnessState {
  week: number;
  targets: number[];
  completedWeeks: number[];
  planPaused: boolean;
  toggleWeek: (week: number) => void;
  togglePlan: () => void;
  preferences: Record<string, 'learning' | 'recreation'>;
  selectWeek: (week: number) => void;
  setTarget: (week: number, value: number) => void;
  categorize: (site: string, value: 'learning' | 'recreation') => void;
  breakId: number;
  breakDeadline: number | null;
  breakRewardTimer?: RewardTimer;
  breakRemaining: number;
  breakActivity: string;
  breakStatus: 'Ready' | 'Running' | 'Ended' | 'Completed';
  startBreak: (activity: string, minutes: number) => void;
  endBreak: () => void;
  tickBreak: () => void;
}

export const useWellness = create<WellnessState>((set, get) => ({
  week: 1,
  targets: [45, 30, 20],
  completedWeeks: [],
  planPaused: false,
  toggleWeek: (week) =>
    set(({ completedWeeks }) => ({
      completedWeeks: completedWeeks.includes(week)
        ? completedWeeks.filter((item) => item !== week)
        : [...completedWeeks, week],
    })),
  togglePlan: () => set(({ planPaused }) => ({ planPaused: !planPaused })),
  preferences: {},
  selectWeek: (week) => set({ week }),
  setTarget: (week, value) =>
    set(({ targets }) => ({ targets: targets.map((target, i) => (i === week ? value : target)) })),
  categorize: (site, value) =>
    set(({ preferences }) => ({ preferences: { ...preferences, [site]: value } })),
  breakId: 0,
  breakDeadline: null,
  breakRewardTimer: undefined,
  breakRemaining: 0,
  breakActivity: '',
  breakStatus: 'Ready',
  startBreak: (breakActivity, minutes) => {
    const { breakDeadline, breakId } = get();
    if (breakDeadline !== null) return;
    const breakRemaining = minutes * 60000;
    set({
      breakId: breakId + 1,
      breakActivity,
      breakRemaining,
      breakDeadline: Date.now() + breakRemaining,
      breakStatus: 'Running',
      breakRewardTimer: beginRewardTimer('offline', minutes),
    });
  },
  endBreak: () => {
    get().tickBreak();
    if (get().breakDeadline !== null) {
      rewardTimerCommand(get().breakRewardTimer, 'cancel');
      set({ breakDeadline: null, breakStatus: 'Ended' });
    }
  },
  tickBreak: () => {
    const { breakDeadline, breakId } = get();
    if (breakDeadline === null) return;
    const breakRemaining = Math.max(0, breakDeadline - Date.now());
    if (breakRemaining > 0) {
      set({ breakRemaining });
      return;
    }
    set({ breakDeadline: null, breakRemaining: 0, breakStatus: 'Completed' });
    rewardTimerCommand(get().breakRewardTimer, 'finish');
    useRewards.getState().award('offline', String(breakId));
  },
}));
