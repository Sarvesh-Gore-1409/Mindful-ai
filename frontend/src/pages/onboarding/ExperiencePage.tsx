import { AccountProgress } from '@/features/auth/components/AccountProgress';
import { ArrowLeft, ArrowRight, Check, Compass } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  experienceIds,
  experienceOptions,
  registerPath,
} from '@/features/onboarding/experience-data';
import { useJourney } from '@/features/onboarding/journey.store';

export function ExperiencePage() {
  const navigate = useNavigate();
  const { experience, selectExperience } = useJourney();
  const reduced = useReducedMotion();
  return (
    <section className="experience-page">
      <header className="auth-page-heading">
        <p className="landing-kicker">
          <Compass size={17} aria-hidden="true" /> Choose your experience
        </p>
        <h1>
          Every Generation. <em>A Different Journey.</em>
        </h1>
        <p>
          Choose an experience that feels right for you. We’ll personalize your journey around your
          interests, goals and everyday life.
        </p>
      </header>
      <AccountProgress current={0} />
      <fieldset className="experience-grid">
        <legend className="sr-only">Experience</legend>
        {experienceIds.map((id) => {
          const option = experienceOptions[id];
          return (
            <motion.article
              key={id}
              className={'experience-card experience-' + id}
              whileHover={reduced ? undefined : { y: -3 }}
            >
              <input
                className="sr-only"
                id={'experience-' + id}
                name="experience"
                type="radio"
                value={id}
                checked={experience === id}
                onChange={() => selectExperience(id)}
                aria-label={option.action}
              />
              <label htmlFor={'experience-' + id} className="experience-picker">
                <span className="sr-only">{option.title}</span>
              </label>
              <div className="experience-art">
                <img
                  src={import.meta.env.BASE_URL + option.picture}
                  alt=""
                  width="520"
                  height="440"
                  loading={id === 'genZ' || id === 'millennial' ? 'eager' : 'lazy'}
                />
                {experience === id && (
                  <motion.span
                    className="experience-check"
                    initial={reduced ? false : { scale: 0.7 }}
                    animate={{ scale: 1 }}
                    aria-hidden="true"
                  >
                    <Check size={20} />
                  </motion.span>
                )}
              </div>
              <div className="experience-copy">
                <h2>{option.title}</h2>
                <p className="experience-subtitle">{option.subtitle}</p>
                {!!option.years && (
                  <p className="experience-years">{option.years} · Approximate range</p>
                )}
                <ul className="experience-topics">
                  {option.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
                <Link
                  className="experience-action"
                  to={registerPath(id)}
                  onClick={() => selectExperience(id)}
                >
                  {option.action} <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
            </motion.article>
          );
        })}
      </fieldset>
      <div className="experience-controls">
        <p role="status">
          {experience
            ? experienceOptions[experience].welcome
            : 'Pick whichever experience fits how you want to use MindfulStep AI.'}
        </p>
        <div className="landing-actions">
          <Link className="landing-btn secondary" to="/login">
            <ArrowLeft size={16} aria-hidden="true" /> Back
          </Link>
          <button
            className="landing-btn"
            type="button"
            disabled={!experience}
            onClick={() => experience && navigate(registerPath(experience))}
          >
            Continue <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button
            className="auth-text-button"
            type="button"
            onClick={() => {
              selectExperience('freely');
              navigate(registerPath('freely'));
            }}
          >
            Skip generation selection
          </button>
        </div>
      </div>
    </section>
  );
}
