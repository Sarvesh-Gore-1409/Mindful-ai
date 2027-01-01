import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimetablePage } from '@/pages/dashboard/TimetablePage';
import { MochiChat } from '@/features/genz/mochi/MochiChat';
import { apiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/api-error';
import { useProfile } from '@/store/onboarding-preview.store';
import { resetGuestWorkspace } from '@/features/auth/workspace';

function buildDraftResponse(approved: boolean, preferred: 'morning' | 'afternoon' | 'evening' = 'evening') {
  const dayRows = [
    {
      activityId: approved ? '101' : 'd0-i0',
      slotKey: 'd0-i0',
      start: '18:00',
      end: '18:45',
      label: 'Golden Study Block',
      kind: 'learning',
      category: 'golden',
      learningConcept: { id: 'software-programming', title: 'Programming fundamentals' },
      resource: {
        provider: 'MIT OpenCourseWare',
        title: 'Intro CS',
        url: 'https://ocw.mit.edu/courses/6-0001/',
        method: 'video',
      },
      status: 'scheduled',
    },
  ];
  return {
    experience: 'millennial',
    approved,
    draft: !approved,
    requiresConfirmation: !approved,
    sufficientTime: true,
    settings: {
      wake: '07:00',
      sleep: '22:30',
      learning: 45,
      recreation: 30,
      commute: 0,
      preferred,
      commitments: [],
      goal: 'Software development',
      timeZone: 'UTC',
      learningCourse: 'cs50',
      learningVideo: '8mYU621bWLk',
    },
    week: Array.from({ length: 7 }, (_, i) => (i === 0 ? dayRows : [])),
    activityLog: {},
    reschedules: {},
    warnings: [],
    goldenRecommendation: {
      careerId: 'software',
      careerTitle: 'Software development',
      conceptId: 'software-programming',
      conceptTitle: 'Programming fundamentals',
      milestone: 'Build study log',
      preferredPeriod: preferred,
      recommendedMinutes: 45,
      learningCourse: 'cs50',
      learningVideo: '8mYU621bWLk',
      resources: [
        {
          provider: 'MIT OpenCourseWare',
          title: 'Intro CS',
          url: 'https://ocw.mit.edu/courses/6-0001/',
          method: 'video',
        },
      ],
      reason: 'Scheduled in your evening window.',
    },
    explanation: 'Balanced evening study plan.',
    focusNote: 'Complete one function exercise.',
    aiSource: 'rules',
  };
}

function renderTimetable() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboard/timetable']}>
        <Routes>
          <Route path="/dashboard/timetable" element={<TimetablePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Backend-connected timetable flow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetGuestWorkspace();
    useProfile.getState().update({ cohort: 'student' });
  });

  it('requires user confirmation before saving generated draft and updates activity status via PATCH', async () => {
    useProfile.getState().update({ cohort: 'professional' });
    let savedApproved = false;
    const calls: string[] = [];

    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      calls.push('GET ' + url);
      if (url.endsWith('/auth/status')) {
        return { data: { success: true, data: { available: true } } };
      }
      if (url.endsWith('/auth/me')) {
        return {
          data: {
            success: true,
            data: {
              email: 'jordan@example.test',
              name: 'Jordan',
              experience: 'millennial',
              workspace: {},
            },
          },
        };
      }
      if (url === '/timetable') {
        return {
          data: {
            success: true,
            data: savedApproved
              ? buildDraftResponse(true, 'evening')
              : { ...buildDraftResponse(false, 'evening'), approved: false, draft: false, week: [[], [], [], [], [], [], []] },
          },
        };
      }
      if (url.endsWith('/auth/csrf')) {
        return {
          data: { success: true, data: { header: 'X-CSRF-TOKEN', token: 'csrf-token-1234567890' } },
        };
      }
      throw new ApiError('Unexpected', 'NOT_FOUND', 404);
    });

    vi.spyOn(apiClient, 'request').mockImplementation(async (cfg) => {
      const method = (cfg.method ?? 'GET').toUpperCase();
      calls.push(method + ' ' + cfg.url);
      if (method === 'POST' && cfg.url === '/timetable/generate') {
        return { data: { success: true, data: buildDraftResponse(false, 'evening') } };
      }
      if (method === 'PUT' && cfg.url === '/timetable') {
        expect((cfg.data as { confirmed: boolean }).confirmed).toBe(true);
        savedApproved = true;
        return { data: { success: true, data: buildDraftResponse(true, 'evening') } };
      }
      if (method === 'PATCH' && cfg.url === '/timetable/activities/101/status') {
        const next = buildDraftResponse(true, 'evening');
        next.week[0]![0]!.status = 'completed';
        const today = new Date();
        today.setDate(today.getDate() - ((today.getDay() + 6) % 7));
        const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}|18:00|18:45|learning`;
        next.activityLog = { [key]: 'completed' };
        return { data: { success: true, data: next } };
      }
      throw new ApiError('Unexpected mutation', 'BAD_REQUEST', 400);
    });

    const user = userEvent.setup();
    renderTimetable();

    const genBtn = await screen.findByRole('button', { name: 'Generate timetable' });
    await user.click(genBtn);

    expect(await screen.findByText('Review draft')).toBeInTheDocument();
    expect(screen.getByText(/Golden Study Block · Programming fundamentals/)).toBeInTheDocument();
    expect(calls).toContain('POST /timetable/generate');
    expect(calls).not.toContain('PUT /timetable');

    await user.click(screen.getByRole('button', { name: 'Approve timetable' }));

    await waitFor(() => {
      expect(calls).toContain('PUT /timetable');
      expect(screen.getByText('Approved timetable')).toBeInTheDocument();
    });

    const statusSelect = await screen.findByLabelText('Status of Golden Study Block');
    await user.selectOptions(statusSelect, 'completed');

    await waitFor(() => {
      expect(calls).toContain('PATCH /timetable/activities/101/status');
      expect(screen.getByText('Activity marked completed.')).toBeInTheDocument();
    });
  });

  it('lets Mochi propose a rescheduled backend draft via chat without overwriting until confirmed', async () => {
    useProfile.getState().update({ cohort: 'student', previewExperience: 'Gen Z' });
    let persisted = false;
    const calls: string[] = [];

    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      calls.push('GET ' + url);
      if (url.endsWith('/auth/status')) {
        return { data: { success: true, data: { available: true } } };
      }
      if (url.endsWith('/auth/me')) {
        return {
          data: {
            success: true,
            data: {
              email: 'maya@example.test',
              name: 'Maya',
              experience: 'genZ',
              workspace: {},
            },
          },
        };
      }
      if (url === '/timetable') {
        return {
          data: {
            success: true,
            data: { ...buildDraftResponse(false, 'afternoon'), approved: false, draft: false, week: [[], [], [], [], [], [], []] },
          },
        };
      }
      if (url === '/roadmap') {
        return {
          data: {
            success: true,
            data: {
              questionnaire: null,
              selectedCareerId: 'software',
              recommendations: [],
              recommendationSource: 'rules',
              roadmap: null,
              careers: [{ id: 'software', title: 'Software development' }],
              skills: ['Programming'],
            },
          },
        };
      }
      if (url.endsWith('/auth/csrf')) {
        return {
          data: { success: true, data: { header: 'X-CSRF-TOKEN', token: 'csrf-token-1234567890' } },
        };
      }
      throw new ApiError('Unexpected', 'NOT_FOUND', 404);
    });

    vi.spyOn(apiClient, 'request').mockImplementation(async (cfg) => {
      const method = (cfg.method ?? 'GET').toUpperCase();
      calls.push(method + ' ' + cfg.url);
      if (method === 'PUT' && cfg.url === '/auth/workspace/mochi') {
        return { data: { success: true, data: { section: 'mochi' } } };
      }
      if (method === 'POST' && cfg.url === '/timetable/regenerate') {
        expect((cfg.data as { instruction?: string }).instruction).toContain('morning');
        return { data: { success: true, data: buildDraftResponse(false, 'morning') } };
      }
      if (method === 'PUT' && cfg.url === '/timetable') {
        persisted = true;
        return { data: { success: true, data: buildDraftResponse(true, 'morning') } };
      }
      throw new ApiError('Unexpected', 'BAD_REQUEST', 400);
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/dashboard/assistant']}>
          <MochiChat />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = await screen.findByLabelText('Message Mochi');
    await user.type(input, 'Reschedule my timetable and move Golden Study Block to morning{enter}');

    await waitFor(() => {
      expect(calls).toContain('POST /timetable/regenerate');
      expect(persisted).toBe(false);
      expect(screen.getByText('Your personalized timetable')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Save timetable to dashboard' }));
    await waitFor(() => {
      expect(persisted).toBe(true);
      expect(calls).toContain('PUT /timetable');
    });
  });
});
