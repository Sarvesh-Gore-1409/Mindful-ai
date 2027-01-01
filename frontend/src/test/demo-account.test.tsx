import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { useJourney } from '@/features/onboarding/journey.store';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';
import { useDemoAccess } from '@/features/auth/dashboard-access';
import { useProfile } from '@/store/onboarding-preview.store';

vi.mock('@/services/api/health.service', () => ({
  getBackendHealth: vi.fn(async () => ({
    body: {
      success: true,
      message: 'Backend is operational',
      timestamp: '2026-12-02T09:00:00Z',
      requestId: 'demo-account-test',
      data: { application: 'MindfulStep', service: 'Backend', status: 'UP', version: '0.1.0' },
    },
    httpStatus: 200,
    durationMs: 4,
  })),
}));

function renderRoute(path: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

function headline(name: RegExp) {
  return screen.findByRole('heading', { name, level: 1 }, { timeout: 4200 });
}

beforeEach(() => {
  useDemoAccess.getState().disable();
  vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: { success: true, data: { available: false } },
  });
  useJourney.setState(useJourney.getInitialState());
  useProfile.setState(useProfile.getInitialState());
});

describe('demo account journey', () => {
  it('keeps credentials out of the demo and explains unavailable password recovery', async () => {
    const user = userEvent.setup();
    renderRoute('/login');
    await headline(/Welcome back/i);
    const option = screen.getByRole('button', { name: 'Gen Millennial Login' });
    await user.click(option);
    const demo = await screen.findByRole('dialog', { name: 'Gen Millennial Login' });
    expect(await within(demo).findByText(/Account sign-in is unavailable/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Email address/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Password$/i)).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(option).toHaveFocus();
    expect(await screen.findByText('Spring Boot service online')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Forgot password?' }));
    await headline(/Forgot your password/i);
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: { header: 'X-CSRF-TOKEN', token: 'test-csrf-token-for-recovery' },
      },
    });
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(
      new ApiError('Unavailable', 'RECOVERY_UNAVAILABLE', 503),
    );
    await user.type(screen.getByRole('textbox', { name: 'Email address' }), 'morgan@example.test');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    expect(
      await screen.findByText('Password recovery is temporarily unavailable. Try again later.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Back to Login' }));
    await headline(/Welcome back/i);
    await user.click(screen.getByRole('button', { name: 'Gen Millennial Login' }));
    await user.type(await screen.findByLabelText('Demo nickname'), 'Morgan');
    await user.click(screen.getByRole('button', { name: 'Open Demo Dashboard' }));
    await headline(/Hi Morgan/i);
    expect(useJourney.getState().nickname).toBe('Morgan');
  }, 12000);

  it('preserves all experience choices, validates registration, and prepares a dashboard from actual answers', async () => {
    const user = userEvent.setup();
    renderRoute('/onboarding/experience');
    await headline(/Every Generation. A Different Journey/i);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    for (const [label, value] of [
      ['Start My Gen Z Journey', 'genZ'],
      ['Start My Millennial Journey', 'millennial'],
      ['Create My Own Journey', 'freely'],
      ['Start My Gen X Journey', 'genX'],
    ]) {
      const option = screen.getByRole('radio', { name: label });
      await user.click(option);
      expect(option).toBeChecked();
      expect(useJourney.getState().experience).toBe(value);
    }
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await headline(/Create your MindfulStep account/i);
    expect(screen.getByRole('radio', { name: 'Gen X / Mid-Career & Executive' })).toBeChecked();
    await screen.findByRole('button', { name: 'Create My Demo Profile' });
    await user.click(screen.getByRole('button', { name: 'Create My Demo Profile' }));
    expect(await screen.findByText('Enter a nickname for the demo.')).toBeInTheDocument();
    expect(screen.getByText(/Confirm that you’re 18 or older/)).toBeInTheDocument();
    expect(
      screen.getByText(/Accept the demo terms and privacy notice to continue/),
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Preferred name for the demo' }), 'Alex');
    await user.click(screen.getByRole('checkbox', { name: /18 or older/i }));
    await user.click(screen.getByRole('checkbox', { name: /accept the demo terms/i }));
    await user.click(screen.getByRole('button', { name: 'Create My Demo Profile' }));
    await headline(/Hi Alex!/i);
    await user.click(screen.getByRole('link', { name: 'Personalize my workspace' }));
    await headline(/Hi, Alex!/i);
    await user.click(screen.getByRole('link', { name: /Get Started/ }));
    await headline(/How are you doing today/i);
    const next = () => user.click(screen.getByRole('button', { name: 'Continue' }));
    const skip = () => user.click(screen.getByRole('button', { name: 'Skip this question' }));
    const pick = (name: string) => user.click(screen.getByRole('button', { name }));
    await skip();
    await pick('Logic and mathematics');
    await next();
    await pick('Studying');
    await next();
    await pick('Keep learning and build confidence with technology');
    await next();
    await skip();
    await pick('Notifications');
    await next();
    await pick('30 minutes');
    await next();
    await pick('Quiet evenings');
    await pick('Prepare My Dashboard');
    await headline(/Welcome, Alex! Keep Discovering New Possibilities/i);
    expect(useProfile.getState().profile).toMatchObject({
      previewName: 'Alex',
      previewExperience: 'Gen X',
      cohort: 'student',
      duration: 30,
      interests: ['Logic and mathematics'],
      path: 'data',
      hours: 'Evening learning time',
      distraction: 'Notifications',
    });
    expect(useJourney.getState().onboardingFinished).toBe(true);
    expect(localStorage.getItem('journey')).toBeNull();
  }, 15000);

  it('offers a flexible experience when generation selection is skipped', async () => {
    const user = userEvent.setup();
    renderRoute('/onboarding/experience');
    await headline(/Every Generation/i);
    await user.click(screen.getByRole('button', { name: 'Skip generation selection' }));
    await headline(/Create your MindfulStep account/i);
    expect(screen.getByRole('radio', { name: 'Explore Freely / Guest Learner' })).toBeChecked();
  }, 12000);
});
