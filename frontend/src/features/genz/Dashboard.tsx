import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Clock3, Compass, Flame, Gamepad2, Leaf, Trophy } from 'lucide-react';
import { useRewards } from '@/store/gamification-preview.store';
import { useWorkspace } from '@/features/auth/workspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { minuteLabel, useAnalytics } from '@/features/analytics/analytics-api';
import {
  emptyPlan,
  getScheduleStatus,
  localDayKey,
  inAwakeDay,
  planSchema,
} from '@/features/workspace/timetable';
import { gamesSchema, recommendGames } from '@/features/workspace/games';
import { browsingSchema, baseBrowsing } from '@/features/workspace/browsing';
import { genZCareerPaths as careerPaths } from './careerPaths';
import { BuddyWelcome } from './BuddyWelcome';
import { MochiChat } from './mochi/MochiChat';
import { DailyReflection, DigitalBalanceToday, TodayPlanning } from './mochi/GoalWidgets';
import { DailyAnalytics } from '@/features/adaptive/DailyAnalytics';
import '@/features/adaptive/adaptive.css';
import { useGenZWorkspace } from './useGenZWorkspace';
import { DashboardWelcome } from './NextDashboard';
import { useQuietMode } from './audio';
import { ArcadeStatus } from './arcade/ArcadeGate';
import { focusScore } from './discoveryData';

const LearningSession = lazy(() =>
  import('./mochi/LearningSession').then((module) => ({ default: module.LearningSession })),
);
const motionImages = import.meta.env.BASE_URL;

function learningStreak(plan: typeof emptyPlan, date: Date) {
  const recorded = new Set(
    Object.entries(plan.activityLog ?? {}).flatMap(([key, state]) =>
      state === 'completed' && key.endsWith('|learning') ? [key.split('|')[0]] : [],
    ),
  );
  const day = new Date(date);
  if (!recorded.has(localDayKey(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (recorded.has(localDayKey(day))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

export function GenZDashboard() {
  const { signedIn } = useWorkspaceSync();
  const analytics = useAnalytics('daily');
  const { journey, profile } = useGenZWorkspace();
  const quiet = useQuietMode();
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const games = useWorkspace('games', gamesSchema, {});
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  });
  const date = new Date();
  const schedule = getScheduleStatus(plan.value, date);
  const { points, events, focusSessions } = useRewards();
  const key = localDayKey(date);
  const focused = Object.values(focusSessions)
    .filter((session) => session.day === key)
    .reduce((sum, session) => sum + session.minutes, 0);
  const completed = schedule.rows.filter(
    (activity) =>
      plan.value.activityLog?.[[key, activity.start, activity.end, activity.kind].join('|')] ===
      'completed',
  );
  const point = (time: string) =>
    inAwakeDay(time, plan.value.settings.wake, plan.value.settings.sleep);
  const learned = completed
    .filter((item) => item.kind === 'learning')
    .reduce((sum, item) => sum + point(item.end) - point(item.start), 0);
  const learningTarget = plan.value.settings.learning;
  const browsingMinutes = browsing.value.estimates[key];
  const browsingTarget = plan.present ? plan.value.settings.recreation : browsing.value.target;
  const trackedActivities = schedule.rows.filter(
    (activity) =>
      plan.value.activityLog?.[[key, activity.start, activity.end, activity.kind].join('|')] !==
      undefined,
  );
  const previewScore = focusScore({
    learning:
      plan.present &&
      learningTarget > 0 &&
      trackedActivities.some(({ kind }) => kind === 'learning')
        ? learned / learningTarget
        : undefined,
    focus: focused > 0 && profile.focus > 0 ? focused / profile.focus : undefined,
    routine:
      trackedActivities.length && schedule.rows.length
        ? completed.length / schedule.rows.length
        : undefined,
    browsing:
      browsingMinutes === undefined
        ? undefined
        : browsingMinutes <= browsingTarget
          ? 1
          : browsingTarget / browsingMinutes,
  });
  const index = signedIn ? analytics.data?.focusScore.value ?? undefined : previewScore;
  const selected = careerPaths.find(({ id }) => profile.path === id);
  const suggestions = recommendGames('Gen Z', profile.interests);
  const progress = signedIn ? analytics.data?.roadmap.completed ?? 0
    : Object.values(events).filter((type) => type === 'milestone').length;
  const played = signedIn ? analytics.data?.totals.gameRounds ?? 0
    : Object.values(games.value).reduce((sum, game) => sum + (game?.played ?? 0), 0);
  return (
    <div className="genz-dashboard" data-quiet={quiet}>
      <DashboardWelcome
        name={profile.previewName ?? ''}
        hasPlan={plan.present}
        goal={plan.value.settings.goal || profile.target}
        streak={learningStreak(plan.value, date)}
      />
      {!journey.approved && (
        <Link className="btn-secondary self-start" to="/dashboard/assistant?setup=1">
          {journey.started || journey.step > 0 ? 'Resume my guided setup' : 'Open guided setup'}
        </Link>
      )}
      <section className="genz-quick next-daily-overview" aria-label="Daily overview">
        <article>
          <Clock3 aria-hidden="true" />
          <span>Learning today</span>
          <strong>
            {signedIn ? minuteLabel(analytics.data?.totals.learningMinutes ?? null)
              : `${learned} / ${plan.present ? learningTarget : journey.settings.learning} min`}
          </strong>
        </article>
        <article>
          <Flame aria-hidden="true" />
          <span>Focus today</span>
          <strong>
            {signedIn ? minuteLabel(analytics.data?.totals.focusMinutes ?? null)
              : `${focused} / ${profile.focus} min`}
          </strong>
        </article>
        <article>
          <Leaf aria-hidden="true" />
          <span>Recreational browsing · manual</span>
          <strong>
            {browsingMinutes === undefined
              ? 'Add an estimate'
              : browsingMinutes + ' / ' + browsingTarget + ' min'}
          </strong>
        </article>
        <article>
          <Trophy aria-hidden="true" />
          <span>Knowledge XP</span>
          <strong>{points}</strong>
        </article>
        <article>
          <Clock3 aria-hidden="true" />
          <span>Measured screen time</span>
          <strong>
            {!signedIn ? 'Sign in to view' : minuteLabel(analytics.data?.totals.browserMinutes ?? null)}
          </strong>
        </article>
        <article>
          <Flame aria-hidden="true" />
          <span>{signedIn ? 'Daily Focus Score' : 'Daily goal progress'}</span>
          <strong>{index === undefined ? 'Awaiting entries' : index + (signedIn ? ' / 100' : '%')}</strong>
        </article>
      </section>
      <div className="next-dashboard-main">
        <MochiChat />
        <div className="next-dashboard-plan">
          <TodayPlanning />
          {plan.present && (
            <Suspense fallback={<p role="status">Loading learning block…</p>}>
              <LearningSession plan={plan.value} approved />
            </Suspense>
          )}
        </div>
      </div>
      <section className="panel stack">
        <h2>{signedIn ? 'Focus Score' : 'Focus goal progress'}</h2>
        {index === undefined ? (
          <p>
            {signedIn
              ? 'Record enough activity to measure progress against at least two goals.'
              : 'Record a study block, a focus session, a timetable activity or a browsing estimate to see a score.'}
          </p>
        ) : (
          <p>
            <strong>{index}{signedIn ? ' / 100' : '%'}</strong> of today’s combined goals
          </p>
        )}
        {signedIn ? <Link to="/dashboard/analytics">See the Focus Score breakdown</Link> : <details>
          <summary>How this is calculated</summary>
          <p>
            Learning counts for 40%, focus for 30%, timetable activities for 20% and your manual
            browsing estimate for 10%. The calculation uses the entries you’ve recorded and
            redistributes the weight of missing entries.
          </p>
        </details>}
      </section>
      <div className="genz-grid">
        <article className="genz-card genz-learning">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <Compass size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Your next direction</h2>
          <p>
            {plan.value.settings.goal ? (
              <strong>{plan.value.settings.goal}</strong>
            ) : selected ? (
              <>
                <strong>{selected.title}</strong>
                <br />
                {selected.topics[0]}
              </>
            ) : (
              'Explore paths based on the things you enjoy.'
            )}
          </p>
          <Link
            className="genz-card-link"
            to={selected ? '/dashboard/roadmap' : '/dashboard/degree-courses'}
          >
            {selected ? 'Open my roadmap' : 'Discover careers'} <ArrowUpRight size={16} />
          </Link>
          <img
            src={motionImages + 'landing-pillar-1.webp'}
            width={240}
            height={240}
            loading="lazy"
            alt=""
          />
        </article>
        <DigitalBalanceToday />
        <article className="genz-card genz-games">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <Gamepad2 size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Mindful Arcade</h2>
          <ArcadeStatus compact />
          <p>
            {suggestions.join(' or ')}
            {played ? ' · ' + played + (signedIn ? ' rounds reported today' : ' rounds saved') : ''}
          </p>
          <Link className="genz-card-link" to="/dashboard/games">
            Open the arcade <ArrowUpRight size={16} />
          </Link>
        </article>
        <article className="genz-card genz-growth">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <Trophy size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Small steps add up</h2>
          <p>
            {progress
              ? progress + ' learning milestones completed.'
              : 'Your learning, focus sessions and completed activities will show here.'}
          </p>
          <Link className="genz-card-link" to="/dashboard/progress">
            Review my progress <ArrowUpRight size={16} />
          </Link>
        </article>
      </div>
      <DailyAnalytics name={profile.previewName || 'You'} />
      <section className="genz-card mochi-surface">
        <DailyReflection />
      </section>
    </div>
  );
}

export function GenZAssistantPage() {
  const [params] = useSearchParams();
  if (params.get('setup') === '1') return <BuddyWelcome />;
  return (
    <div className="genz-dashboard">
      <h1 className="sr-only">Mochi companion</h1>
      <MochiChat layout="expanded" />
    </div>
  );
}
