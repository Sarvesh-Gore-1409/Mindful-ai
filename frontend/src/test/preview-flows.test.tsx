import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { ThemeSelector } from '@/components/layout/ThemeSelector';
import { FocusTimer } from '@/features/focus/FocusTimer';
import { InterventionOverlay } from '@/features/intervention/InterventionOverlay';
import { OfflineMatcher } from '@/features/offline-activities/OfflineMatcher';
import { TaperingTracker } from '@/features/detox/TaperingTracker';
import { usePreviewClocks } from '@/hooks/usePreviewClocks';
import { useFocus } from '@/store/focus-preview.store';
import { useIntervention } from '@/store/intervention-preview.store';
import { useProfile } from '@/store/onboarding-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { themeKey } from '@/lib/theme';

function Clocks() {
  usePreviewClocks();
  return null;
}

function AtRoute({ route }: { route: string }) {
  return (
    <AppProviders>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  useFocus.setState(useFocus.getInitialState());
  useIntervention.setState(useIntervention.getInitialState());
  useProfile.setState(useProfile.getInitialState());
  useRewards.setState(useRewards.getInitialState());
  useWellness.setState(useWellness.getInitialState());
  localStorage.clear();
});

afterEach(() => vi.useRealTimers());

describe('Step 7 preview', () => {
  it('persists the light preference and restores it when the theme selector remounts', async () => {
    const user = userEvent.setup();
    const first = render(<ThemeSelector />);
    const select = screen.getByRole('combobox', { name: 'Color theme' });
    expect(select).toHaveValue('dark');
    await user.selectOptions(select, 'light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(themeKey)).toBe('light');
    first.unmount();
    render(<ThemeSelector />);
    expect(screen.getByRole('combobox', { name: 'Color theme' })).toHaveValue('light');
  });

  it('validates the discovery quiz and shows a personalized knowledge-worker dashboard', async () => {
    const user = userEvent.setup();
    render(<AtRoute route="/onboarding" />);
    await user.click(await screen.findByRole('button', { name: 'Get started' }));
    await user.click(screen.getByRole('radio', { name: /Millennial/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /help me discover/i }));
    expect(screen.getByRole('button', { name: 'Next question' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Logic and mathematics' }));
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.click(screen.getByRole('radio', { name: 'Analyzing information' }));
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.selectOptions(screen.getByLabelText('How much time can you dedicate daily?'), '30');
    await user.click(screen.getByRole('button', { name: 'See suggestions' }));
    expect(screen.getByRole('heading', { name: 'Data analytics' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use these suggestions' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Retake quiz' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Open my dashboard' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Make room for focused work.' },
        { timeout: 4200 },
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Illustrative self-report')).toHaveLength(2);
    expect(useProfile.getState().profile).toMatchObject({
      cohort: 'professional',
      duration: 30,
      path: 'data',
    });
  });

  it('starts focus, supports pause and resume, awards completion once, and confirms reset', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FocusTimer />
        <Clocks />
      </MemoryRouter>,
    );
    await user.selectOptions(screen.getByLabelText('Session duration'), 'custom');
    await user.clear(screen.getByLabelText('Custom minutes (1–180)'));
    await user.type(screen.getByLabelText('Custom minutes (1–180)'), '1');
    await user.click(screen.getByRole('button', { name: 'Start focus session' }));
    expect(useIntervention.getState().active?.reason).toBe('focus');
    expect(screen.getByRole('status')).toHaveTextContent('Running');
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    act(() => {
      useFocus.setState({ deadline: Date.now() - 1 });
      useFocus.getState().tick();
      useFocus.getState().tick();
    });
    expect(screen.getByRole('status')).toHaveTextContent('Completed');
    expect(useRewards.getState().points).toBe(25);
    await user.click(screen.getByRole('button', { name: 'Reset session' }));
    const confirmation = screen.getByRole('alertdialog');
    expect(within(confirmation).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(confirmation).getByRole('button', { name: 'Confirm reset' }));
    expect(screen.getByRole('status')).toHaveTextContent('Ready');
  });

  it('uses elapsed time and removes scheduled ticks when the dashboard unmounts', () => {
    vi.useFakeTimers();
    const { unmount } = render(<Clocks />);
    act(() => {
      useFocus.getState().configure(1, 'Mathematics');
      useFocus.getState().start();
    });
    act(() => vi.advanceTimersByTime(10000));
    expect(useFocus.getState().remaining).toBe(50000);
    act(() => useFocus.getState().pause());
    act(() => vi.advanceTimersByTime(120000));
    expect(useFocus.getState().remaining).toBe(50000);
    act(() => useFocus.getState().resume());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(50000);
    expect(useRewards.getState().points).toBe(0);
    render(<Clocks />);
    expect(useRewards.getState().points).toBe(25);
  });

  it('opens the restricted-site overlay, restores focus on Escape, and exercises every choice', async () => {
    const user = userEvent.setup();
    render(<AtRoute route="/dashboard?demo=1" />);
    const trigger = await screen.findByRole('button', { name: 'Simulate Restricted App Launch' });
    await user.click(trigger);
    let dialog = screen.getByRole('dialog', { name: 'MindfulStep AI Assistant' });
    expect(within(dialog).getByText(/simulated opening Instagram/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'I Need Help with a Topic' }));
    await user.click(within(dialog).getByRole('button', { name: 'Use a suggested question' }));
    await user.click(within(dialog).getByRole('button', { name: 'Show sample explanation' }));
    expect(within(dialog).getByText(/2x \+ 4 = 10/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Continue studying' }));

    await user.click(trigger);
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'I Completed My Study Topic!' }));
    await user.click(within(dialog).getByRole('radio', { name: /from memory/ }));
    const check = within(dialog).getByRole('button', { name: 'Check sample answer' });
    await user.click(check);
    expect(within(dialog).getByRole('status')).toHaveTextContent('earned 50');
    await user.click(check);
    expect(within(dialog).getByRole('status')).toHaveTextContent('already completed');
    await user.click(within(dialog).getByRole('button', { name: 'Return to dashboard' }));
    expect(screen.getByText('50 points')).toBeInTheDocument();

    await user.click(trigger);
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'I Need a Short Break' }));
    await user.click(within(dialog).getByRole('button', { name: 'Start activity' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useWellness.getState().breakStatus).toBe('Running');
    expect(screen.getByRole('timer', { name: 'Remaining break time' })).toBeInTheDocument();
  });

  it('updates tapering targets and filters offline activities', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TaperingTracker />
        <OfflineMatcher />
        <Clocks />
        <InterventionOverlay />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Week 3' }));
    expect(screen.getByRole('heading', { name: /Intentional Digital Habits/ })).toBeInTheDocument();
    const target = screen.getByLabelText('Adjust daily target (minutes)');
    await user.clear(target);
    await user.type(target, '35');
    expect(useWellness.getState().targets[2]).toBe(35);
    await user.click(screen.getByRole('button', { name: 'Mark week complete' }));
    await user.click(screen.getByRole('button', { name: 'Pause plan' }));
    expect(screen.getByText('Plan paused · Week marked complete')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Available duration'), '15');
    await user.selectOptions(screen.getByLabelText('Current energy'), 'High');
    await user.selectOptions(screen.getByLabelText('Indoor or outdoor'), 'Outdoor');
    expect(screen.getByRole('heading', { name: 'Short walk' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start activity' }));
    expect(screen.getByRole('timer')).toHaveTextContent('15:00');
    await user.click(screen.getByRole('button', { name: 'End break' }));
    expect(useWellness.getState().breakStatus).toBe('Ended');
    expect(useRewards.getState().points).toBe(0);
  });

  it.each([5, 15, 30])('completes a %i-minute offline timer exactly once', (minutes) => {
    vi.useFakeTimers();
    render(<Clocks />);
    act(() => useWellness.getState().startBreak('Sample break', minutes));
    act(() => vi.advanceTimersByTime(minutes * 60000));
    expect(useWellness.getState().breakStatus).toBe('Completed');
    act(() => useWellness.getState().tickBreak());
    expect(useRewards.getState().points).toBe(15);
  });
});
