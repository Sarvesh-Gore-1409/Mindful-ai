import { flashcards } from '@/features/workspace/games';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { resetDashboardPreview } from '@/features/auth/dashboard-access';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';
import { initialJourney } from '@/features/genz/journey';
import type { Account } from '@/features/auth/account-api';
import { localDayKey } from '@/features/workspace/timetable';
import type { PrivacyPreferences } from '@/features/consent/privacy-api';

function cloneAccount(account: Account): Account {
  return JSON.parse(JSON.stringify(account)) as Account;
}

function makeAccount(overrides: Partial<Account> = {}): Account {
  const today = localDayKey(new Date());
  return {
    name: 'Morgan',
    email: 'morgan@example.test',
    experience: 'millennial',
    workspace: {
      profile: {
        cohort: 'professional',
        path: 'design',
        duration: 30,
        reminders: true,
        target: 'Lead Product Designer',
        interests: ['Design and media'],
        work: 'Creating designs or stories',
        skills: 'Figma',
        privacy: {
          consent: true,
          collectDuration: true,
          paused: false,
          shareWithAi: true,
          retentionDays: 90,
          excluded: ['bank.example'],
        },
        sitePreferences: {
          YouTube: 'recreation',
        },
      },
      browsing: {
        target: 25,
        recommendation: 'accepted',
        estimates: { [today]: 20 },
        apps: [],
        detox: { targets: [40, 25, 15], completed: [0], paused: false },
      },
      dailyUsage: {
        days: { [today]: { phone: 50, social: 20, learning: 30 } },
      },
      games: {
        Sudoku: {
          played: 1,
          best: 100,
          days: [today],
        },
      },
      progress: {
        events: {
          'focus:1': 'focus',
          'milestone:design-0': 'milestone',
          'game:sudoku': 'game',
        },
        focusSessions: {
          'focus:1': { day: today, minutes: 25 },
        },
        milestoneDays: {
          'milestone:design-0': today,
        },
      },
      companion: {
        messages: [
          { speaker: 'user', text: 'Need help organizing study blocks.' },
          { speaker: 'bot', text: 'Pick one concrete outcome for 25 minutes.' },
        ],
      },
      timetable: {
        settings: {
          wake: '07:00',
          sleep: '22:30',
          learning: 30,
          recreation: 25,
          commute: 15,
          preferred: 'morning',
          timeZone: 'UTC',
          commitments: [],
        },
        week: [[], [], [], [], [], [], []],
        activityLog: {},
      },
    },
    ...overrides,
  };
}

function setupMockBackend(initialAccount: Account | null) {
  let activeAccount = initialAccount ? cloneAccount(initialAccount) : null;
  const savedWrites: { section: string; value: unknown }[] = [];
  const detoxWrites: unknown[] = [];
  const verifiedGameCalls: unknown[] = [];
  const privacyWrites: { method: string; url: string; data: unknown }[] = [];
  const profile = initialAccount?.workspace.profile as {
    privacy?: { consent: boolean; paused: boolean; excluded: string[]; shareWithAi?: boolean };
    genZJourney?: { privacy?: { consent: boolean; paused: boolean; excluded: string[] } };
  } | undefined;
  const startingPrivacy = profile?.privacy ?? profile?.genZJourney?.privacy;
  let privacy: PrivacyPreferences = {
    monitoring: startingPrivacy?.consent ?? false,
    paused: startingPrivacy?.paused ?? true,
    excludedDomains: startingPrivacy?.excluded ?? [],
    shareWithAi: profile?.privacy?.shareWithAi ?? false,
    revision: 1,
  };
  const proposedTargets = [40, 32, 24];
  let detoxPlan: { targets: number[]; startDate: string; paused: boolean; week: number; completed: boolean } | null = null;
  const detoxStatus = () => ({
    data: {
      success: true,
      data: {
        monitoring: true,
        timezone: 'UTC',
        baselineMinutes: 40,
        observedDays: 3,
        proposedTargets,
        plan: detoxPlan,
        today: { actualMinutes: 27, targetMinutes: detoxPlan?.targets[0], remainingMinutes: detoxPlan ? 13 : undefined },
        weeks: [],
        suggestion: 'Plan a quiet study block.',
        distractionHours: ['21:00'],
        learningCompletions: 2,
      },
    },
  });
  let failNextWorkspacePut = false;

  const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string, config) => {
    if (url.endsWith('/auth/status')) {
      return { data: { success: true, data: { available: true } } };
    }
    if (url.endsWith('/auth/me')) {
      if (!activeAccount) {
        throw new ApiError('Sign in to view your account.', 'UNAUTHORIZED', 401);
      }
      return { data: { success: true, data: cloneAccount(activeAccount) } };
    }
    if (url === '/detox') return detoxStatus();
    if (url === '/privacy') return { data: { success: true, data: privacy } };
    if (url === '/privacy/export')
      return { data: new Blob(['{"exported":true}'], { type: 'application/json' }) };
    if (url === '/auth/rewards') {
      const hasPrior = Boolean(activeAccount?.workspace.progress);
      return {
        data: {
          success: true,
          data: {
            points: hasPrior ? 75 : 0,
            counts: hasPrior ? { focus: 1, milestone: 1, game: 1 } : {},
            achievements: hasPrior ? ['First Focus', 'Career Pathfinder', 'Mind Game Explorer'] : [],
            pet: { stage: hasPrior ? 2 : 0, actions: hasPrior ? 3 : 0 },
          },
        },
      };
    }
    if (url === '/analytics') {
      const date = localDayKey(new Date());
      const period = (config?.params as { period?: string } | undefined)?.period ?? 'weekly';
      const totals = {
        browserMinutes: 26, productiveMinutes: 16, recreationalMinutes: 10,
        manualPhoneMinutes: 50, learningMinutes: 25, focusMinutes: 15, focusSessions: 1,
        plannedTasks: 3, completedTasks: 1, skippedTasks: 0, gameRounds: 1, bestGameScore: 80,
      };
      return {
        data: {
          success: true,
          data: {
            period, timezone: 'UTC', from: date, through: date, totals,
            days: [{ date, ...totals }],
            topWebsites: [{ domain: 'learning.example', category: 'educational', activeMilliseconds: 960000 }],
            focusScore: { value: null, components: [{ label: 'Timed focus', weight: 40, percent: null, detail: 'Set a focus goal.' }] },
            roadmap: { completed: 1, total: 5 },
            detox: { baselineMinutes: 15, currentAverageMinutes: 10, improvementPercent: 33, measuredDays: 2 },
            report: { achievements: ['Completed a focus session.'], recommendations: ['Review the next roadmap milestone.'] },
          },
        },
      };
    }
    if (url === '/roadmap') {
      return {
        data: {
          success: true,
          data: {
            questionnaire: null, selectedCareerId: null, recommendations: [], recommendationSource: null,
            roadmap: null, careers: [], skills: [],
          },
        },
      };
    }
    if (url.endsWith('/auth/csrf')) {
      return {
        data: {
          success: true,
          data: { header: 'X-CSRF-TOKEN', token: 'test-csrf-token-123456' },
        },
      };
    }
    return { data: { success: true, data: {} } };
  });

  const reqSpy = vi
    .spyOn(apiClient, 'request')
    .mockImplementation(async (config) => {
      const method = (config.method ?? 'GET').toUpperCase();
      const url = config.url ?? '';
      if (url.startsWith('/privacy')) {
        privacyWrites.push({ method, url, data: config.data });
        if (method === 'PATCH' && url === '/privacy') {
          const input = config.data as PrivacyPreferences & { accountEmail: string };
          if (input.revision !== privacy.revision) {
            throw new ApiError('Stale privacy revision.', 'PRIVACY_CHANGED', 409);
          }
          privacy = {
            monitoring: input.monitoring,
            paused: input.paused,
            excludedDomains: input.excludedDomains,
            shareWithAi: input.shareWithAi,
            revision: privacy.revision + 1,
          };
          return { data: { success: true, data: privacy } };
        }
        if (method === 'DELETE' && url === '/privacy/account') {
          if ((config.data as { password?: string }).password !== 'test-password-only') {
            throw new ApiError('Wrong password.', 'INVALID_CURRENT_PASSWORD', 403);
          }
          activeAccount = null;
        }
        if (method === 'DELETE' && url === '/privacy/browsing' && activeAccount) {
          activeAccount.workspace.browsing = {
            ...(activeAccount.workspace.browsing as object),
            estimates: {},
            apps: [],
          };
          activeAccount.workspace.dailyUsage = { days: {} };
        }
        if (method === 'DELETE' && url === '/privacy/conversations' && activeAccount) {
          delete activeAccount.workspace.companion;
          delete activeAccount.workspace.mochi;
        }
        return { data: { success: true, data: null } };
      }
      if (url === '/detox/approve' && method === 'POST') {
        detoxWrites.push(config.data);
        detoxPlan = {
          targets: (config.data as { targets: number[] }).targets,
          startDate: localDayKey(new Date()),
          paused: false,
          week: 1,
          completed: false,
        };
        return detoxStatus();
      }
      if (url === '/detox/plan' && method === 'PATCH' && detoxPlan) {
        detoxWrites.push(config.data);
        detoxPlan = { ...detoxPlan, paused: (config.data as { paused: boolean }).paused };
        return detoxStatus();
      }
      if (url === '/detox/suggestion' && method === 'POST') {
        detoxWrites.push(config.data);
        return { data: { success: true, data: { source: 'gemini', suggestion: 'Try an offline break after study.' } } };
      }
      if (url === '/auth/game-rounds') {
        verifiedGameCalls.push(config.data);
        return { data: { success: true, data: { id: '123e4567-e89b-42d3-a456-426614174000',
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
          questions: [{ concept: 'Logic', prompt: 'Which statement follows?', options: ['One', 'Two'] }] } } };
      }
      if (url.endsWith('/answer') && url.startsWith('/auth/game-rounds/')) {
        verifiedGameCalls.push(config.data);
        return { data: { success: true, data: { correct: true, correctIndex: 1, explanation: 'Correct reasoning.' } } };
      }
      if (url.endsWith('/finish') && url.startsWith('/auth/game-rounds/')) {
        verifiedGameCalls.push(config.data);
        return { data: { success: true, data: { score: 100, xp: 20 } } };
      }
      if (method === 'PUT' && url.includes('/auth/workspace/')) {
        if (failNextWorkspacePut) {
          failNextWorkspacePut = false;
          throw new ApiError('Temporary network hiccup', 'SERVER_ERROR', 503);
        }
        const section = url.split('/auth/workspace/')[1] ?? '';
        const body =
          config.data && typeof config.data === 'object'
            ? (config.data as { value?: unknown })
            : undefined;
        const value = body?.value;
        savedWrites.push({ section, value });
        if (activeAccount) {
          activeAccount = {
            ...activeAccount,
            workspace: {
              ...activeAccount.workspace,
              [section]: value,
            },
          };
        }
        return { data: { success: true, data: cloneAccount(activeAccount!) } };
      }
      if (method === 'POST' && url.endsWith('/auth/logout')) {
        activeAccount = null;
        return { data: { success: true, data: null } };
      }
      return { data: { success: true, data: activeAccount ? cloneAccount(activeAccount) : null } };
    });

  return {
    savedWrites,
    detoxWrites,
    privacyWrites,
    verifiedGameCalls,
    getAccount: () => activeAccount,
    changePrivacyElsewhere: (change: Partial<PrivacyPreferences>) => {
      privacy = { ...privacy, ...change, revision: privacy.revision + 1 };
    },
    setAccount: (next: Account | null) => {
      activeAccount = next ? cloneAccount(next) : null;
    },
    failNextSave: () => {
      failNextWorkspacePut = true;
    },
    cleanup: () => {
      getSpy.mockRestore();
      reqSpy.mockRestore();
    },
  };
}

function renderDashboard(route: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('Cross-experience backend persistence sync', () => {
  beforeEach(() => {
    resetDashboardPreview();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('restores rewards across cohorts, persists roadmap updates with retry on error, and isolates accounts', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({ experience: 'millennial' }));

    const first = renderDashboard('/dashboard/gamification');
    expect(await screen.findByText('75 points')).toBeInTheDocument();
    expect(screen.getByText('Your account')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Mind Game Explorer' }).parentElement,
    ).toHaveTextContent('Earned');
    first.unmount();

    backend.failNextSave();
    const roadmap = renderDashboard('/dashboard/roadmap');
    const pathSelect = await screen.findByLabelText('Career path');
    expect(pathSelect).toHaveValue('design');
    expect(screen.getByLabelText('Daily learning duration')).toHaveValue('30');

    await user.selectOptions(pathSelect, 'data');
    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary network hiccup');
    await user.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(await screen.findByText('Roadmap selection saved.')).toBeInTheDocument();

    const lastProfileWrite = backend.savedWrites
      .filter((w) => w.section === 'profile')
      .at(-1)?.value as Record<string, unknown>;
    expect(lastProfileWrite.path).toBe('data');
    expect(lastProfileWrite.privacy).toMatchObject({ retentionDays: 90, excluded: ['bank.example'] });
    roadmap.unmount();

    // Switch account to Gen X with clean workspace to verify zero leakage across accounts
    backend.setAccount({
      name: 'Taylor',
      email: 'taylor@example.test',
      experience: 'genX',
      workspace: { profile: { cohort: 'professional', duration: 15, reminders: false } },
    });

    const second = renderDashboard('/dashboard/gamification');
    expect(await screen.findByText('0 points')).toBeInTheDocument();
    second.unmount();
    backend.cleanup();
  });

  it('persists settings, privacy consent, exclusions, and clears activity data while keeping detox targets', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({ experience: 'freely' }));

    const settingsView = renderDashboard('/dashboard/settings');
    const reminderBox = await screen.findByRole('checkbox', { name: 'Prefer voluntary reminders' });
    expect(reminderBox).toBeChecked();
    expect(screen.getByText('Preferences are saved to your account.')).toBeInTheDocument();
    await user.click(reminderBox);
    expect(await screen.findByText('Reminder preference saved.')).toBeInTheDocument();
    settingsView.unmount();

    const privacyView = renderDashboard('/dashboard/privacy');
    const consentBox = await screen.findByRole('checkbox', {
      name: 'Consent to browser monitoring',
    });
    expect(consentBox).toBeEnabled();
    expect(consentBox).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Pause monitoring' }));
    expect(await screen.findByText('Browser monitoring paused.')).toBeInTheDocument();
    await user.click(consentBox);
    expect(await screen.findByText('Browser monitoring disabled.')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Pause monitoring' })).toBeDisabled();
    expect(backend.privacyWrites.at(-1)?.data).toMatchObject({
      monitoring: false, paused: true, revision: 2,
    });

    const exclusionsBox = screen.getByLabelText('Website exclusions');
    await user.clear(exclusionsBox);
    await user.type(exclusionsBox, 'notes.example');
    await user.click(screen.getByRole('button', { name: 'Save exclusions' }));
    expect(await screen.findByText('Website exclusions saved.')).toBeInTheDocument();

    const createObjectURL = vi.fn(() => 'blob:privacy-export');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: 'Export personal data' }));
    expect(await screen.findByText('Exported your saved account data as JSON.')).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));

    await user.click(screen.getByRole('button', { name: 'Delete activity data' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('Saved screen-time and browsing records cleared.'),
    ).toBeInTheDocument();

    expect(backend.getAccount()?.workspace.browsing).toMatchObject({
      estimates: {}, detox: { targets: [40, 25, 15] },
    });
    expect(backend.getAccount()?.workspace.dailyUsage).toEqual({ days: {} });
    expect(backend.privacyWrites.at(-1)).toEqual({
      method: 'DELETE', url: '/privacy/browsing', data: { accountEmail: 'morgan@example.test' },
    });
    privacyView.unmount();
    backend.cleanup();
  });

  it('persists detox plan, website preferences, chatbot history with retry, and renders real analytics', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({ experience: 'genX' }));

    const detoxView = renderDashboard('/dashboard/detox');
    const approve = await screen.findByRole('button', { name: 'Approve these targets' });
    expect(screen.getByText('27 min')).toBeInTheDocument();
    expect(backend.detoxWrites).toEqual([]);
    await user.click(approve);
    const pause = await screen.findByRole('button', { name: 'Pause reminders' });
    expect(screen.getByText('13 min')).toBeInTheDocument();
    await user.click(pause);
    expect(await screen.findByRole('button', { name: 'Resume reminders' })).toBeInTheDocument();
    expect(backend.detoxWrites).toEqual([
      { accountEmail: expect.any(String), timezone: expect.any(String), targets: [40, 32, 24] },
      { accountEmail: expect.any(String), paused: true },
    ]);
    detoxView.unmount();

    const activityView = renderDashboard('/dashboard/activity');
    const ytSelect = await screen.findByLabelText('YouTube preference');
    expect(ytSelect).toHaveValue('recreation');
    await user.selectOptions(ytSelect, 'learning');
    await waitFor(() => {
      const saved = backend.savedWrites
        .filter((w) => w.section === 'profile')
        .at(-1)?.value as { sitePreferences?: Record<string, string> };
      expect(saved?.sitePreferences?.YouTube).toBe('learning');
    });
    activityView.unmount();

    backend.failNextSave();
    const chatView = renderDashboard('/dashboard/chatbot');
    expect(await screen.findByText('Need help organizing study blocks.')).toBeInTheDocument();
    const messageBox = screen.getByLabelText('Message');
    await user.type(messageBox, 'Build a study habit');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    const retryBtn = await screen.findByRole('button', { name: 'Retry' });
    expect(messageBox).toHaveValue('Build a study habit');
    await user.click(retryBtn);
    await waitFor(() => {
      expect(screen.getByText('Build a study habit')).toBeInTheDocument();
      expect(messageBox).toHaveValue('');
    });
    await user.click(screen.getByRole('button', { name: 'New conversation' }));
    await waitFor(() => {
      const lastChat = backend.savedWrites.filter((w) => w.section === 'companion').at(-1)?.value;
      expect(lastChat).toEqual({ messages: [] });
    });
    await user.click(screen.getByRole('button', { name: 'Show my weekly progress' }));
    expect(await screen.findByText(/15 min of completed focus.*Review the next roadmap milestone/))
      .toBeInTheDocument();
    chatView.unmount();

    const analyticsView = renderDashboard('/dashboard/analytics');
    const analytics = await screen.findByRole('region', { name: 'Account progress analytics' }, { timeout: 4000 });
    expect(await within(analytics).findByText('learning.example')).toBeInTheDocument();
    expect(within(analytics).getByRole('heading', { name: 'Manually entered phone use' })).toBeInTheDocument();
    expect(within(analytics).getByText('Not enough recorded activity to calculate a score.')).toBeInTheDocument();
    expect(within(analytics).getByText('Completed a focus session.')).toBeInTheDocument();
    await user.selectOptions(within(analytics).getByRole('combobox', { name: 'Reporting period' }), 'daily');
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/analytics', expect.objectContaining({
        withCredentials: true,
        params: expect.objectContaining({ period: 'daily' }),
      }));
    });
    analyticsView.unmount();
    backend.cleanup();
  }, 10_000);

  it('requires Gen Z users to enable account AI sharing before requesting a detox suggestion', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({
      experience: 'genZ',
      workspace: { profile: { cohort: 'student' } },
    }));
    const view = renderDashboard('/dashboard/detox');
    const privacyLink = await screen.findByRole('link', {
      name: 'Manage AI sharing for personalized suggestions',
    }, { timeout: 4000 });
    expect(backend.detoxWrites).toEqual([]);
    await user.click(privacyLink);
    await user.click(await screen.findByRole('checkbox', {
      name: 'Share approved context with the AI assistant',
    }));
    expect(await screen.findByText('AI sharing preference saved.')).toBeInTheDocument();
    view.unmount();
    const detoxView = renderDashboard('/dashboard/detox');
    await user.click(await screen.findByRole('button', { name: 'Ask Mochi for a personalized suggestion' }));
    expect(await screen.findByText('Try an offline break after study.')).toBeInTheDocument();
    expect(backend.detoxWrites).toEqual([
      { accountEmail: expect.any(String), timezone: expect.any(String), shareWithAi: true },
    ]);
    expect(backend.savedWrites.filter((write) => write.section === 'profile')).toEqual([]);
    detoxView.unmount();
    backend.cleanup();
  });

  it('keeps Gen Z privacy exclusions flow functional without regressions', async () => {
    const account = makeAccount({
      experience: 'genZ',
      workspace: {
        profile: {
          cohort: 'student',
          previewExperience: 'Gen Z',
          genZJourney: {
            ...initialJourney,
            step: 10,
            paused: false,
            approved: true,
            privacy: { consent: true, paused: false, excluded: ['social.example'] },
          },
        },
      },
    });
    const backend = setupMockBackend(account);
    const view = renderDashboard('/dashboard/privacy');
    expect(await screen.findByDisplayValue('social.example')).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
    });
    view.unmount();
    backend.cleanup();
  });

  it('confirms conversation and password-based account deletion', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount());
    const view = renderDashboard('/dashboard/privacy');
    await user.click(await screen.findByRole('button', { name: 'Delete conversations' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(backend.privacyWrites).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Delete conversations' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Saved conversations cleared.')).toBeInTheDocument();
    expect(backend.getAccount()?.workspace.companion).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    const dialog = within(screen.getByRole('alertdialog'));
    const submit = dialog.getByRole('button', { name: 'Delete account permanently' });
    expect(submit).toBeDisabled();
    await user.type(dialog.getByLabelText('Current password'), 'wrong-test-password');
    await user.click(submit);
    expect(await dialog.findByText('The current password was incorrect.')).toBeInTheDocument();
    expect(dialog.getByLabelText('Current password')).toHaveValue('');
    expect(backend.getAccount()).not.toBeNull();
    await user.type(dialog.getByLabelText('Current password'), 'test-password-only');
    await user.click(submit);
    await waitFor(() => expect(backend.getAccount()).toBeNull());
    expect(backend.privacyWrites.at(-1)).toEqual({
      method: 'DELETE', url: '/privacy/account',
      data: { accountEmail: 'morgan@example.test', password: 'test-password-only' },
    });
    view.unmount();
    backend.cleanup();
  });

  it('refreshes the privacy controls after a newer change in another session', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount());
    const view = renderDashboard('/dashboard/privacy');
    const consent = await screen.findByRole('checkbox', { name: 'Consent to browser monitoring' });
    expect(consent).toBeChecked();
    backend.changePrivacyElsewhere({ monitoring: false, paused: true });
    await user.click(screen.getByRole('checkbox', { name: 'Share approved context with the AI assistant' }));
    expect(await screen.findByText(/Privacy settings changed in another session/)).toBeInTheDocument();
    expect(consent).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Share approved context with the AI assistant' })).toBeChecked();
    view.unmount();
    backend.cleanup();
  });

  it('keeps self-reported flashcard recall available as signed-in practice without awarding XP', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({
      experience: 'freely', workspace: { profile: { cohort: 'professional', duration: 20 }, games: {}, progress: {} },
    }));
    const view = renderDashboard('/dashboard/games');
    await user.click(await screen.findByRole('button', { name: /Knowledge Flashcards/i }));
    for (let i = 0; i < flashcards.length; i++) {
      await user.click(screen.getByRole('button', { name: 'Reveal answer' }));
      await user.click(screen.getByRole('button', { name: 'I remembered' }));
    }
    expect(await screen.findByText(/Practice only. This round does not earn XP/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save score' })).not.toBeInTheDocument();
    expect(backend.savedWrites.filter((write) => write.section === 'games')).toEqual([]);
    view.unmount();
    backend.cleanup();
  });

  it('grades quiz choices and displays only the score and XP confirmed by the server', async () => {
    const user = userEvent.setup();
    const backend = setupMockBackend(makeAccount({
      experience: 'freely', workspace: { profile: { cohort: 'professional' }, games: {}, progress: {} },
    }));
    const view = renderDashboard('/dashboard/games');
    await user.click(await screen.findByRole('button', { name: /Logic Master/i }));
    await user.click(await screen.findByRole('button', { name: 'Start game' }));
    await user.click(await screen.findByRole('button', { name: 'Two' }));
    await user.click(await screen.findByRole('button', { name: 'Continue journey' }));
    expect(await screen.findByText(/Verified. You earned 20 XP/)).toBeInTheDocument();
    expect(backend.verifiedGameCalls).toEqual([
      expect.objectContaining({ game: 'logic-master' }),
      expect.objectContaining({ index: 0, choice: 1 }),
      expect.objectContaining({ accountEmail: 'morgan@example.test' }),
    ]);
    expect(backend.verifiedGameCalls[2]).not.toHaveProperty('score');
    expect(backend.savedWrites.filter((write) => write.section === 'games')).toEqual([]);
    view.unmount();
    backend.cleanup();
  });
});
