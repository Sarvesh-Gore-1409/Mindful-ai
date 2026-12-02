import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';

function page<T extends Record<string, ComponentType>>(load: () => Promise<T>, name: keyof T) {
  return lazy(() => load().then((module) => ({ default: module[name] as ComponentType })));
}

const LandingPage = page(() => import('@/pages/landing/LandingPage'), 'LandingPage');
const LoginPage = page(() => import('@/pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = page(() => import('@/pages/auth/RegisterPage'), 'RegisterPage');
const OnboardingPage = page(() => import('@/pages/onboarding/OnboardingPage'), 'OnboardingPage');
const DashboardPage = page(() => import('@/pages/dashboard/DashboardPage'), 'DashboardPage');
const AdminPage = page(() => import('@/pages/admin/AdminPage'), 'AdminPage');
const NotFoundPage = page(() => import('@/pages/errors/NotFoundPage'), 'NotFoundPage');
const wellness = () => import('@/pages/dashboard/WellnessPages');
const career = () => import('@/features/career/CareerPages');
const preferences = () => import('@/features/consent/PreferencesPages');
const ActivityPage = page(wellness, 'ActivityPage');
const DetoxPage = page(wellness, 'DetoxPage');
const FocusPage = page(wellness, 'FocusPage');
const OfflinePage = page(wellness, 'OfflinePage');
const CareerPage = page(career, 'CareerPage');
const RoadmapPage = page(career, 'RoadmapPage');
const SettingsPage = page(preferences, 'SettingsPage');
const PrivacyPage = page(preferences, 'PrivacyPage');
const ChatbotPage = page(() => import('@/features/chatbot/ChatbotPage'), 'ChatbotPage');
const RewardsPage = page(() => import('@/features/gamification/RewardsPage'), 'RewardsPage');
const AnalyticsPage = page(() => import('@/features/analytics/AnalyticsPage'), 'AnalyticsPage');

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
        </Route>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="detox" element={<DetoxPage />} />
          <Route path="gamification" element={<RewardsPage />} />
          <Route path="career" element={<CareerPage />} />
          <Route path="roadmap" element={<RoadmapPage />} />
          <Route path="chatbot" element={<ChatbotPage />} />
          <Route path="productivity" element={<FocusPage />} />
          <Route path="offline" element={<OfflinePage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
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
