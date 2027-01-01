import { useRef, useState } from 'react';
import { useGameRound } from '@/features/gamification/game-round-api';
import { accountError } from '@/features/auth/account-api';
import type { Question } from './questions';

export type Attempt = { question: Question; choice: number; attack?: number };

export function Quiz({
  question,
  clouds = false,
  initialChoice,
  attack,
  onNext,
}: {
  question: Question;
  clouds?: boolean;
  initialChoice?: number;
  attack?: number;
  onNext: (answer: Attempt) => void;
}) {
  const verification = useGameRound();
  const [answer, setAnswer] = useState<number | undefined>(verification ? undefined : initialChoice);
  const [hint, setHint] = useState(false);
  const [graded, setGraded] = useState<Question>();
  const [failed, setFailed] = useState('');
  const waiting = useRef(false);
  const [chosen, setChosen] = useState(verification ? initialChoice : undefined);
  const chosenAttack = useRef<number>(undefined);
  const [checking, setChecking] = useState(false);
  const result = graded ?? question;
  const correct = answer === result.correct;
  const pick = async (index: number) => {
    if (answer !== undefined || waiting.current || (chosen !== undefined && chosen !== index)) return;
    if (!verification) { setAnswer(index); return; }
    waiting.current = true;
    if (chosenAttack.current === undefined) chosenAttack.current = attack;
    setChosen(index);
    setChecking(true);
    setFailed('');
    try {
      const feedback = await verification.grade(index, chosenAttack.current);
      setGraded({ ...question, correct: feedback.correctIndex, explanation: feedback.explanation });
      setAnswer(index);
    } catch (error) {
      setFailed(accountError(error));
    } finally {
      waiting.current = false;
      setChecking(false);
    }
  };
  return (
    <section className="stack knowledge-quiz" aria-label="Knowledge checkpoint">
      <p className="genz-kicker">{question.concept}</p>
      <h3>{question.prompt}</h3>
      <div className={clouds ? 'knowledge-clouds' : 'workspace-actions'}>
        {question.options.map((option, index) => (
          <button
            key={option}
            type="button"
            className={clouds ? 'knowledge-cloud' : 'btn-secondary'}
            data-picked={answer === index}
            aria-pressed={answer === index}
            aria-disabled={answer !== undefined}
            disabled={checking || (answer === undefined && chosen !== undefined && chosen !== index)}
            onClick={() => void pick(index)}
          >
            {clouds && answer === index && (
              <span className={correct ? 'knowledge-hop' : 'knowledge-miss'} aria-hidden="true">
                ★
              </span>
            )}
            {option}
          </button>
        ))}
      </div>
      {checking && <p role="status">Checking answer…</p>}
      {failed && <p role="alert">{failed} Select the same answer to retry.</p>}
      {answer === undefined && !verification ? (
        <button
          type="button"
          className="genz-text-button"
          aria-expanded={hint}
          onClick={() => setHint(!hint)}
        >
          {hint ? 'Hide hint' : 'Show hint'}
        </button>
      ) : answer !== undefined ? (
        <>
          <p role="status">
            <strong>
              {correct
                ? 'Correct.'
                : 'Good try. Correct answer: ' + result.options[result.correct] + '.'}
            </strong>{' '}
            {result.explanation}
          </p>
          <button
            type="button"
            className="btn-primary self-start"
            onClick={() => onNext({ question: result, choice: answer, attack: chosenAttack.current })}
          >
            Continue journey
          </button>
        </>
      ) : null}
      {hint && answer === undefined && (
        <p>
          Think about {question.concept.toLowerCase()}. The answer starts with “
          {question.options[question.correct]?.charAt(0)}”.
        </p>
      )}
    </section>
  );
}
