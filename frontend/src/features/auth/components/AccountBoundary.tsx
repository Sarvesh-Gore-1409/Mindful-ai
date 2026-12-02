import { useEffect } from 'react';
import { Link, Navigate, Outlet, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { defaultProfile, useProfile } from '@/store/onboarding-preview.store';
import { useFocus } from '@/store/focus-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { rewards, useRewards } from '@/store/gamification-preview.store';
import { gameNames, gameRoutes, gamesSchema } from '@/features/workspace/games';
import { experienceOptions } from '@/features/onboarding/experience-data';
import { resetDashboardPreview, useDemoAccess, useHydratedAccount } from '../dashboard-access';
import { useAccountAccess, useSaveWorkspace, type Account } from '../account-api';

const profileSchema = z
  .object({
    cohort: z.enum(['student', 'professional']),
    target: z.string(),
    goals: z.string(),
    skills: z.string(),
    interests: z.array(z.string()),
    work: z.string(),
    duration: z.union([z.literal(15), z.literal(20), z.literal(30)]),
    focus: z.number(),
    hours: z.string(),
    reduction: z.number(),
    offline: z.string(),
    reminders: z.boolean(),
    path: z.string(),
    distraction: z.string().optional(),
    hiddenModules: z.array(z.string()).optional(),
  })
  .partial();
const eventKinds = Object.keys(rewards) as (keyof typeof rewards)[];
const progressSchema = z.object({ events: z.record(z.string(), z.enum(eventKinds)) });

export function AccountBoundary() {
  const [params] = useSearchParams();
  const demo = useDemoAccess((state) => state.active);
  const enableDemo = useDemoAccess((state) => state.enable);
  const markedDemo = params.get('demo') === '1';
  const priorAccount = useHydratedAccount((state) => state.email);
  const { availability, account } = useAccountAccess();

  useEffect(() => {
    if (markedDemo) enableDemo();
  }, [enableDemo, markedDemo]);
  if (account.data) return <AuthenticatedDashboard account={account.data} />;
  if (!priorAccount && (demo || markedDemo || availability.data === false || availability.isError))
    return <Outlet />;
  if (availability.isPending || (availability.data === true && account.isPending))
    return <LoadingSpinner label="Checking your session…" />;
  if (availability.isError || account.isError)
    return (
      <div className="page-container stack">
        <h1>Could not check your session</h1>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void (availability.isError ? availability.refetch() : account.refetch())}
        >
          Retry
        </button>
        <Link to="/login">Back to sign in</Link>
      </div>
    );
  return <Navigate to="/login" replace />;
}

function AuthenticatedDashboard({ account }: { account: Account }) {
  const hydrated = useHydratedAccount((state) => state.email);
  const events = useRewards((state) => state.events);
  const { mutate } = useSaveWorkspace();
  const savedProgress = progressSchema.safeParse(account.workspace.progress).data?.events;

  useEffect(() => {
    if (hydrated === account.email) return;
    resetDashboardPreview();
    const persisted = profileSchema.safeParse(account.workspace.profile).data;
    const profile = {
      ...defaultProfile,
      ...persisted,
      previewName: account.name,
      previewExperience: experienceOptions[account.experience].title,
    };
    useProfile.setState({ profile });
    const priorEvents = { ...progressSchema.safeParse(account.workspace.progress).data?.events };
    if (account.experience === 'genZ') {
      const gameResults = gamesSchema.safeParse(account.workspace.games).data;
      for (const [index, name] of gameNames.entries()) {
        if (gameResults?.[name]?.played) priorEvents['game:' + gameRoutes[index]] = 'game';
      }
    }
    useRewards.setState({
      events: priorEvents,
      points: Object.values(priorEvents).reduce((sum, type) => sum + rewards[type], 0),
    });
    const lastEvent = (kind: string) =>
      Math.max(
        0,
        ...Object.keys(priorEvents)
          .filter((key) => key.startsWith(kind + ':'))
          .map((key) => Number(key.split(':')[1]) || 0),
      );
    useFocus.setState({ id: lastEvent('focus') });
    useWellness.setState({ breakId: lastEvent('offline') });
    useHydratedAccount.setState({ email: account.email });
  }, [account, hydrated]);

  useEffect(() => {
    if (
      hydrated !== account.email ||
      Object.keys(events).length === 0 ||
      JSON.stringify(events) === JSON.stringify(savedProgress)
    )
      return;
    const timer = window.setTimeout(() => mutate({ section: 'progress', value: { events } }), 350);
    return () => window.clearTimeout(timer);
  }, [account.email, events, hydrated, mutate, savedProgress]);

  if (account.experience !== 'genZ' && !account.workspace.profile)
    return <Navigate to="/onboarding/welcome" replace />;
  return hydrated === account.email ? (
    <Outlet />
  ) : (
    <LoadingSpinner label="Loading your dashboard…" />
  );
}
