import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { PagePlaceholder } from '@/components/common/PagePlaceholder';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';

const LandingPage = lazy(() =>
  import('@/pages/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const DashboardPage = lazy(() =>
  import('@/pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const AdminPage = lazy(() =>
  import('@/pages/admin/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/errors/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/onboarding"
            element={
              <PagePlaceholder
                title="User Onboarding"
                description="Initial digital wellness and career goal setup will be implemented in a later phase."
              />
            }
          />
        </Route>

        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route
            path="activity"
            element={
              <PagePlaceholder
                title="Browser Activity"
                description="Consent-based Chrome extension activity insights are planned for a later phase."
              />
            }
          />
          <Route
            path="detox"
            element={
              <PagePlaceholder
                title="Adaptive Digital Detox"
                description="Personalized detox plans and focus interventions are planned for a later phase."
              />
            }
          />
          <Route
            path="gamification"
            element={
              <PagePlaceholder
                title="Gamification"
                description="XP, streaks, badges, and focus challenges are planned for a later phase."
              />
            }
          />
          <Route
            path="career"
            element={
              <PagePlaceholder
                title="AI Career Guidance"
                description="AI-powered career recommendations are planned for a later phase."
              />
            }
          />
          <Route
            path="roadmap"
            element={
              <PagePlaceholder
                title="Personalized Learning Roadmaps"
                description="Structured skill roadmaps and milestones are planned for a later phase."
              />
            }
          />
          <Route
            path="chatbot"
            element={
              <PagePlaceholder
                title="AI Chatbot"
                description="Conversational AI career and wellness guidance is planned for a later phase."
              />
            }
          />
          <Route
            path="productivity"
            element={
              <PagePlaceholder
                title="Focus Timer & Productivity"
                description="Pomodoro focus sessions and task tracking are planned for a later phase."
              />
            }
          />
          <Route
            path="analytics"
            element={
              <PagePlaceholder
                title="Analytics & Reports"
                description="Recharts-powered productivity and wellness analytics are planned for a later phase."
              />
            }
          />
          <Route
            path="settings"
            element={
              <PagePlaceholder
                title="User Settings"
                description="Account preferences and notification settings are planned for a later phase."
              />
            }
          />
          <Route
            path="privacy"
            element={
              <PagePlaceholder
                title="Privacy & Consent Management"
                description="Consent controls, data export, and deletion requests are planned for a later phase."
              />
            }
          />
        </Route>

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminPage />} />
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
