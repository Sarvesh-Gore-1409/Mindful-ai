import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { AppRoutes } from '@/app/router/AppRouter';
import { BackendConnectionStatus } from '@/features/system/components/BackendConnectionStatus';
import { IntegrationPage } from '@/pages/dev/IntegrationPage';
import { ApiError } from '@/services/api/api-error';
import * as system from '@/services/api/system.api';

vi.mock('@/services/api/system.api');
vi.mock('@/config/env', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/env')>()),
  diagnosticsEnabled: true,
}));

const common = { message: 'Operational', requestId: 'check-1', timestamp: '2026-12-01T12:00:00Z' };
const health = {
  body: {
    ...common,
    success: true,
    data: {
      application: 'MindfulStep AI',
      service: 'Backend',
      status: 'UP' as const,
      version: '0.1.0',
    },
  },
  httpStatus: 200,
  durationMs: 10,
};

function renderWithProviders(element: ReactNode, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(system.getBackendHealth).mockResolvedValue(health);
  vi.mocked(system.getSystemInfo).mockResolvedValue({
    body: {
      ...common,
      success: true,
      data: { apiVersion: 'v1', applicationName: 'mindfulstep-backend', status: 'AVAILABLE' },
    },
    httpStatus: 200,
    durationMs: 11,
  });
  vi.mocked(system.getAiStatus).mockResolvedValue({
    body: { ...common, success: true, data: { ...health.body.data, service: 'ai-service' } },
    httpStatus: 200,
    durationMs: 13,
  });
  vi.mocked(system.getAiInfo).mockResolvedValue({
    body: {
      ...common,
      success: true,
      data: {
        serviceName: 'mindfulstep-ai-service',
        version: '0.1.0',
        environment: 'development',
        apiVersion: 'v1',
        status: 'AVAILABLE',
      },
    },
    httpStatus: 200,
    durationMs: 14,
  });
  vi.mocked(system.getSystemReadiness).mockResolvedValue({
    body: {
      ...common,
      success: true,
      data: { application: 'UP', database: 'UP', status: 'READY' },
    },
    httpStatus: 200,
    durationMs: 12,
  });
});

describe('Integration UI', () => {
  it('shows checking, disconnected, and connected after manual retry', async () => {
    vi.mocked(system.getBackendHealth).mockRejectedValueOnce(
      new ApiError('Unable to reach MindfulStep AI services.', 'NETWORK_ERROR'),
    );
    const user = userEvent.setup();
    renderWithProviders(<BackendConnectionStatus />);
    expect(screen.getByText(/checking connection/i)).toBeInTheDocument();
    expect(await screen.findByText(/● Disconnected/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry connection' }));
    expect(await screen.findByText(/● Connected/)).toBeInTheDocument();
    expect(screen.getByText(/Last successful backend check/)).toBeInTheDocument();
  });

  it('distinguishes database unavailability from an unreachable backend', async () => {
    vi.mocked(system.getAiStatus).mockResolvedValue({
      body: { ...common, success: true, data: { ...health.body.data, service: 'ai-service' } },
      httpStatus: 200,
      durationMs: 13,
    });
    vi.mocked(system.getAiInfo).mockResolvedValue({
      body: {
        ...common,
        success: true,
        data: {
          serviceName: 'mindfulstep-ai-service',
          version: '0.1.0',
          environment: 'development',
          apiVersion: 'v1',
          status: 'AVAILABLE',
        },
      },
      httpStatus: 200,
      durationMs: 14,
    });
    vi.mocked(system.getSystemReadiness).mockResolvedValue({
      body: {
        ...common,
        success: false,
        errorCode: 'DATABASE_UNAVAILABLE',
        data: { application: 'UP', database: 'DOWN', status: 'NOT_READY' },
      },
      httpStatus: 503,
      durationMs: 12,
    });
    renderWithProviders(<BackendConnectionStatus />);
    expect(await screen.findByText(/● Database unavailable/)).toBeInTheDocument();
  });

  it('shows verified diagnostic metadata, handles failed requests, and clears the results', async () => {
    vi.mocked(system.getSystemInfo).mockRejectedValue(new Error('internal secret detail'));
    const user = userEvent.setup();
    renderWithProviders(<IntegrationPage />);
    await user.click(screen.getByRole('button', { name: 'Run All Connectivity Checks' }));
    expect(await screen.findByText('HTTP 200 · 10 ms')).toBeInTheDocument();
    expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument();
    expect(screen.queryByText('internal secret detail')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear Diagnostic Results' }));
    expect(await screen.findAllByText('Awaiting verification.', { exact: true })).toHaveLength(5);
  });

  it('reports an unavailable AI service without losing the other diagnostic results', async () => {
    vi.mocked(system.getAiStatus).mockResolvedValue({
      body: {
        ...common,
        message: 'AI service is unavailable.',
        success: false,
        errorCode: 'AI_SERVICE_UNAVAILABLE',
        data: null,
      },
      httpStatus: 503,
      durationMs: 13,
    });
    const user = userEvent.setup();
    renderWithProviders(<IntegrationPage />);
    await user.click(screen.getByRole('button', { name: 'Run All Connectivity Checks' }));
    expect(await screen.findByText('AI service is unavailable.')).toBeInTheDocument();
    expect(screen.getByText('HTTP 200 · 10 ms')).toBeInTheDocument();
  });

  it('registers the diagnostics route when its development flag is enabled', async () => {
    renderWithProviders(<AppRoutes />, '/dev/integration');
    expect(
      await screen.findByRole('heading', { name: 'Integration diagnostics' }),
    ).toBeInTheDocument();
  });

  it('cancels a pending query when the connection component unmounts', () => {
    vi.mocked(system.getBackendHealth).mockImplementation(() => new Promise(() => {}));
    const view = renderWithProviders(<BackendConnectionStatus />);
    const signal = vi.mocked(system.getBackendHealth).mock.calls[0]?.[0];
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });
});
