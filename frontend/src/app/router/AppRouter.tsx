import { lazy, Suspense, type ComponentType, type ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { useGenZ } from '@/features/genz/useGenZWorkspace';
import { diagnosticsEnabled } from '@/config/env';

function page<T extends Record<string, ComponentType>>(load: () => Promise<T>, name: keyof T) {
  return lazy(() => load().then((module) => ({ default: module[name] as ComponentType })));
}

const LandingPage = page(() => import('@/pages/landing/LandingPage'), 'LandingPage');
const AccountBoundary = page(
  () => import('@/features/auth/components/AccountBoundary'),
  'AccountBoundary',
);
const AuthLayout = page(() => import('@/features/auth/components/AuthLayout'), 'AuthLayout');
const ForgotPasswordPage = page(
  () => import('@/pages/auth/ForgotPasswordPage'),
  'ForgotPasswordPage',
);
const ResetPasswordPage = page(() => import('@/pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const ExperiencePage = page(() => import('@/pages/onboarding/ExperiencePage'), 'ExperiencePage');
const WelcomePage = page(() => import('@/pages/onboarding/WelcomePage'), 'WelcomePage');
const QuestionnairePage = page(
  () => import('@/pages/onboarding/QuestionnairePage'),
  'QuestionnairePage',
);
const PreparationPage = page(() => import('@/pages/onboarding/PreparationPage'), 'PreparationPage');
const LoginPage = page(() => import('@/pages/auth/LoginPage'), 'LoginPage');
const ExtensionLinkPage = page(() => import('@/pages/auth/ExtensionLinkPage'), 'ExtensionLinkPage');
const RegisterPage = page(() => import('@/pages/auth/RegisterPage'), 'RegisterPage');
const GenZAuthPage = page(() => import('@/pages/auth/RegisterPage'), 'GenZAuthPage');
const GenZDashboard = page(() => import('@/features/genz/Dashboard'), 'GenZDashboard');
const GenZAssistant = page(() => import('@/features/genz/Dashboard'), 'GenZAssistantPage');
const GenZDiscovery = page(() => import('@/features/genz/Discovery'), 'GenZDiscoveryPage');
const GoldenStudy = lazy(() =>
  import('@/features/genz/NextDashboard').then(({ GoldenStudyPage }) => ({
    default: GoldenStudyPage,
  })),
);
const CyberPet = page(() => import('@/features/genz/arcade/CyberPet'), 'CyberPet');
const GenZCareer = page(() => import('@/features/genz/Career'), 'GenZCareer');
const GenZRoadmap = page(() => import('@/features/genz/Career'), 'GenZRoadmap');
const GenZScreenTime = page(() => import('@/features/genz/ScreenTime'), 'GenZScreenTime');
const GenZPrivacy = page(() => import('@/features/genz/Privacy'), 'GenZPrivacy');
const GenZFocus = page(() => import('@/features/genz/Wellness'), 'GenZFocus');
const GenZDetox = page(() => import('@/features/genz/Wellness'), 'GenZDetox');
const GenZSettings = page(() => import('@/features/genz/Settings'), 'GenZSettings');
const GenZAchievements = page(() => import('@/features/genz/Progress'), 'GenZAchievements');
const GenZProgress = page(() => import('@/features/genz/Progress'), 'GenZProgress');
const OnboardingPage = page(() => import('@/pages/onboarding/OnboardingPage'), 'OnboardingPage');
const AdaptiveDashboard = lazy(() =>
  import('@/features/adaptive/Dashboard').then(({ AdaptiveDashboard }) => ({
    default: AdaptiveDashboard,
  })),
);
const AdaptiveAssistantPage = lazy(() =>
  import('@/features/adaptive/Dashboard').then(({ AdaptiveAssistantPage }) => ({
    default: AdaptiveAssistantPage,
  })),
);
const DashboardPage = page(() => import('@/pages/dashboard/DashboardPage'), 'DashboardPage');
const TimetablePage = page(() => import('@/pages/dashboard/TimetablePage'), 'TimetablePage');
const GamesPage = page(() => import('@/pages/dashboard/GamesPage'), 'GamesPage');
const ProfilePage = page(() => import('@/pages/dashboard/ProfilePage'), 'ProfilePage');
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
const StandardProgressAnalytics = page(
  () => import('@/features/analytics/ProgressAnalytics'),
  'StandardProgressAnalytics',
);

const IntegrationPage =
  import.meta.env.DEV && diagnosticsEnabled
    ? page(() => import('@/pages/dev/IntegrationPage'), 'IntegrationPage')
    : null;

function DashboardExperience({ genZ, standard }: { genZ: ReactElement; standard: ReactElement }) {
  return useGenZ() ? genZ : standard;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/extension/link" element={<ExtensionLinkPage />} />
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/gen-z/auth" element={<GenZAuthPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/register/:experience" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/onboarding/experience" element={<ExperiencePage />} />
          <Route path="/onboarding/welcome" element={<WelcomePage />} />
          <Route path="/onboarding/questionnaire" element={<QuestionnairePage />} />
          <Route path="/onboarding/preparing" element={<PreparationPage />} />
        </Route>
        <Route element={<PublicLayout />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          {IntegrationPage && <Route path="/dev/integration" element={<IntegrationPage />} />}
        </Route>
        <Route element={<AccountBoundary />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route
              index
              element={
                <DashboardExperience
                  genZ={<GenZDashboard />}
                  standard={
                    <AdaptiveDashboard>
                      <DashboardPage />
                    </AdaptiveDashboard>
                  }
                />
              }
            />
            <Route path="timetable" element={<TimetablePage />} />
            <Route
              path="degree-courses"
              element={
                <DashboardExperience
                  genZ={<GenZDiscovery />}
                  standard={<Navigate to="/dashboard" replace />}
                />
              }
            />
            <Route
              path="golden-study"
              element={
                <DashboardExperience
                  genZ={<GoldenStudy />}
                  standard={<Navigate to="/dashboard" replace />}
                />
              }
            />
            <Route
              path="cyber-pet"
              element={
                <DashboardExperience
                  genZ={<CyberPet />}
                  standard={<Navigate to="/dashboard" replace />}
                />
              }
            />
            <Route path="games" element={<GamesPage />} />
            <Route path="games/:game" element={<GamesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route
              path="progress"
              element={
                <DashboardExperience
                  genZ={<GenZProgress />}
                  standard={
                    <>
                      <StandardProgressAnalytics />
                      <RewardsPage />
                    </>
                  }
                />
              }
            />
            <Route
              path="achievements"
              element={
                <DashboardExperience genZ={<GenZAchievements />} standard={<RewardsPage />} />
              }
            />
            <Route path="activity" element={<ActivityPage />} />
            <Route
              path="detox"
              element={<DashboardExperience genZ={<GenZDetox />} standard={<DetoxPage />} />}
            />
            <Route path="gamification" element={<RewardsPage />} />
            <Route
              path="career"
              element={<DashboardExperience genZ={<GenZCareer />} standard={<CareerPage />} />}
            />
            <Route
              path="roadmap"
              element={<DashboardExperience genZ={<GenZRoadmap />} standard={<RoadmapPage />} />}
            />
            <Route
              path="chatbot"
              element={<DashboardExperience genZ={<GenZAssistant />} standard={<ChatbotPage />} />}
            />
            <Route
              path="assistant"
              element={
                <DashboardExperience
                  genZ={<GenZAssistant />}
                  standard={<AdaptiveAssistantPage />}
                />
              }
            />
            <Route path="productivity" element={<FocusPage />} />
            <Route
              path="focus"
              element={<DashboardExperience genZ={<GenZFocus />} standard={<FocusPage />} />}
            />
            <Route path="offline" element={<OfflinePage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route
              path="screen-time"
              element={
                <DashboardExperience genZ={<GenZScreenTime />} standard={<AnalyticsPage />} />
              }
            />
            <Route
              path="settings"
              element={<DashboardExperience genZ={<GenZSettings />} standard={<SettingsPage />} />}
            />
            <Route
              path="privacy"
              element={<DashboardExperience genZ={<GenZPrivacy />} standard={<PrivacyPage />} />}
            />
          </Route>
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
