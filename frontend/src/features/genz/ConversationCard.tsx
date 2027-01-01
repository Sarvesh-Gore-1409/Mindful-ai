import { Link } from 'react-router-dom';
import { useState } from 'react';
import { careerPaths } from '@/features/career/paths';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, planSchema, getScheduleStatus } from '@/features/workspace/timetable';
import { useRewards } from '@/store/gamification-preview.store';
import { Quiz } from './knowledge/Quiz';
import { chooseQuestions } from './knowledge/questions';
import { actions } from './assistant';
import { journeyCareers } from './journey';
import { useGenZWorkspace } from './useGenZWorkspace';

export function MessageText({ content }: { content: string }) {
  return (
    <span className="assistant-message-text">
      {content
        .split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
        .map((part, index) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={index}>{part.slice(2, -2)}</strong>
          ) : part.startsWith('`') && part.endsWith('`') ? (
            <code key={index}>{part.slice(1, -1)}</code>
          ) : (
            part
          ),
        )}
    </span>
  );
}

export function ConversationCard({ action }: { action: keyof typeof actions }) {
  const { journey, profile } = useGenZWorkspace();
  const { value: plan, present } = useWorkspace('timetable', planSchema, emptyPlan);
  const { points, events } = useRewards();
  const [practicing, setPracticing] = useState(false);
  const selected = careerPaths.find((item) => item.id === profile.path);
  const daily = getScheduleStatus(plan);
  return (
    <div className="panel stack conversation-card">
      {action === 'career' && (
        <>
          <h3>Career ideas to compare</h3>
          <ul>
            {journeyCareers(journey.answers).map((path) => (
              <li key={path.id}>
                <strong>{path.title}</strong> {path.description}
              </li>
            ))}
          </ul>
        </>
      )}
      {action === 'timetable' && (
        <>
          <h3>Today’s timetable</h3>
          {present ? (
            <ul>
              {daily.rows.slice(0, 4).map((row) => (
                <li key={row.start}>
                  <time>{row.start}</time> · {row.label}
                </li>
              ))}
            </ul>
          ) : (
            <p>Create and approve a draft to see your activities here.</p>
          )}
        </>
      )}
      {action === 'roadmap' && selected && (
        <>
          <h3>{selected.title} milestones</h3>
          <ul>
            {selected.topics.slice(0, 3).map((item, index) => (
              <li key={item}>
                {item}
                {events['milestone:' + selected.id + '-' + index] ? ' · Completed' : ''}
              </li>
            ))}
          </ul>
        </>
      )}
      {action === 'progress' && (
        <>
          <h3>My progress</h3>
          <p>
            {points} XP · {Object.values(events).filter((kind) => kind === 'focus').length}{' '}
            completed focus sessions
          </p>
        </>
      )}
      {action === 'games' && (
        <>
          <h3>Try a quick knowledge check</h3>
          {practicing ? (
            <Quiz
              question={chooseQuestions('Career concepts', profile.path, false)[0]!}
              onNext={() => setPracticing(false)}
            />
          ) : (
            <button
              type="button"
              className="btn-secondary self-start"
              onClick={() => setPracticing(true)}
            >
              Practice one question
            </button>
          )}
          <Link to="/dashboard/games/cloud-jump">Play Cloud Jump Trivia</Link>
        </>
      )}
      <Link to={actions[action].path}>{actions[action].label}</Link>
    </div>
  );
}
