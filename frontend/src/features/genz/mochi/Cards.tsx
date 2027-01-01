import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Cloud,
  Compass,
  Feather,
  Gamepad2,
  Grid3X3,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { accountError } from '@/features/auth/account-api';
import { useAnalytics } from '@/features/analytics/analytics-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { ConversationGuidance } from '@/features/career/GuidancePanels';
import { EducationalResources } from '@/features/resources/EducationalResources';
import { useWorkspace } from '@/features/auth/workspace';
import {
  genZCareerPaths as careerPaths,
  careerResources as resources,
  type GenZCareerPath as CareerPath,
} from '../careerPaths';
import { usageSchema, learningByDay } from '@/features/adaptive/metrics';
import { RoadmapCard as ResourceRoadmap } from '@/features/adaptive/RoadmapCard';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { gameDescriptions, gameLink, gamesSchema } from '@/features/workspace/games';
import { emptyPlan, localDayKey, planSchema } from '@/features/workspace/timetable';
import { useRewards, rewards } from '@/store/gamification-preview.store';
import { useGenZWorkspace } from '../useGenZWorkspace';
import { journeyCareers } from '../journey';
import { ConceptCard } from '../ConceptCard';
import { Quiz } from '../knowledge/Quiz';
import { downloadReport } from '../reportExport';
import { ScrollingCard } from './PlannerCard';
import { GoalPlanner } from './GoalPlanner';
import { DailyReflection } from './GoalWidgets';
import { findLesson } from './tutor';
import type { Message } from './conversation';

const Discovery = lazy(() =>
  import('../Discovery').then(({ Discovery }) => ({ default: Discovery })),
);
const PlannedLearning = lazy(() =>
  import('./LearningSession').then((module) => ({ default: module.LearningSession })),
);

type Props = {
  message: Message;
  promptText?: string;
  send: (text: string) => void;
  saved: string[];
  saveTopic: (topic: string) => Promise<boolean>;
  onCelebrate: () => void;
};
export function MessageCard({ message, promptText, send, saved, saveTopic, onCelebrate }: Props) {
  if (message.intent !== 'timetable' && message.actions?.includes('draft-timetable')) {
    return <GoalPlanner initialInstruction={promptText} onCelebrate={onCelebrate} send={send} />;
  }
  switch (message.intent) {
    case 'career':
      return (
        <>
          <ConversationGuidance />
          <EducationalResources />
          <CareerCards topic={message.topic} send={send} />
          <details className="mochi-card">
            <summary>Try the career, degree and course quiz</summary>
            <Suspense fallback={<p role="status">Opening career quiz…</p>}>
              <Discovery onAsk={send} />
            </Suspense>
          </details>
        </>
      );
    case 'roadmap':
      return (
        <>
          <ConversationGuidance roadmap />
          <EducationalResources />
          <RoadmapResponse topic={message.topic} send={send} />
        </>
      );
    case 'timetable':
      return <GoalPlanner initialInstruction={promptText} onCelebrate={onCelebrate} send={send} />;
    case 'scrolling':
      return <ScrollingCard send={send} />;
    case 'browsing':
      return <ActivityCard browsing send={send} />;
    case 'progress':
      return <ActivityCard send={send} />;
    case 'games':
      return <GameCards />;
    case 'tutor':
      return message.topic ? (
        <>
          <TutorCard topic={message.topic} saved={saved} saveTopic={saveTopic} send={send} />
          <EducationalResources topicTitle={message.topic} />
        </>
      ) : null;
    case 'break':
      return (
        <section className="mochi-card">
          <h3>Take a break</h3>
          <Link to="/dashboard/offline">Choose an offline activity</Link>
          <Link to="/dashboard/focus">Open the focus timer</Link>
        </section>
      );
    case 'focus':
      return (
        <section className="mochi-card">
          <h3>Protect a little focus time</h3>
          <Link to="/dashboard/focus">Start a focus session</Link>
        </section>
      );
    default:
      return null;
  }
}

function RoadmapResponse({ topic, send }: { topic?: string; send: Props['send'] }) {
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  return timetable.present && timetable.value.settings.goal ? (
    <Suspense fallback={<p role="status">Opening your study block…</p>}>
      <PlannedLearning plan={timetable.value} send={send} approved />
    </Suspense>
  ) : (
    <CareerCards roadmap topic={topic} send={send} />
  );
}

function CareerCards({
  topic,
  send,
  roadmap = false,
}: {
  topic?: string;
  send: (text: string) => void;
  roadmap?: boolean;
}) {
  const workspace = useGenZWorkspace();
  const { profile, journey } = workspace;
  const [choice, setChoice] = useState<CareerPath>();
  const [preview, setPreview] = useState<CareerPath>();
  const [result, setResult] = useState('');
  const { events, award } = useRewards();
  const committed = careerPaths.find(({ id }) => id === profile.path);
  const matched = journeyCareers({
    ...journey.answers,
    interests: [journey.answers.interests, topic].filter(Boolean).join(' '),
  });
  const seed = [
    ...new Set<CareerPath>([
      ...matched,
      ...careerPaths.filter(({ id }) =>
        ['games', 'software', 'design', 'cyber', 'animation'].includes(id),
      ),
    ]),
  ];
  const path = preview ?? (roadmap ? committed : undefined);
  const confirm = (value: CareerPath, label: string) => {
    setResult('');
    void workspace
      .save(journey, { path: value.id, target: value.title })
      .then(() => {
        setChoice(undefined);
        setPreview(value);
        setResult(label + ' saved to your dashboard.');
      })
      .catch(() => undefined);
  };
  return (
    <section className="mochi-card">
      {path ? (
        <>
          <h3>
            <BookOpen size={17} aria-hidden="true" /> {path.title} roadmap
          </h3>
          {path.id === 'animation' ? (
            <>
              <ol>
                {path.topics.map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ol>
              <div className="mochi-card-actions">
                <a href="https://www.youtube.com/@BlenderOfficial/playlists">
                  Blender video lessons
                </a>
                <a href="https://docs.blender.org/manual/en/latest/animation/keyframes/editing.html">
                  Blender keyframe reference
                </a>
                <a href={resources.animation[1]}>Practice keyframing</a>
              </div>
            </>
          ) : (
            <ResourceRoadmap subject={path.title} />
          )}
          {path.id === 'software' && (
            <p>
              <a href="https://cs50.harvard.edu/x/weeks/3/">Algorithms lecture</a> ·{' '}
              <a href="https://cs50.harvard.edu/x/weeks/5/">Data structures lecture</a>
            </p>
          )}
          {path.id === committed?.id ? (
            <ol className="stack" aria-label="Concept milestones">
              {path.topics.map((title, index) => {
                const key = path.id + '-' + index;
                return (
                  <ConceptCard
                    key={key}
                    topic={title}
                    path={path}
                    index={index}
                    resource={resources[path.id]}
                    progress={journey.concepts?.[key]}
                    complete={Boolean(events['milestone:' + key])}
                    pending={workspace.pending}
                    onAsk={send}
                    save={(concept) =>
                      void workspace
                        .save({ ...journey, concepts: { ...journey.concepts, [key]: concept } })
                        .then(() => {
                          if (concept.stage === 'completed') award('milestone', key);
                        })
                        .catch(() => undefined)
                    }
                  />
                );
              })}
            </ol>
          ) : (
            <button type="button" onClick={() => setChoice(path)}>
              Save roadmap
            </button>
          )}
          <div className="mochi-card-actions">
            <button type="button" onClick={() => send('Create my timetable')}>
              Add to timetable
            </button>
            <Link to="/dashboard/games">Practice with knowledge games</Link>
            <Link to="/dashboard/roadmap">Open dashboard roadmap</Link>
          </div>
        </>
      ) : (
        <>
          <h3>
            <Compass size={17} aria-hidden="true" /> Explore career paths
          </h3>
          {seed.map((value) => (
            <details key={value.id} open={value.id === seed[0]?.id || undefined}>
              <summary>{value.title}</summary>
              <div className="stack">
                <p>{value.description}</p>
                <p>
                  <strong>Skills</strong> {value.skills.join(' · ')}
                </p>
                <small>
                  {matched.includes(value) && (journey.answers.interests || topic)
                    ? 'This direction connects with interests you shared.'
                    : 'Try a short project to see if you enjoy this kind of work.'}
                </small>
                <div className="mochi-card-actions">
                  <button type="button" onClick={() => setChoice(value)}>
                    Explore career
                  </button>
                  <button type="button" onClick={() => setPreview(value)}>
                    View roadmap
                  </button>
                </div>
              </div>
            </details>
          ))}
          <Link to="/dashboard/career">Open career discovery</Link>
        </>
      )}
      {choice && (
        <div className="mochi-card">
          <p>
            Make <strong>{choice.title}</strong> your dashboard career direction?
          </p>
          <div className="mochi-card-actions">
            <button
              type="button"
              disabled={workspace.pending}
              onClick={() => confirm(choice, 'Career and roadmap')}
            >
              Confirm career
            </button>
            <button type="button" onClick={() => setChoice(undefined)}>
              Keep exploring
            </button>
          </div>
        </div>
      )}
      {result && <p role="status">{result}</p>}
      {workspace.error && <p role="alert">{accountError(workspace.error)}</p>}
    </section>
  );
}

const games = [
  {
    name: 'Snakes & Ladders',
    Icon: Grid3X3,
    difficulty: 'Easy · 5–8 min',
    category: 'Logic and career trivia',
  },
  {
    name: 'Knowledge Flyer',
    Icon: Feather,
    difficulty: 'Challenge · 2–5 min',
    category: 'Fast concept recall',
  },
  {
    name: 'Cloud Jump Trivia',
    Icon: Cloud,
    difficulty: 'Easy · 3–6 min',
    category: 'Concept vocabulary',
  },
] as const;

export function GameCards() {
  const saved = useWorkspace('games', gamesSchema, {}).value;
  const recent = games
    .map(({ name }) => ({ name, round: saved[name]?.lastRound }))
    .filter(({ round }) => round)
    .sort((a, b) => (b.round?.at ?? '').localeCompare(a.round?.at ?? ''))[0];
  return (
    <section className="mochi-card">
      <h3>
        <Gamepad2 size={17} aria-hidden="true" /> Knowledge games
      </h3>
      {recent?.round && (
        <section className="mochi-game-result">
          <strong>
            <Sparkles size={15} aria-hidden="true" /> Latest round · {recent.name}
          </strong>
          <p>
            {recent.round.score}% · {recent.round.correct} of {recent.round.answered} correct · +
            {recent.round.xp} XP
          </p>
          <small>{recent.round.answered - recent.round.correct} incorrect answers.</small>
          {Boolean(recent.round.missed?.length) && (
            <p>Review next · {recent.round.missed?.join(', ')}</p>
          )}
          {recent.round.concepts.length > 0 && (
            <small>Practiced {recent.round.concepts.join(', ')}</small>
          )}
        </section>
      )}
      {games.map(({ name, Icon, difficulty, category }) => (
        <article key={name} className="mochi-card">
          <h4>
            <Icon size={18} aria-hidden="true" /> {name}
          </h4>
          <small>
            {difficulty} · {category}
          </small>
          <p>{gameDescriptions[name]}</p>
          {saved[name] && <small>Personal best {saved[name]?.best}%</small>}
          <Link to={gameLink(name)}>Play {name}</Link>
        </article>
      ))}
    </section>
  );
}

function ActivityCard({
  browsing = false,
  send,
}: {
  browsing?: boolean;
  send: (text: string) => void;
}) {
  const { signedIn } = useWorkspaceSync();
  return signedIn ? (
    <RecordedActivityCard browsing={browsing} send={send} />
  ) : (
    <PreviewActivityCard browsing={browsing} send={send} />
  );
}

function RecordedActivityCard({
  browsing,
  send,
}: {
  browsing: boolean;
  send: (text: string) => void;
}) {
  const report = useAnalytics('daily');
  const snapshot = report.data;
  const totals = snapshot?.totals;
  const [error, setError] = useState('');
  const minutes = (value: number | null | undefined) => (value == null ? 'No entry' : value + ' min');
  const rows: [string, string][] = !totals || !snapshot ? [] : browsing
    ? [
        ['Measured browser use', minutes(totals.browserMinutes)],
        ['Measured recreational browsing', minutes(totals.recreationalMinutes)],
        ['Manually entered phone time', minutes(totals.manualPhoneMinutes)],
      ]
    : [
        ['Completed learning', minutes(totals.learningMinutes)],
        ['Completed focus', minutes(totals.focusMinutes)],
        ['Timetable activities completed', totals.completedTasks + ' / ' + totals.plannedTasks],
        ['Career roadmap', snapshot.roadmap.total > 0
          ? snapshot.roadmap.completed + ' / ' + snapshot.roadmap.total
          : 'No roadmap recorded'],
        ['Recorded game rounds', String(totals.gameRounds)],
      ];
  return (
    <section className="mochi-card">
      <h3>{browsing ? 'Today’s digital balance' : 'Today’s progress'}</h3>
      {report.isPending && <p role="status">Loading your recorded progress…</p>}
      {report.isError && <p role="alert">Your progress is unavailable right now.</p>}
      {totals && snapshot && (
        <>
          {!browsing && <DailyReflection />}
          <dl className="mochi-metrics">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {snapshot.report.recommendations[0] && <p>{snapshot.report.recommendations[0]}</p>}
        </>
      )}
      <div className="mochi-card-actions">
        <Link to={browsing ? '/dashboard/screen-time' : '/dashboard/progress'}>
          {browsing ? 'Review screen time' : 'View full report'}
        </Link>
        {!browsing && <Link to="/dashboard/achievements">View achievements</Link>}
        {!browsing && snapshot && (
          <button type="button" onClick={() =>
            void downloadReport(
              { period: snapshot.through, summary: 'Recorded activities and learning progress', rows },
              'pdf',
            ).catch(() => setError('Could not download this report. Open your full report to try again.'))
          }>
            Download report
          </button>
        )}
        <button type="button" onClick={() =>
          send(browsing ? 'When can I use social media?' : 'Show my learning roadmap')
        }>
          {browsing ? 'Plan a scrolling break' : 'Explore next concept'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function PreviewActivityCard({
  browsing = false,
  send,
}: {
  browsing?: boolean;
  send: (text: string) => void;
}) {
  const { profile } = useGenZWorkspace();
  const { points, events, focusSessions, milestoneDays } = useRewards();
  const plan = useWorkspace('timetable', planSchema, emptyPlan).value;
  const usage = useWorkspace('dailyUsage', usageSchema, { days: {} }).value.days;
  const browse = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: profile.reduction,
  }).value;
  const games = useWorkspace('games', gamesSchema, {}).value;
  const [error, setError] = useState('');
  const today = localDayKey(new Date());
  const active = Object.values(focusSessions).filter((session) => session.day === today);
  const focus = active.reduce((total, session) => total + session.minutes, 0);
  const learning = (learningByDay(plan)[today] ?? 0) + (usage[today]?.learning ?? 0);
  const completed = Object.entries(plan.activityLog ?? {}).filter(
    ([key, status]) => status === 'completed' && key.startsWith(today + '|'),
  ).length;
  const rounds = Object.values(games).filter((entry) => entry?.days?.includes(today)).length;
  const todayRecords = Object.values(games).flatMap((entry) =>
    entry?.lastRound?.day === today ? [entry.lastRound] : [],
  );
  const correct = todayRecords.reduce((total, result) => total + result.correct, 0);
  const concepts = [...new Set(todayRecords.flatMap((result) => result.concepts))];
  const milestones = Object.entries(milestoneDays).filter(
    ([key, date]) => date === today && events[key] === 'milestone',
  ).length;
  const career = careerPaths.find(({ id }) => id === profile.path);
  const roadmap =
    career?.topics.filter((_, index) => events['milestone:' + career.id + '-' + index]).length ?? 0;
  const estimate = browse.estimates[today];
  const apps = (browse.apps ?? [])
    .filter((entry) => entry.date === today)
    .sort((a, b) => b.minutes - a.minutes);
  const rows: [string, string][] = [
    ['Active learning', learning + ' min'],
    ['Completed focus', active.length + ' sessions · ' + focus + ' min'],
    ['Timetable activities completed', String(completed)],
    ['Different games played today', String(rounds)],
    ['Correct answers in latest saved rounds today', String(correct)],
    ['Concepts practiced in those rounds', concepts.join(', ') || 'No entries'],
    ['Milestones completed today', String(milestones)],
    [
      'Career roadmap',
      career ? roadmap + ' / ' + career.topics.length + ' completed' : 'Choose a career',
    ],
    [
      'XP from recorded focus and milestones today',
      String(active.length * rewards.focus + milestones * rewards.milestone),
    ],
    ['Total XP', String(points)],
  ];
  const remaining = estimate === undefined ? undefined : Math.max(0, browse.target - estimate);
  const usedPercent =
    estimate === undefined || browse.target === 0
      ? undefined
      : Math.min(100, Math.round((estimate / browse.target) * 100));
  return (
    <section className="mochi-card">
      <h3>
        <Trophy size={17} aria-hidden="true" />{' '}
        {browsing ? 'Today’s digital balance' : 'Today’s progress'}
      </h3>
      {browsing ? (
        <>
          <dl className="mochi-metrics">
            <div>
              <dt>Estimated recreational browsing</dt>
              <dd>{estimate === undefined ? 'No entry' : estimate + ' min'}</dd>
            </div>
            <div>
              <dt>Remaining recreational target</dt>
              <dd>
                {remaining === undefined ? browse.target + ' min target' : remaining + ' min'}
              </dd>
            </div>
            <div>
              <dt>Phone usage (manual)</dt>
              <dd>{usage[today] ? usage[today].phone + ' min' : 'No entry'}</dd>
            </div>
            <div>
              <dt>Active learning and focus</dt>
              <dd>
                {learning} min learning · {focus} min focus
              </dd>
            </div>
          </dl>
          {estimate !== undefined && (
            <progress
              aria-label="Estimated browsing against your daily target"
              max={browse.target || 1}
              value={Math.min(estimate, browse.target || 1)}
            />
          )}
          {usedPercent !== undefined && (
            <div className="mochi-balance">
              <span
                className="mochi-balance-ring"
                aria-hidden="true"
                style={{
                  background:
                    'conic-gradient(var(--mochi-accent) ' +
                    usedPercent +
                    '%, var(--mochi-learning) 0)',
                }}
              />
              <p>{usedPercent}% of your recreational target logged.</p>
            </div>
          )}
          <p>Automatic website tracking is unavailable. App entries below are your manual logs.</p>
          {apps.length > 0 && (
            <ul>
              {apps.slice(0, 3).map((app) => (
                <li key={app.id}>
                  {app.name} · {app.minutes} min
                </li>
              ))}
            </ul>
          )}
          <div className="mochi-card-actions">
            <Link to="/dashboard/screen-time">Review screen time</Link>
            <button type="button" onClick={() => send('When can I use social media?')}>
              Plan a scrolling break
            </button>
          </div>
        </>
      ) : (
        <>
          <DailyReflection />
          <dl className="mochi-metrics">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mochi-card-actions">
            <Link to="/dashboard/progress">View full report</Link>
            <Link to="/dashboard/achievements">View achievements</Link>
            <button
              type="button"
              onClick={() =>
                void downloadReport(
                  { period: today, summary: 'Recorded activities and learning progress', rows },
                  'pdf',
                ).catch(() =>
                  setError('Could not download this report. Open your full report to try again.'),
                )
              }
            >
              Download report
            </button>
            <button type="button" onClick={() => send('Show my learning roadmap')}>
              Explore next concept
            </button>
            <button type="button" onClick={() => send('Plan tomorrow')}>
              Plan tomorrow
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function TutorCard({
  topic,
  saved,
  saveTopic,
  send,
}: {
  topic: string;
  saved: string[];
  saveTopic: (topic: string) => Promise<boolean>;
  send: Props['send'];
}) {
  const [mode, setMode] = useState<'simple' | 'example' | 'quiz'>();
  const [feedback, setFeedback] = useState('');
  const { profile, journey, save, pending } = useGenZWorkspace();
  const lesson = findLesson(topic);
  const path = careerPaths.find(({ id }) => id === profile.path);
  const equivalent =
    lesson?.title === 'Inheritance in Java'
      ? /object.oriented/i
      : lesson?.title === 'CSS Flexbox'
        ? /web development/i
        : /programming fundamentals|data structures/i;
  const index = path?.topics.findIndex((value) => equivalent.test(value)) ?? -1;
  const milestone = path && index >= 0 ? path.id + '-' + index : undefined;
  if (!lesson)
    return (
      <section className="mochi-card">
        <h3>Explore {topic}</h3>
        <p>
          Mochi’s guided tutor has ready-to-use lessons for Java inheritance, arrays and CSS
          Flexbox. For other topics, open your roadmap to find learning resources.
        </p>
        <button type="button" onClick={() => send('Explain arrays')}>
          Try a lesson on arrays
        </button>
        <Link to="/dashboard/roadmap">Open learning resources</Link>
      </section>
    );
  const snippet = lesson.code.split(
    /(\b(?:class|extends|void|const|display|gap|justify-content|flex|console|System)\b)/g,
  );
  return (
    <section className="mochi-card">
      <h3>{lesson.title}</h3>
      <p>{lesson.explanation}</p>
      <pre tabIndex={0} aria-label={lesson.title + ' code example'}>
        <code>
          {snippet.map((token, index) =>
            index % 2 ? (
              <span className="mochi-code-token" key={index}>
                {token}
              </span>
            ) : (
              token
            ),
          )}
        </code>
      </pre>
      {mode === 'simple' && <p>{lesson.analogy}</p>}
      {mode === 'example' && <p>{lesson.example}</p>}
      {mode === 'quiz' && (
        <Quiz
          question={{
            concept: lesson.title,
            prompt: lesson.prompt,
            options: [...lesson.choices],
            correct: lesson.answer,
            explanation: lesson.example,
          }}
          onNext={(attempt) => {
            setFeedback(
              attempt.choice === lesson.answer
                ? 'Correct. Explain your reasoning in your own words to practice recall.'
                : lesson.example,
            );
            setMode(undefined);
          }}
        />
      )}
      <div className="mochi-card-actions">
        <button type="button" onClick={() => setMode('simple')}>
          Explain more simply
        </button>
        <button type="button" onClick={() => setMode('example')}>
          Show another example
        </button>
        <button type="button" onClick={() => setMode('quiz')}>
          Give me a quiz
        </button>
        <button
          type="button"
          disabled={saved.includes(lesson.title)}
          onClick={() =>
            void saveTopic(lesson.title).then((okay) => {
              if (okay) setFeedback('Concept saved in Mochi.');
            })
          }
        >
          {saved.includes(lesson.title) ? 'Concept saved' : 'Save concept'}
        </button>
        {milestone && (
          <button
            type="button"
            disabled={pending || journey.concepts?.[milestone]?.saved}
            onClick={() =>
              void save({
                ...journey,
                concepts: {
                  ...journey.concepts,
                  [milestone]: {
                    stage: journey.concepts?.[milestone]?.stage ?? 'not-started',
                    saved: true,
                  },
                },
              })
                .then(() => setFeedback('Related milestone saved to your roadmap.'))
                .catch((error: unknown) => setFeedback(accountError(error)))
            }
          >
            {journey.concepts?.[milestone]?.saved ? 'Saved to roadmap' : 'Add to roadmap'}
          </button>
        )}
        <Link to="/dashboard/roadmap">Review my roadmap</Link>
        <a href={lesson.link}>Open reference</a>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
