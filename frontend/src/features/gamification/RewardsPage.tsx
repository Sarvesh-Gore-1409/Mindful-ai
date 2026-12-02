import { Award, Trophy } from 'lucide-react';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { rewards, useRewards } from '@/store/gamification-preview.store';

const rules = [
  ['focus', 'Complete a focus session'],
  ['quiz', 'Complete the sample learning quiz'],
  ['offline', 'Complete an offline break'],
  ['milestone', 'Complete a learning milestone'],
  ['weekly', 'Complete the sample weekly wellness challenge'],
] as const;

export function RewardsPage() {
  const { events, points, award } = useRewards();
  const values = Object.values(events);
  const count = (event: (typeof values)[number]) =>
    values.filter((value) => value === event).length;
  const eligible = ['focus', 'offline', 'milestone'].every((event) =>
    values.includes(event as (typeof values)[number]),
  );
  const claimed = Boolean(events['weekly:sample']);
  const badges = [
    ['First Focus', count('focus') >= 1],
    ['Mindful Beginner', points > 0],
    ['Digital Balance', claimed],
    ['Learning Explorer', count('quiz') >= 1],
    ['Consistent Learner', count('milestone') >= 2],
    ['Focus Champion', count('focus') >= 3],
    ['Offline Explorer', count('offline') >= 1],
    ['Career Pathfinder', count('milestone') >= 1],
  ] as const;

  return (
    <div className="stack">
      <PreviewHeading title="Gamification">
        Personal progress and optional challenges. All demonstration values are provisional.
      </PreviewHeading>
      <section className="panel glass stack">
        <h2>
          <Trophy aria-hidden="true" /> Demonstration reward balance
        </h2>
        <p className="metric-value reward-text" role="status">
          {points} points
        </p>
        <p>
          {count('focus')} focus sessions · {count('milestone')} learning milestones ·{' '}
          {count('offline')} offline breaks
        </p>
      </section>
      <section className="panel stack">
        <h2>Optional weekly wellness challenge</h2>
        <p>
          Complete a focus session, an offline break, and a roadmap milestone during this preview.
        </p>
        <button
          className="btn-primary self-start"
          disabled={!eligible || claimed}
          onClick={() => award('weekly', 'sample')}
        >
          {claimed ? 'Challenge completed' : 'Claim 100 demonstration points'}
        </button>
      </section>
      <section className="stack">
        <h2>Achievements</h2>
        <div className="card-grid">
          {badges.map(([title, earned]) => (
            <article key={title} className="panel stack">
              <h3 className={earned ? 'reward-text' : ''}>
                <Award aria-hidden="true" /> {title}
              </h3>
              <p>{earned ? 'Earned' : 'Available'}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <h2>Demonstration reward rules</h2>
        <dl className="summary">
          {rules.map(([type, label]) => (
            <div key={type}>
              <dt>{label}</dt>
              <dd>+{rewards[type]} points</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
