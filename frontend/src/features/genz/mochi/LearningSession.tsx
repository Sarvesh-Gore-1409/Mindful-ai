import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Gamepad2, Sparkles, Timer } from 'lucide-react';
import { accountError, useAccountAccess } from '@/features/auth/account-api';
import { EducationalResources } from '@/features/resources/EducationalResources';
import { StudyVideoCard } from '@/features/resources/ResourceCards';
import { useWorkspace } from '@/features/auth/workspace';
import { initialRoutine, routineSchema } from '@/features/workspace/goalRoutine';
import { activityMinutes } from '@/features/workspace/goalScheduler';
import {
  emptyPlan,
  getScheduleStatus,
  localDayKey,
  planSchema,
  type Plan,
} from '@/features/workspace/timetable';
import {
  useBackendTimetable,
  useUpdateActivityStatus,
} from '@/features/workspace/timetable-api';
import { useFocus } from '@/store/focus-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { useGenZWorkspace } from '../useGenZWorkspace';
import { genZCareerPaths } from '../careerPaths';
import { courses, type CourseId } from '../discoveryData';
import { learningTrack, matchVideos, videoPlan } from './learningCatalog';

export function LearningSession({
  plan,
  send,
  approved = false,
  pinDraft,
}: {
  plan: Plan;
  send?: (text: string) => void;
  approved?: boolean;
  pinDraft?: (id: string) => void;
}) {
  const { account } = useAccountAccess();
  const signedIn = Boolean(account.data);
  const { profile } = useGenZWorkspace();
  const routine = useWorkspace('routine', routineSchema, initialRoutine);
  const store = useWorkspace('timetable', planSchema, emptyPlan);
  const backend = useBackendTimetable();
  const updateStatus = useUpdateActivityStatus();
  const focus = useFocus((state) => state.status);
  const focusContext = useFocus((state) => state.context);
  const breakRunning = useWellness((state) => state.breakStatus === 'Running');
  const events = useRewards((state) => state.events);
  const [view, setView] = useState<'videos' | 'books' | 'practice'>();
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState('');
  const navigate = useNavigate();
  const today = getScheduleStatus(plan);
  const golden =
    today.rows.find((row) => row.category === 'golden') ??
    today.rows.find(
      (row) => row.kind === 'learning' && !row.category && !/mind game/i.test(row.label),
    );
  const duration = golden ? activityMinutes(plan, golden) : 0;
  const liveRecommendations = signedIn && approved;
  const attachedResource = backend.data?.week[today.day]?.find((row) =>
    golden && row.start === golden.start && row.end === golden.end && row.kind === 'learning',
  )?.resource ?? golden?.resource;
  const now = new Date();
  if (today.day !== (now.getDay() + 6) % 7) now.setDate(now.getDate() - 1);
  const day = localDayKey(now);
  const goldenKey =
    golden && (golden.category === 'golden' || golden.label === 'Golden Study Block')
      ? [day, golden.start, golden.end, 'learning'].join('|')
      : undefined;
  const complete = !!goldenKey && store.value.activityLog?.[goldenKey] === 'completed';
  const course = courses[plan.settings.learningCourse as CourseId];
  const markComplete = async () => {
    if (!goldenKey) return;
    if (signedIn && backend.data?.approved) {
      const goldenIdx = (backend.data.week[today.day] ?? []).findIndex(
        (item) =>
          item.kind === 'learning' &&
          (item.category === 'golden' || item.label === 'Golden Study Block') &&
          item.start === golden?.start &&
          item.end === golden?.end,
      );
      if (goldenIdx >= 0) {
        const row = backend.data.week[today.day]![goldenIdx]!;
        const targetId = row.activityId || row.slotKey || `d${today.day}-i${goldenIdx}`;
        try {
          await updateStatus.mutateAsync({
            activityId: targetId,
            status: 'completed',
            date: day,
          });
          setNotice('Study block completed. Check your daily arcade allowance.');
        } catch (error) {
          setNotice(accountError(error));
        }
        return;
      }
    }
    if (!store.present) return;
    try {
      const activityLog = Object.fromEntries(
        Object.entries({ ...store.value.activityLog, [goldenKey]: 'completed' as const })
          .sort(([left], [right]) => right.localeCompare(left))
          .slice(0, 300),
      );
      await store.save({ ...store.value, activityLog });
      setNotice('Study block completed. Check your daily arcade allowance.');
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  const goal = plan.settings.goal || profile.target || routine.value.answers.goal || '';
  const path = genZCareerPaths.find(
    ({ id }) =>
      id === profile.path && (!goal || goal.toLowerCase() === profile.target.toLowerCase()),
  );
  const track = learningTrack(goal, path?.id ?? '', routine.value.answers.interests);
  const nextRoadmap = path?.topics.find(
    (_, index) => !events['milestone:' + path.id + '-' + index],
  );
  const concept = selected || golden?.learningConcept?.title || nextRoadmap || track.topics[0]!;
  const lectureOptions = matchVideos(track.videos, concept, duration);
  const featured =
    lectureOptions.find((entry) => entry.id === plan.settings.learningVideo) ?? lectureOptions[0];
  const canFocus = Boolean(
    approved && golden && duration && !breakRunning && focus !== 'Paused' && focus !== 'Running',
  );
  const intent = 'Explain ' + concept;
  const remember = async (id: string, field: 'watched' | 'saved') => {
    const state = routine.value.resources?.[id] ?? { saved: false, watched: false };
    try {
      await routine.save({
        ...routine.value,
        resources: { ...routine.value.resources, [id]: { ...state, [field]: !state[field] } },
      });
      setNotice(
        field === 'saved'
          ? state.saved
            ? 'Removed from saved lectures.'
            : 'Lecture saved.'
          : state.watched
            ? 'Watch record cleared.'
            : 'Lecture marked as watched.',
      );
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  const pin = async (id: string) => {
    try {
      if (pinDraft) pinDraft(id);
      else if (approved && store.present)
        await store.save({
          ...store.value,
          settings: { ...store.value.settings, learningVideo: id },
        });
      setNotice(
        pinDraft ? 'Lecture added to this draft.' : 'Lecture added to your learning session.',
      );
    } catch (error) {
      setNotice(accountError(error));
    }
  };
  const speak = (text: string) =>
    send ? (
      <button type="button" onClick={() => send(text)}>
        Ask Mochi
      </button>
    ) : (
      <Link to={'/dashboard/assistant?topic=' + encodeURIComponent(text.replace(/^Explain /, ''))}>
        Ask Mochi
      </Link>
    );
  return (
    <section className="mochi-card mochi-surface routine-learning">
      <h3>
        <Sparkles size={19} aria-hidden="true" /> Your Golden Study Block
      </h3>
      <p>
        {goal ? goal + ' · ' : ''}
        {concept} ·{' '}
        {golden
          ? golden.start + '–' + golden.end + ' (' + duration + ' min)'
          : 'No career block planned today'}
      </p>
      {golden?.learningConcept && <Link to="/dashboard/roadmap">Open the scheduled roadmap concept</Link>}
      {routine.value.answers.level && <small>Learning level · {routine.value.answers.level}</small>}
      {!liveRecommendations && golden && featured && (
        <p>
          Suggested lecture <strong>{featured.title}</strong>
          {videoPlan(featured.seconds, duration).fits
            ? ' · leaves ' + videoPlan(featured.seconds, duration).practice + ' min for practice'
            : ' · split this lecture across about ' +
              videoPlan(featured.seconds, duration).parts +
              ' sessions at today’s pace'}
          .
        </p>
      )}
      {attachedResource && (
        <p>Attached study resource <a href={attachedResource.url} target="_blank" rel="noreferrer">{attachedResource.title}</a></p>
      )}
      {course && (
        <p>
          Attached course <a href={course.url}>{course.title}</a> · {course.provider}
        </p>
      )}
      <div className="mochi-card-actions">
        {approved && goldenKey && (
          <button
            type="button"
            disabled={complete || store.pending}
            onClick={() => void markComplete()}
          >
            {complete ? 'Golden Study Block completed' : 'Mark Golden Study Block complete'}
          </button>
        )}
        {complete && <Link to="/dashboard/games">Open today’s arcade</Link>}
        {signedIn && approved && goldenKey && (
          <p>To unlock the arcade, record the planned study minutes with the focus timer and mark the block complete.</p>
        )}
        {approved && golden && (
          <button
            type="button"
            disabled={!canFocus}
            onClick={() => {
              useFocus.getState().configure(Math.min(180, duration), 'Golden Study · ' + concept);
              useFocus.getState().start();
              navigate('/dashboard/focus');
            }}
          >
            <Timer size={16} aria-hidden="true" /> Start learning with focus timer
          </button>
        )}
        {!liveRecommendations && featured && (
          <a
            href={'https://www.youtube.com/watch?v=' + featured.id}
            target="_blank"
            rel="noreferrer"
          >
            Watch recommended video
          </a>
        )}
        {speak(intent)}
        <Link to="/dashboard/games/cloud-jump?topic=career">
          <Gamepad2 size={16} aria-hidden="true" /> Practice through a game
        </Link>
        {approved && <Link to="/dashboard/timetable">Reschedule session</Link>}
      </div>
      <details>
        <summary>
          <BookOpen size={16} aria-hidden="true" /> Concept pathway and skills
        </summary>
        <ol className="routine-concepts">
          {track.topics.map((topic, index) => (
            <li key={topic}>
              <button
                type="button"
                aria-pressed={concept === topic}
                onClick={() => setSelected(topic)}
              >
                {topic}
              </button>
              <small>
                {index ? 'After ' + track.topics[index - 1] : 'Start with the fundamentals'}
              </small>
            </li>
          ))}
        </ol>
        {path && (
          <p>
            {path.topics.filter((_, index) => events['milestone:' + path.id + '-' + index]).length}{' '}
            of {path.topics.length} career milestones completed.
          </p>
        )}
        <Link to="/dashboard/roadmap">Open the learning roadmap</Link>
      </details>
      <div className="mochi-card-actions" aria-label="Learning resources">
        {(
          [
            ['videos', 'Recommended YouTube videos'],
            ['books', 'Books'],
            ['practice', 'Practice websites'],
          ] as const
        ).map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={view === key}
            onClick={() => setView(view === key ? undefined : key)}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'videos' && liveRecommendations && (
        <EducationalResources inline conceptId={selected ? undefined : golden?.learningConcept?.id}
          topicTitle={concept} minutes={duration || plan.settings.learning} level={routine.value.answers.level} />
      )}
      {view === 'videos' && !liveRecommendations && (
        <div className="routine-video-list">
          {lectureOptions.slice(0, 2).map((item) => {
            const state = routine.value.resources?.[item.id];
            const session = videoPlan(item.seconds, duration);
            return (
              <StudyVideoCard key={item.id} title={item.title}
                thumbnail={'https://i.ytimg.com/vi/' + item.id + '/mqdefault.jpg'}
                metadata={<>{item.channel} · {item.id === 'phWxA89Dy94'
                  ? 'about 8–9 min'
                  : Math.floor(item.seconds / 60) + ':' + String(item.seconds % 60).padStart(2, '0')}
                  {' · '}{item.topic} · English · Beginner-friendly</>}>
                  <p>{item.description}</p>
                  {duration > 0 && (
                    <p>
                      {session.fits
                        ? session.watch + ' min video + ' + session.practice + ' min practice'
                        : 'Watch about ' +
                          session.watch +
                          ' min at a time over ' +
                          session.parts +
                          ' study blocks.'}
                    </p>
                  )}
                  <div className="mochi-card-actions">
                    <a
                      href={'https://www.youtube.com/watch?v=' + item.id}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Watch on YouTube
                    </a>
                    <button
                      type="button"
                      disabled={routine.pending}
                      aria-pressed={state?.saved ?? false}
                      onClick={() => void remember(item.id, 'saved')}
                    >
                      {state?.saved ? 'Saved for later' : 'Save for later'}
                    </button>
                    {Boolean(golden) && (pinDraft || approved) && (
                      <button
                        type="button"
                        disabled={store.pending}
                        onClick={() => void pin(item.id)}
                      >
                        {plan.settings.learningVideo === item.id
                          ? 'Added to session'
                          : 'Add to learning session'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={routine.pending}
                      aria-pressed={state?.watched ?? false}
                      onClick={() => void remember(item.id, 'watched')}
                    >
                      {state?.watched ? 'Watched' : 'Mark as watched'}
                    </button>
                  </div>
              </StudyVideoCard>
            );
          })}
          <a
            href={
              'https://www.youtube.com/results?search_query=' +
              encodeURIComponent((goal ? goal + ' ' : '') + concept + ' beginner lecture')
            }
            target="_blank"
            rel="noreferrer"
          >
            Search YouTube for this concept
          </a>
          <small>Curated resources. Search results are external and may vary.</small>
        </div>
      )}
      {view === 'books' &&
        (track.book ? (
          <p>
            <a href={track.book[2]}>{track.book[0]}</a> by {track.book[1]}. Read the chapters
            related to {concept.toLowerCase()} as you practice.
          </p>
        ) : (
          <p>
            Explore the documentation linked in your roadmap to find an appropriate starting point.
          </p>
        ))}
      {view === 'practice' &&
        (track.practice ? (
          <>
            <a href={track.practice[1]}>{track.practice[0]}</a>
            <p>{track.practice[2]}</p>
          </>
        ) : (
          <p>
            Write one question you want to answer, test an example, and record what you learned.
          </p>
        ))}
      {approved && focus === 'Completed' && focusContext.startsWith('Golden Study · ') && (
        <section className="routine-window">
          <h4>How did your learning session go?</h4>
          <div className="mochi-card-actions">
            {[
              'I understood the concept',
              'I need more practice',
              'I have some doubts',
              'I couldn’t complete it',
            ].map((value, index) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setNotice(
                    [
                      'Try explaining it from memory before moving on.',
                      'Repeat the exercise with one small change.',
                      'Write down the exact step where you got stuck and ask Mochi.',
                      'Try a shorter session or reschedule your next block.',
                    ][index]!,
                  )
                }
              >
                {value}
              </button>
            ))}
          </div>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
