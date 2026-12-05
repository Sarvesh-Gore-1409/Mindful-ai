import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Compass,
  Flame,
  Gamepad2,
  Leaf,
  LineChart,
  Trophy,
} from 'lucide-react';
import { useRewards } from '@/store/gamification-preview.store';
import { useWorkspace } from '@/features/auth/workspace';
import {
  emptyPlan,
  getScheduleStatus,
  localDayKey,
  planSchema,
} from '@/features/workspace/timetable';
import { gamesSchema, recommendGames } from '@/features/workspace/games';
import { browsingSchema, baseBrowsing } from '@/features/workspace/browsing';
import { careerPaths } from '@/features/career/paths';
import { BuddyWelcome } from './BuddyWelcome';
import { Companion } from './Companion';
import { useGenZWorkspace } from './useGenZWorkspace';

const dateShort = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const motionImages = import.meta.env.BASE_URL;

export function GenZDashboard() {
  const { journey } = useGenZWorkspace();
  if (!journey.started && journey.step === 0) return <BuddyWelcome />;
  if (!journey.approved)
    return (
      <div className="genz-dashboard">
        <Companion compact />
      </div>
    );
  return <PersonalOverview />;
}

function PersonalOverview() {
  const { journey, profile } = useGenZWorkspace();
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const games = useWorkspace('games', gamesSchema, {});
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  });
  const date = new Date();
  const minutes = browsing.value.estimates[localDayKey(date)];
  const schedule = getScheduleStatus(plan.value, date);
  const { points, events } = useRewards();
  const selected = careerPaths.find(({ id }) => profile.path === id);
  const suggestions = recommendGames('Gen Z', profile.interests);
  const progress = Object.entries(events).filter(([, type]) => type === 'milestone').length;
  const focus = Object.values(events).filter((type) => type === 'focus').length;
  const played = Object.values(games.value).reduce((sum, game) => sum + (game?.played ?? 0), 0);
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Hey, {profile.previewName || 'there'}! <em>Let’s build your future.</em>
        </h1>
        <p>Less scrolling. More learning. Meaningful growth.</p>
      </header>
      <div className="genz-feature">
        <Companion compact />
      </div>
      <section className="genz-quick" aria-label="Daily overview">
        <article>
          <Clock3 aria-hidden="true" />
          <span>Learning target</span>
          <strong>{journey.approved ? journey.settings.learning : profile.duration} min</strong>
        </article>
        <article>
          <Flame aria-hidden="true" />
          <span>Focus sessions</span>
          <strong>{focus}</strong>
        </article>
        <article>
          <Leaf aria-hidden="true" />
          <span>Recreational goal</span>
          <strong>{browsing.value.target} min</strong>
        </article>
        <article>
          <Trophy aria-hidden="true" />
          <span>Knowledge XP</span>
          <strong>{points}</strong>
        </article>
      </section>
      <div className="genz-grid">
        <article className="genz-card genz-today">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <CalendarDays size={20} aria-hidden="true" />
            </span>
            <span className="genz-kicker">{dateShort.format(date)}</span>
          </header>
          <h2>Today’s timetable</h2>
          {schedule.next && (
            <p className="genz-next">
              <strong>Up next</strong> {schedule.next.start} · {schedule.next.label}
            </p>
          )}
          {schedule.current && (
            <p className="genz-next">
              <strong>In progress</strong> {schedule.current.label}
            </p>
          )}
          {schedule.rows.length ? (
            <ul className="genz-mini-schedule">
              {schedule.rows.slice(0, 3).map(({ label, start }) => (
                <li key={start}>
                  <time>{start}</time>
                  {label}
                </li>
              ))}
            </ul>
          ) : (
            <p>Build a weekly plan around your real classes, work, learning and breaks.</p>
          )}
          <Link className="genz-card-link" to="/dashboard/timetable">
            Open my timetable <ArrowUpRight size={16} />
          </Link>
        </article>
        <article className="genz-card genz-learning">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <Compass size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Your next direction</h2>
          <p>
            {selected ? (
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
            to={selected ? '/dashboard/roadmap' : '/dashboard/career'}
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
        <article className="genz-card genz-wellness">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <LineChart size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Screen-time balance</h2>
          <p>
            {minutes === undefined
              ? 'Add a manual estimate to get started.'
              : minutes + ' min estimated recreational use today.'}
          </p>
          {minutes !== undefined && (
            <progress
              className="genz-progress"
              aria-label="Estimated use towards daily goal"
              value={Math.min(minutes, browsing.value.target)}
              max={browsing.value.target || 1}
            />
          )}
          {schedule.browsing && <p>Next planned browsing · {schedule.browsing.start}</p>}
          <Link className="genz-card-link" to="/dashboard/screen-time">
            See screen time <ArrowUpRight size={16} />
          </Link>
        </article>
        <article className="genz-card genz-games">
          <header className="genz-card-head">
            <span className="genz-tile-icon">
              <Gamepad2 size={20} aria-hidden="true" />
            </span>
          </header>
          <h2>Train your brain</h2>
          <p>
            {suggestions.join(' or ')}
            {played ? ' · ' + played + ' rounds saved' : ''}
          </p>
          <Link className="genz-card-link" to="/dashboard/games">
            Play a mind game <ArrowUpRight size={16} />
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
    </div>
  );
}

export function GenZAssistantPage() {
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <p className="genz-kicker">Your AI companion</p>
        <h1>
          Make a plan <em>with Mira.</em>
        </h1>
      </header>
      <Companion />
    </div>
  );
}
