import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import type { GenZCareerPath as CareerPath } from './careerPaths';
import type { Journey } from './journey';
import { chooseQuestions } from './knowledge/questions';
import { Quiz } from './knowledge/Quiz';

type Concept = NonNullable<Journey['concepts']>[string];
const defaults: Concept = { stage: 'not-started', saved: false };
const stageLabels = {
  'not-started': 'Not started',
  started: 'In progress',
  practiced: 'Practiced',
  demonstrated: 'Demonstrated understanding',
  completed: 'Completed',
};
const books: Partial<Record<CareerPath['id'], [string, string]>> = {
  games: ['Game Programming Patterns — Robert Nystrom', 'https://gameprogrammingpatterns.com/'],
  software: ['Eloquent JavaScript — Marijn Haverbeke', 'https://eloquentjavascript.net/'],
};

export function ConceptCard({
  topic,
  path,
  index,
  resource,
  progress,
  complete,
  pending,
  save,
  onAsk,
}: {
  topic: string;
  path: CareerPath;
  index: number;
  resource: [string, string];
  progress?: Concept;
  complete: boolean;
  pending: boolean;
  save: (value: Concept) => void;
  onAsk?: (text: string) => void;
}) {
  const [quiz, setQuiz] = useState(false);
  const [feedback, setFeedback] = useState('');
  const state = progress ?? defaults;
  const stage = complete ? 'completed' : progress?.stage;
  const skill = path.skills[index % path.skills.length] ?? path.skills[0];
  const bank = chooseQuestions('Career concepts', path.id, false);
  const question = bank[index % bank.length]!;
  const book = books[path.id];
  return (
    <li className="panel stack">
      <h2>
        <BookOpen size={20} aria-hidden="true" /> {topic}
      </h2>
      <p>
        {stage ? stageLabels[stage] : 'Not started'} ·{' '}
        {index === 0
          ? 'Foundations'
          : index === path.topics.length - 1
            ? 'Project milestone'
            : 'Build on fundamentals'}
      </p>
      <p>
        <strong>Prerequisite</strong>{' '}
        {index === 0 ? 'None. Bring a question you want to answer.' : path.topics[index - 1]}
      </p>
      <details>
        <summary>Concept and resources</summary>
        <div className="stack">
          <p>
            Use {skill.toLowerCase()} to work through “{topic}”. Then explain your approach and what
            you would try differently.
          </p>
          <p>
            <strong>Practice</strong> Work through a small example in the guide. Change one input or
            design decision and explain what happened.
          </p>
          <p>
            <strong>Mini-project</strong> Create a small artifact for this milestone, document your
            choices, and add the result to your portfolio.
          </p>
          <div className="workspace-actions">
            <a href={resource[1]}>{resource[0]}</a>
            {book && <a href={book[1]}>{book[0]}</a>}
            <a
              href={
                'https://www.youtube.com/results?search_query=' +
                encodeURIComponent(topic + ' ' + path.title + ' tutorial')
              }
            >
              YouTube search suggestion
            </a>
            <Link to="/dashboard/games/cloud-jump">Practice with Cloud Jump</Link>
          </div>
        </div>
      </details>
      <div className="workspace-actions">
        <button
          type="button"
          className="btn-secondary"
          disabled={pending}
          aria-pressed={state.saved}
          onClick={() => save({ ...state, saved: !state.saved })}
        >
          {state.saved ? 'Remove saved resource' : 'Save resource'}
        </button>
        {!complete && (!stage || stage === 'not-started' || stage === 'started') && (
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={() => save({ ...state, stage: stage === 'started' ? 'practiced' : 'started' })}
          >
            {stage === 'started' ? 'Mark as practiced' : 'Mark as started'}
          </button>
        )}
        {!complete && (
          <button
            type="button"
            className="btn-primary"
            disabled={pending}
            onClick={() =>
              stage === 'demonstrated' ? save({ ...state, stage: 'completed' }) : setQuiz(!quiz)
            }
          >
            {stage === 'demonstrated'
              ? 'Mark milestone complete'
              : quiz
                ? 'Close assessment'
                : 'Try a concept assessment'}
          </button>
        )}
        {onAsk ? (
          <button type="button" className="btn-secondary" onClick={() => onAsk('Explain ' + topic)}>
            Ask Mochi
          </button>
        ) : (
          <Link to={'/dashboard/assistant?topic=' + encodeURIComponent(topic)}>Ask Mochi</Link>
        )}
        <Link to="/dashboard/timetable?proposal=1">Plan a learning session</Link>
      </div>
      {quiz && (
        <Quiz
          question={question}
          onNext={(attempt) => {
            if (attempt.choice === question.correct) {
              save({ ...state, stage: 'demonstrated' });
              setFeedback('Correct answer recorded for this assessment.');
            } else {
              setFeedback('Review the explanation and try again when you are ready.');
            }
            setQuiz(false);
          }}
        />
      )}
      {feedback && <p role="status">{feedback}</p>}
    </li>
  );
}
