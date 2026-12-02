import { AccountProgress } from '@/features/auth/components/AccountProgress';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { mentorImage } from '@/pages/landing/MentorPortrait';
import { experienceOptions } from '@/features/onboarding/experience-data';
import { emptyAnswers, type JourneyAnswers } from '@/features/onboarding/journey.store';
import { useJourneyIdentity } from '@/features/onboarding/useJourneyIdentity';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import {
  commonGoals,
  distractions,
  directions,
  dailyTimes,
  feelings,
  interests,
  prompts,
  routines,
  situations,
} from '@/features/onboarding/questionnaire';

function Choices<T extends string | number>({
  options,
  selected,
  choose,
  display = String,
  label,
}: {
  options: readonly T[];
  selected: readonly T[];
  choose: (value: T) => void;
  display?: (value: T) => string;
  label: string;
}) {
  return (
    <div className="question-options" role="group" aria-label={label}>
      {options.map((value) => (
        <button
          type="button"
          key={value}
          className="question-option"
          aria-pressed={selected.includes(value)}
          onClick={() => choose(value)}
        >
          <span>{display(value)}</span>
          {selected.includes(value) && <Check size={18} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

const fields = [
  'feeling',
  'interests',
  'situation',
  'goal',
  'direction',
  'distraction',
  'duration',
  'routine',
] as const;

export function QuestionnairePage() {
  const navigate = useNavigate();
  const { experience, answers, nickname, answer, loading } = useJourneyIdentity();
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();
  const stepIndex = Math.min(step, prompts.length - 1);
  const [title, guidance, picture] = prompts[stepIndex] ?? prompts[0];
  const field = fields[stepIndex] ?? fields[0];
  const value = answers[field];
  const hasAnswer = Array.isArray(value) ? value.length > 0 : Boolean(value);
  const finalQuestion = stepIndex === prompts.length - 1;

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  if (loading && !nickname) return <LoadingSpinner label="Checking your account…" />;
  if (!nickname || !experience) return <Navigate to="/onboarding/experience" replace />;

  const experienceGoal = experienceOptions[experience].goal;
  const goals = experienceGoal ? [experienceGoal, ...commonGoals] : commonGoals;
  const next = () => {
    if (finalQuestion) navigate('/onboarding/preparing');
    else setStep(stepIndex + 1);
  };
  const skip = () => {
    const reset: Partial<JourneyAnswers> = { [field]: emptyAnswers[field] };
    if (field === 'direction') reset.career = '';
    answer(reset);
    next();
  };

  return (
    <section className="question-layout">
      <aside className="question-guide">
        <motion.img
          key={field}
          initial={reduced ? false : { scale: 0.97 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="question-avatar"
          src={mentorImage}
          width="125"
          height="125"
          alt="Your MindfulStep companion"
        />
        <p className="auth-tag">
          <Sparkles size={15} aria-hidden="true" /> {experienceOptions[experience].title}
        </p>
        <p>One question at a time, {nickname}. Choose what fits you today.</p>
        <img
          className="question-illustration"
          src={import.meta.env.BASE_URL + 'landing-pillar-' + picture + '.webp'}
          width="410"
          height="410"
          alt=""
        />
      </aside>
      <div className="auth-card question-card">
        <AccountProgress current={3} />
        <div className="question-progress">
          <progress
            value={stepIndex + 1}
            max={prompts.length}
            aria-label="Questionnaire progress"
          />
          <span>
            Question {stepIndex + 1} of {prompts.length}
          </span>
        </div>
        <motion.div
          className="question-body"
          key={field}
          initial={reduced ? false : { opacity: 0.35, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p>{guidance}</p>
          {field === 'feeling' && (
            <Choices
              label="How you feel"
              options={feelings}
              selected={[answers.feeling]}
              choose={(feeling) => answer({ feeling })}
            />
          )}
          {field === 'interests' && (
            <Choices
              label="Your interests"
              options={interests}
              selected={answers.interests}
              choose={(interest) =>
                answer({
                  interests: answers.interests.includes(interest)
                    ? answers.interests.filter((item) => item !== interest)
                    : [...answers.interests, interest],
                })
              }
            />
          )}
          {field === 'situation' && (
            <Choices
              label="Your current situation"
              options={situations}
              selected={answers.situation ? [answers.situation] : []}
              choose={(situation) => answer({ situation })}
            />
          )}
          {field === 'goal' && (
            <Choices
              label="Your goal"
              options={goals}
              selected={[answers.goal]}
              choose={(goal) => answer({ goal })}
            />
          )}
          {field === 'direction' && (
            <>
              <Choices
                label="Your career direction"
                options={directions}
                selected={answers.direction ? [answers.direction] : []}
                choose={(direction) =>
                  answer(direction === directions[0] ? { direction } : { direction, career: '' })
                }
              />
              {answers.direction === directions[0] && (
                <label className="auth-field">
                  Career target (optional)
                  <input
                    type="text"
                    maxLength={70}
                    value={answers.career}
                    onChange={(event) => answer({ career: event.target.value })}
                    placeholder="e.g. Product designer"
                  />
                </label>
              )}
            </>
          )}
          {field === 'distraction' && (
            <Choices
              label="Your distractions"
              options={distractions}
              selected={[answers.distraction]}
              choose={(distraction) => answer({ distraction })}
            />
          )}
          {field === 'duration' && (
            <Choices
              label="Daily learning time"
              options={dailyTimes}
              selected={answers.duration ? [answers.duration] : []}
              choose={(duration) => answer({ duration })}
              display={(minutes) => minutes + ' minutes'}
            />
          )}
          {field === 'routine' && (
            <Choices
              label="Your ideal routine"
              options={routines}
              selected={[answers.routine]}
              choose={(routine) => answer({ routine })}
            />
          )}
        </motion.div>
        <div className="question-controls landing-actions">
          {stepIndex === 0 ? (
            <Link to="/onboarding/welcome" className="landing-btn secondary">
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </Link>
          ) : (
            <button
              className="landing-btn secondary"
              type="button"
              onClick={() => setStep(stepIndex - 1)}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </button>
          )}
          {field !== 'situation' && (
            <button type="button" className="auth-text-button" onClick={skip}>
              Skip this question
            </button>
          )}
          <button className="landing-btn" type="button" disabled={!hasAnswer} onClick={next}>
            {finalQuestion ? 'Prepare My Dashboard' : 'Continue'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
