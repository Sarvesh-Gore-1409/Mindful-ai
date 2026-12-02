import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';

function renderAtRoute(initialEntry: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('AppRouter and Layouts', () => {
  it('renders the landing page with heading, intro, and landmarks', async () => {
    renderAtRoute('/');

    expect(
      await screen.findByRole(
        'heading',
        {
          name: /^Less Scrolling/i,
          level: 1,
        },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
  });

  it('navigates from landing page to login route', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    const loginLink = await screen.findByRole('link', { name: /^Login$/i }, { timeout: 4000 });
    await user.click(loginLink);

    expect(
      await screen.findByRole('heading', { name: /Welcome back/i, level: 1 }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it('renders nested dashboard routes inside DashboardLayout with sidebar', async () => {
    renderAtRoute('/dashboard/detox?demo=1');

    expect(
      await screen.findByRole('heading', { name: /Adaptive Digital Detox/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Dashboard navigation/i })).toBeInTheDocument();
  });

  it('renders 404 page for unknown routes', async () => {
    renderAtRoute('/unknown-route');

    expect(
      await screen.findByRole('heading', { name: /404 — Page Not Found/i }),
    ).toBeInTheDocument();
  });
});
