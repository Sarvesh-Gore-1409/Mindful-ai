import { useState } from 'react';
import { interests, recommend, workOptions } from '@/features/career/paths';
import type { Duration } from '@/store/onboarding-preview.store';

export interface QuizAnswers {
  interests: string[];
  work: string;
  duration: Duration;
}

export function GoalQuiz({
  initial,
  onComplete,
}: {
  initial: QuizAnswers;
  onComplete: (answers: QuizAnswers) => void;
}) {
  const [answers, setAnswers] = useState(initial);
  const [question, setQuestion] = useState(0);
  const paths = recommend(answers.interests, answers.work);
  const valid =
    question === 0 ? answers.interests.length > 0 : question === 1 ? Boolean(answers.work) : true;

  return (
    <div className="stack">
      <h3>You Can Do This Too!</h3>
      <progress aria-label="Career discovery progress" max={4} value={question + 1} />
      <p>You don't need to know everything today. Start with one small step.</p>
      {question === 0 && (
        <fieldset className="stack">
          <legend>What activities do you enjoy?</legend>
          {interests.map((interest) => (
            <label className="choice" key={interest}>
              <input
                type="checkbox"
                checked={answers.interests.includes(interest)}
                onChange={(event) =>
                  setAnswers({
                    ...answers,
                    interests: event.target.checked
                      ? [...answers.interests, interest]
                      : answers.interests.filter((item) => item !== interest),
                  })
                }
              />{' '}
              {interest}
            </label>
          ))}
        </fieldset>
      )}
      {question === 1 && (
        <fieldset className="stack">
          <legend>What type of work interests you?</legend>
          {workOptions.map((work) => (
            <label className="choice" key={work}>
              <input
                type="radio"
                name="work"
                checked={answers.work === work}
                onChange={() => setAnswers({ ...answers, work })}
              />{' '}
              {work}
            </label>
          ))}
        </fieldset>
      )}
      {question === 2 && (
        <label className="field">
          How much time can you dedicate daily?
          <select
            value={answers.duration}
            onChange={(event) =>
              setAnswers({ ...answers, duration: Number(event.target.value) as Duration })
            }
          >
            {[15, 20, 30].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </select>
        </label>
      )}
      {question === 3 && (
        <section className="stack" aria-label="Prototype career suggestions">
          <p>
            Prototype suggestions based on your interests and work preferences. This quiz is
            exploratory.
          </p>
          {paths.map((path) => (
            <article className="inset stack" key={path.id}>
              <h4>{path.title}</h4>
              <p>{path.skills.join(' · ')}</p>
              <p>
                {answers.duration} minutes daily. First milestone: {path.topics[0]}.
              </p>
              <ol className="topic-list">
                {path.topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ol>
            </article>
          ))}
        </section>
      )}
      <div className="action-row">
        {question > 0 && (
          <button className="btn-secondary" onClick={() => setQuestion(question - 1)}>
            Previous question
          </button>
        )}
        {question < 3 ? (
          <button
            className="btn-primary"
            disabled={!valid}
            onClick={() => setQuestion(question + 1)}
          >
            {question === 2 ? 'See suggestions' : 'Next question'}
          </button>
        ) : (
          <button className="btn-primary" onClick={() => onComplete(answers)}>
            Use these suggestions
          </button>
        )}
      </div>
    </div>
  );
}
