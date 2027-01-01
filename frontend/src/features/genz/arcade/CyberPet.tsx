import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useRewards } from '@/store/gamification-preview.store';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, planSchema } from '@/features/workspace/timetable';
import { accountError } from '@/features/auth/account-api';
import { useGenZWorkspace } from '../useGenZWorkspace';
import { useArcadeAccess } from './allowance';
import './arcade.css';

const stages = [
  'Knowledge Egg',
  'Baby Mochi',
  'Curious Explorer',
  'Skill Learner',
  'Focus Guardian',
  'Knowledge Master',
];
const thresholds = [0, 1, 3, 6, 10, 16];
const looks = [
  { id: 'peach', text: 'Peach studio', stage: 0 },
  { id: 'sage', text: 'Sage garden', stage: 2 },
  { id: 'orchid', text: 'Lavender sky', stage: 4 },
] as const;

export function CyberPet() {
  const workspace = useGenZWorkspace();
  const { journey } = workspace;
  const plan = useWorkspace('timetable', planSchema, emptyPlan).value;
  const { events, owner, snapshot, rewardStatus } = useRewards();
  const arcade = useArcadeAccess();
  const completedGolden = Object.entries(plan.activityLog ?? {}).filter(([key, mark]) => {
    if (mark !== 'completed') return false;
    const [, start, end, kind] = key.split('|');
    return (
      kind === 'learning' &&
      plan.week.some((days) =>
        days.some((row) => row.category === 'golden' && row.start === start && row.end === end),
      )
    );
  }).length;
  const previewActions =
    completedGolden + Object.values(events).filter((item) => item !== 'weekly').length;
  const previewStage = Math.max(
    0,
    thresholds.findLastIndex((threshold) => previewActions >= threshold),
  );
  const actions = owner ? snapshot?.pet.actions ?? 0 : previewActions;
  const stage = owner ? snapshot?.pet.stage ?? 0 : previewStage;
  const next = thresholds[stage + 1];
  const asleep = arcade.data?.remainingMs === 0;
  const selected =
    looks.find((item) => item.id === journey.petSkin && item.stage <= stage)?.id ?? 'peach';
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Meet your <em>Cyber-Pet.</em>
        </h1>
        <p>
          {owner
            ? 'It grows with completed focus sessions, roadmap milestones, and timed offline breaks.'
            : 'It grows when you learn, practice or take mindful offline breaks.'}
        </p>
      </header>
      <section className="panel stack" aria-labelledby="pet-stage-title">
        <div className="pet-stage" data-skin={selected} data-sleep={asleep}>
          <svg
            viewBox="0 0 160 160"
            role="img"
            aria-label={
              stage === 0
                ? 'Illustrated knowledge egg'
                : asleep
                  ? 'Cyber-pet resting peacefully'
                  : 'Illustrated smiling cyber-pet'
            }
          >
            <ellipse cx="82" cy="139" rx="49" ry="9" fill="var(--arena-lavender)" />
            {stage === 0 ? (
              <>
                <path
                  d="M42 106c0-30 18-69 39-69s39 39 39 69c0 24-15 35-39 35s-39-11-39-35Z"
                  fill="var(--arena-rose)"
                  stroke="var(--arena-plum)"
                  strokeWidth="4"
                />
                <path
                  d="m76 78 5 10 11 2-8 7 2 11-10-5-10 5 2-11-8-7 11-2"
                  fill="var(--arena-orange)"
                />
              </>
            ) : (
              <>
                <path
                  d="M48 55 41 21q24 7 33 25m29 7 14-32q16 18 8 39"
                  stroke="var(--arena-plum)"
                  strokeWidth="4"
                  fill="var(--arena-lavender)"
                />
                <path
                  d="M28 94c0-32 23-53 54-53s50 21 50 53c0 31-25 43-51 43S28 125 28 94Z"
                  fill="var(--arena-rose)"
                  stroke="var(--arena-plum)"
                  strokeWidth="4"
                />
                <path
                  d={asleep ? 'M57 92q7 6 14 0m22 0q7 6 14 0' : 'M57 92q7-10 14 0m22 0q7-10 14 0'}
                  fill="none"
                  stroke="var(--arena-text)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M76 105q6 7 13 0"
                  fill="none"
                  stroke="var(--arena-plum)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {stage >= 3 && (
                  <path
                    d="m78 46 6-15 8 9 10-5-2 16"
                    fill="var(--arena-orange)"
                    stroke="var(--arena-plum)"
                    strokeWidth="2"
                  />
                )}
                {stage >= 4 && <path d="m57 120 22 9 29-12-11 18-30 2Z" fill="var(--arena-plum)" />}
              </>
            )}
          </svg>
        </div>
        <h2 id="pet-stage-title">
          <Sparkles aria-hidden="true" size={18} /> {stages[stage]}
        </h2>
        {owner && rewardStatus === 'loading' && <p role="status">Loading your Cyber-Pet progress…</p>}
        {owner && rewardStatus === 'error' && <p role="alert">Cyber-Pet progress is unavailable.</p>}
        <p>
          {asleep
            ? 'Resting after today’s arcade time.'
            : 'Your companion stays happy while you are away.'}
        </p>
        {next ? (
          <>
            <progress aria-label="Cyber-pet evolution progress" max={next} value={actions} />
            <p>
              {actions} recorded activities · {Math.max(0, next - actions)} to the next stage.
            </p>
          </>
        ) : (
          <p>{actions} recorded activities · All evolution stages reached.</p>
        )}
        <div className="workspace-actions">
          {looks.map((look) => (
            <button
              type="button"
              key={look.id}
              className="btn-secondary"
              disabled={stage < look.stage || workspace.pending}
              aria-pressed={selected === look.id}
              onClick={() =>
                void workspace.save({ ...journey, petSkin: look.id }).catch(() => undefined)
              }
            >
              {look.text}
              {stage < look.stage ? ' · ' + stages[look.stage] : ''}
            </button>
          ))}
        </div>
        {workspace.error && <p role="alert">{accountError(workspace.error)}</p>}
        <div className="workspace-actions">
          <Link to="/dashboard/golden-study">Open my study block</Link>
          <Link to="/dashboard/offline">Try an offline activity</Link>
          <Link to="/dashboard/games">Visit Mindful Arcade</Link>
        </div>
      </section>
    </div>
  );
}
